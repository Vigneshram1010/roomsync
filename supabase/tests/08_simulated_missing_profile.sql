-- Simulated authenticated JWT subject, not a real hosted Auth session.
-- Rollback leaves no data or session-setting residue.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub', 'ffffffff-ffff-4fff-8fff-ffffffffffff', true);
do $$
begin
  if auth.uid() <> 'ffffffff-ffff-4fff-8fff-ffffffffffff'::uuid then
    raise exception 'Simulated JWT subject was not applied';
  end if;
  begin
    perform * from public.get_my_profile();
    raise exception 'Missing-profile caller was accepted';
  exception when no_data_found then null; end;
  if exists (select 1 from public.profiles) or
     exists (select 1 from public.rooms) or
     exists (select 1 from public.schedule_updates) then
    raise exception 'Missing-profile caller could see protected application rows';
  end if;
  if has_table_privilege('authenticated', 'public.bookings', 'SELECT') or
     has_table_privilege('authenticated', 'public.booking_events', 'SELECT') or
     has_table_privilege('authenticated', 'public.companies', 'SELECT') then
    raise exception 'Restricted direct table read grant was found';
  end if;
end $$;
reset role;
rollback;
select '08_simulated_missing_profile passed; transaction rolled back' as verification,
       current_user as effective_role;
