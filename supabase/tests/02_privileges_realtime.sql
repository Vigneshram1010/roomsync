-- Run in SQL Editor after migration. Tests effective grants and publication.
begin;
do $$
declare t text; r text;
begin
  foreach t in array array['companies','profiles','rooms','bookings','booking_events','schedule_updates'] loop
    foreach r in array array['anon','authenticated'] loop
      if has_table_privilege(r, 'public.' || t, 'INSERT') or
         has_table_privilege(r, 'public.' || t, 'UPDATE') or
         has_table_privilege(r, 'public.' || t, 'DELETE') then
        raise exception 'Direct write grant on % for %', t, r;
      end if;
      if has_table_privilege(r, 'public.' || t, 'SELECT') <>
         (r = 'authenticated' and t in ('profiles','rooms','schedule_updates')) then
        raise exception 'SELECT grant mismatch on % for %', t, r;
      end if;
    end loop;
    if exists (
      select 1 from pg_class c,
        aclexplode(coalesce(c.relacl, acldefault('r', c.relowner))) acl
      where c.oid = to_regclass('public.' || t) and acl.grantee = 0
        and acl.privilege_type in ('SELECT','INSERT','UPDATE','DELETE')
    ) then
      raise exception 'PUBLIC privilege on %', t;
    end if;
  end loop;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime'
    and schemaname='public' and tablename='schedule_updates') then
    raise exception 'schedule_updates not published'; end if;
  if exists (select 1 from pg_publication_tables where pubname='supabase_realtime'
    and schemaname='public' and tablename in ('companies','profiles','rooms','bookings','booking_events')) then
    raise exception 'Sensitive application table is published'; end if;
  if (select count(*) from pg_policies where schemaname='public' and tablename in
      ('companies','profiles','rooms','bookings','booking_events','schedule_updates')) <> 3 then
    raise exception 'Unexpected application policy count'; end if;
end $$;

set local role anon;
do $$ begin
  if current_user <> 'anon' then raise exception 'anon role switch failed'; end if;
  begin perform count(*) from public.rooms; raise exception 'anon read accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
do $$ begin
  if current_user <> 'authenticated' then raise exception 'authenticated role switch failed'; end if;
  if (select count(*) from public.profiles) <> 0 or
     (select count(*) from public.rooms) <> 0 or
     (select count(*) from public.schedule_updates) <> 0 then
    raise exception 'Authenticated role without JWT/profile saw application data';
  end if;
  begin perform count(*) from public.companies; raise exception 'restricted read accepted';
  exception when insufficient_privilege then null; end;
  begin insert into public.schedule_updates(id,revision) values (2,0);
    raise exception 'direct write accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select '02_privileges_realtime passed; transaction rolled back' as verification,
       current_user as effective_role;
