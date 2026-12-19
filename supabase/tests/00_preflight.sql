-- Read-only pre-deployment inspection. One result row for CLI db query output.
select
  current_database() as database_name,
  current_user as database_user,
  current_setting('server_version') as postgres_version,
  (select coalesce(jsonb_agg(jsonb_build_object('table',c.relname,'estimated_rows',c.reltuples::bigint)
          order by c.relname), '[]'::jsonb)
   from pg_class c join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='public' and c.relkind in ('r','p')) as public_tables,
  to_regclass('supabase_migrations.schema_migrations') as migration_history_table,
  (select coalesce(jsonb_agg(jsonb_build_object('extension',e.extname,'schema',n.nspname)), '[]'::jsonb)
   from pg_extension e join pg_namespace n on n.oid=e.extnamespace
   where e.extname='btree_gist') as btree_gist,
  (select coalesce(jsonb_agg(jsonb_build_object('schema',schemaname,'table',tablename)
          order by schemaname,tablename), '[]'::jsonb)
   from pg_publication_tables where pubname='supabase_realtime') as realtime_tables;
