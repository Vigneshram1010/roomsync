-- Simulated JWT and rollback-only fault injection. No persistent triggers or data.
begin;
select pg_catalog.set_config('roomsync.phase004_baseline_revision',
  (select s.revision::text from public.schedule_updates s where s.id=1), true);
select pg_catalog.set_config('request.jwt.claim.sub',
  (select u.id::text from auth.users u where u.email='arjun.spodata@example.com'), true);
update public.rooms set is_active=false where id='20000000-0000-4000-8000-000000000001';
insert into public.bookings(id,room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
select '40000000-0000-4000-8000-000000000001',
       '20000000-0000-4000-8000-000000000001',p.id,p.company_id,
       'ROOMSYNC_PHASE004_HISTORICAL_PROBE',2,
       '2020-01-01 10:00+05:30','2020-01-01 11:00+05:30'
from public.profiles p join auth.users u on u.id=p.id
where u.email='arjun.spodata@example.com';
set local role authenticated;
do $$
begin
  begin
    perform * from public.create_booking('20000000-0000-4000-8000-000000000001',
      'ROOMSYNC_PHASE004_INACTIVE_PROBE',2,'2035-02-07 10:00+05:30','2035-02-07 11:00+05:30');
    raise exception 'Inactive room accepted';
  exception when sqlstate 'P1008' then null; end;
  begin
    perform * from public.cancel_booking('40000000-0000-4000-8000-000000000001');
    raise exception 'Historical booking cancellation accepted';
  exception when sqlstate 'P1010' then null; end;
end $$;
reset role;
update public.rooms set is_active=true where id='20000000-0000-4000-8000-000000000001';

create function pg_temp.phase004_fail_audit() returns trigger
language plpgsql as $$
begin
  raise exception 'Audit fault probe' using errcode='P1999';
end $$;
create trigger phase004_fail_audit before insert on public.booking_events
  for each row execute function pg_temp.phase004_fail_audit();
set local role authenticated;
do $$
begin
  begin
    perform * from public.create_booking('20000000-0000-4000-8000-000000000001',
      'ROOMSYNC_PHASE004_AUDIT_FAULT',2,'2035-02-07 10:00+05:30','2035-02-07 11:00+05:30');
    raise exception 'Audit fault failed to abort create';
  exception when sqlstate 'P1999' then null; end;
end $$;
reset role;
drop trigger phase004_fail_audit on public.booking_events;
do $$
begin
  if exists (select 1 from public.bookings where title='ROOMSYNC_PHASE004_AUDIT_FAULT') or
     (select count(*) from public.booking_events) <> 0 or
     (select revision from public.schedule_updates where id=1) <>
       pg_catalog.current_setting('roomsync.phase004_baseline_revision')::bigint then
    raise exception 'Audit fault did not roll back mutation';
  end if;
end $$;

create function pg_temp.phase004_fail_revision() returns trigger
language plpgsql as $$
begin
  raise exception 'Revision fault probe' using errcode='P1998';
end $$;
create trigger phase004_fail_revision before update on public.schedule_updates
  for each row execute function pg_temp.phase004_fail_revision();
set local role authenticated;
do $$
begin
  begin
    perform * from public.create_booking('20000000-0000-4000-8000-000000000001',
      'ROOMSYNC_PHASE004_REVISION_FAULT',2,'2035-02-07 10:00+05:30','2035-02-07 11:00+05:30');
    raise exception 'Revision fault failed to abort create';
  exception when sqlstate 'P1998' then null; end;
end $$;
reset role;
drop trigger phase004_fail_revision on public.schedule_updates;
do $$
begin
  if exists (select 1 from public.bookings where title='ROOMSYNC_PHASE004_REVISION_FAULT') or
     (select count(*) from public.booking_events) <> 0 or
     (select revision from public.schedule_updates where id=1) <>
       pg_catalog.current_setting('roomsync.phase004_baseline_revision')::bigint then
    raise exception 'Revision fault did not roll back booking and audit';
  end if;
end $$;

insert into public.bookings(id,room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
select '40000000-0000-4000-8000-000000000002',
       '20000000-0000-4000-8000-000000000001',p.id,p.company_id,
       'ROOMSYNC_PHASE004_CURRENT_PROBE',2,
       pg_catalog.clock_timestamp() - interval '15 minutes',
       pg_catalog.clock_timestamp() + interval '15 minutes'
from public.profiles p join auth.users u on u.id=p.id
where u.email='arjun.spodata@example.com';
set local role authenticated;
do $$
begin
  if (select count(*) from public.cancel_booking('40000000-0000-4000-8000-000000000002')) <> 1 then
    raise exception 'Ongoing meeting cancellation failed';
  end if;
end $$;
reset role;

select pg_catalog.set_config('request.jwt.claim.sub','ffffffff-ffff-4fff-8fff-ffffffffffff',true);
set local role authenticated;
do $$
begin
  begin
    perform * from public.create_booking('20000000-0000-4000-8000-000000000001',
      'ROOMSYNC_PHASE004_MISSING_PROFILE',2,'2035-02-07 10:00+05:30','2035-02-07 11:00+05:30');
    raise exception 'Missing-profile create accepted';
  exception when no_data_found then null; end;
  begin
    perform * from public.cancel_booking('ffffffff-ffff-4fff-8fff-ffffffffffff');
    raise exception 'Missing-profile cancel accepted';
  exception when no_data_found then null; end;
  begin
    perform * from public.get_day_schedule(date '2035-02-07');
    raise exception 'Missing-profile schedule accepted';
  exception when no_data_found then null; end;
  begin
    perform * from public.get_my_bookings();
    raise exception 'Missing-profile personal bookings accepted';
  exception when no_data_found then null; end;
  begin
    perform * from public.find_available_rooms('2035-02-07 10:00+05:30',
      '2035-02-07 11:00+05:30',2);
    raise exception 'Missing-profile availability accepted';
  exception when no_data_found then null; end;
end $$;
reset role;
rollback;
select '10_booking_faults_and_auth passed; transaction rolled back' as verification;
