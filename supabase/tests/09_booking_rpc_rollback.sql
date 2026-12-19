-- Simulated JWT context, not a hosted Auth session. Entire fixture rolls back.
begin;
select pg_catalog.set_config('request.jwt.claim.sub',
  (select u.id::text from auth.users u where u.email = 'arjun.spodata@example.com'), true);
set local role authenticated;
do $$
declare
  made uuid;
  first_revision bigint;
  second_revision bigint;
  base_revision bigint;
  sample_day date := date '2035-02-01';
  start_at timestamptz := '2035-02-01 10:00+05:30';
  end_at timestamptz := '2035-02-01 11:00+05:30';
begin
  select s.revision into base_revision from public.schedule_updates s where s.id = 1;
  select c.booking_id, c.revision into made, first_revision
    from public.create_booking('20000000-0000-4000-8000-000000000001', 'ROOMSYNC_PHASE004_SQL_ROLLBACK', 2, start_at, end_at) c;
  if made is null or first_revision <> base_revision + 1 then
    raise exception 'Create confirmation or revision mismatch';
  end if;
  if (select count(*) from public.get_day_schedule(sample_day) d where d.booking_id = made) <> 1 or
     (select count(*) from public.get_my_bookings() m where m.booking_id = made) <> 1 or
     (select count(*) from public.find_available_rooms(start_at,end_at,2,
       '20000000-0000-4000-8000-000000000001') a) <> 0 then
    raise exception 'Read RPC visibility or availability mismatch';
  end if;
  if (select array_agg(a.capacity order by a.capacity) from
      public.find_available_rooms(start_at,end_at,7) a) <> array[8,10,12] then
    raise exception 'Availability capacity or order mismatch';
  end if;
  begin
    perform * from public.create_booking('20000000-0000-4000-8000-000000000001', 'ROOMSYNC_PHASE004_SQL_OVERLAP', 2, start_at, end_at);
    raise exception 'Overlap accepted';
  exception when sqlstate 'P1007' then null; end;
  if (select s.revision from public.schedule_updates s where s.id=1) <> first_revision then
    raise exception 'Rejected create changed audit or revision';
  end if;
  select c.revision into second_revision from public.cancel_booking(made) c;
  if second_revision <> first_revision + 1 then raise exception 'Cancellation revision mismatch'; end if;
  begin
    perform * from public.cancel_booking(made);
    raise exception 'Repeated cancellation accepted';
  exception when sqlstate 'P1009' then null; end;
  if (select s.revision from public.schedule_updates s where s.id=1) <> second_revision then
    raise exception 'Cancellation audit or revision mismatch';
  end if;
end $$;
reset role;
do $$
begin
  if (select count(*) from public.bookings b where b.title = 'ROOMSYNC_PHASE004_SQL_ROLLBACK' and b.status = 'cancelled') <> 1 or
     (select count(*) from public.booking_events e join public.bookings b on b.id=e.booking_id
       where b.title = 'ROOMSYNC_PHASE004_SQL_ROLLBACK') <> 2 then
    raise exception 'Transactional booking or event state mismatch';
  end if;
end $$;
rollback;
select '09_booking_rpc_rollback passed; transaction rolled back' as verification;
