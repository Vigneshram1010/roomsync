-- Structural and role-switch verification before real-user API tests.
begin;
do $$
begin
  if has_function_privilege('anon', 'public.get_my_profile()', 'EXECUTE') or
     not has_function_privilege('authenticated', 'public.get_my_profile()', 'EXECUTE') then
    raise exception 'Profile RPC EXECUTE grants mismatch';
  end if;
  if not exists (
    select 1 from pg_proc p where p.oid='public.get_my_profile()'::regprocedure
      and p.prosecdef and 'search_path=""' = any(p.proconfig)
  ) then raise exception 'Profile RPC security boundary mismatch'; end if;
  if not has_table_privilege('service_role','public.profiles','INSERT') or
     not has_table_privilege('service_role','public.profiles','SELECT') or
     has_table_privilege('service_role','public.profiles','UPDATE') or
     has_table_privilege('service_role','public.profiles','DELETE') then
    raise exception 'Provisioning profile grants mismatch'; end if;
end $$;
set local role anon;
do $$ begin
  if current_user <> 'anon' then raise exception 'anon role switch failed'; end if;
  begin perform * from public.get_my_profile(); raise exception 'anon RPC access accepted';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set local role authenticated;
do $$ begin
  if current_user <> 'authenticated' then raise exception 'authenticated role switch failed'; end if;
  begin perform * from public.get_my_profile(); raise exception 'missing JWT accepted';
  exception when invalid_authorization_specification then null; end;
end $$;
reset role;
rollback;
select '06_profile_rpc_security passed; transaction rolled back' as verification,
       current_user as effective_role;
