-- Run only immediately after a fresh Phase 002 deployment, before demo users.
-- This script intentionally becomes inapplicable after legitimate application use.
do $$
begin
  if (select count(*) from public.profiles) <> 0 then
    raise exception 'Initial deployment has profiles'; end if;
  if (select count(*) from public.bookings) <> 0 then
    raise exception 'Initial deployment has bookings'; end if;
  if (select count(*) from public.booking_events) <> 0 then
    raise exception 'Initial deployment has audit events'; end if;
  if (select count(*) from public.schedule_updates) <> 1 or
     not exists (select 1 from public.schedule_updates where id=1 and revision=0) then
    raise exception 'Initial revision state mismatch'; end if;
end $$;
select '05_initial_deployment_state passed' as verification,
       current_user as effective_role;
