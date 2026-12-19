-- Read-only evidence snapshot; one row for CLI db query output.
select
  (select pg_get_constraintdef(oid) from pg_constraint
   where conrelid='public.bookings'::regclass and conname='no_overlapping_bookings') as exclusion_definition,
  (select coalesce(jsonb_agg(jsonb_build_object('table',tablename,'policy',policyname,'command',cmd,'roles',roles,'using',qual)
    order by tablename,policyname),'[]'::jsonb)
   from pg_policies where schemaname='public' and tablename in
     ('companies','profiles','rooms','bookings','booking_events','schedule_updates')) as policies,
  (select coalesce(jsonb_agg(jsonb_build_object('table',tablename,'index',indexname,'definition',indexdef)
    order by tablename,indexname),'[]'::jsonb)
   from pg_indexes where schemaname='public' and indexname like '%_idx') as custom_indexes,
  (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name) order by name),'[]'::jsonb)
   from public.companies) as companies,
  (select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'capacity',capacity,
    'opening_time',opening_time,'closing_time',closing_time,'is_active',is_active)
    order by name),'[]'::jsonb) from public.rooms) as rooms,
  (select revision from public.schedule_updates where id=1) as schedule_revision,
  (select count(*) from public.profiles) as profile_count,
  (select count(*) from public.bookings) as booking_count,
  (select count(*) from public.booking_events) as audit_count;
