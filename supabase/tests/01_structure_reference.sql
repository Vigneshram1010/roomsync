-- Reusable schema, reference-data and constraint checks. A failed assertion aborts.
-- All mutation probes are transaction-scoped and rolled back.
begin;
do $$
declare
  t text;
  required_constraint text;
  required_column text;
begin
  foreach t in array array['companies','profiles','rooms','bookings','booking_events','schedule_updates'] loop
    if to_regclass('public.' || t) is null then raise exception 'Missing table: %', t; end if;
    if not (select relrowsecurity from pg_class where oid = to_regclass('public.' || t)) then
      raise exception 'RLS disabled on %', t;
    end if;
  end loop;

  foreach required_column in array array[
    'companies.id','companies.name','companies.created_at',
    'profiles.id','profiles.company_id','profiles.full_name','profiles.role','profiles.created_at',
    'rooms.id','rooms.name','rooms.capacity','rooms.opening_time','rooms.closing_time','rooms.is_active','rooms.created_at',
    'bookings.id','bookings.room_id','bookings.booked_by','bookings.company_id','bookings.title','bookings.attendee_count','bookings.starts_at','bookings.ends_at','bookings.status','bookings.created_at','bookings.cancelled_at','bookings.cancelled_by',
    'booking_events.id','booking_events.booking_id','booking_events.actor_id','booking_events.action','booking_events.occurred_at',
    'schedule_updates.id','schedule_updates.revision'
  ] loop
    if not exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = split_part(required_column,'.',1)
        and column_name = split_part(required_column,'.',2)
    ) then raise exception 'Missing column: %', required_column; end if;
  end loop;

  foreach required_constraint in array array[
    'companies_pkey','companies_name_key','companies_name_nonblank',
    'profiles_pkey','profiles_id_fkey','profiles_company_id_fkey','profiles_full_name_nonblank','members_require_company',
    'rooms_pkey','rooms_name_key','rooms_capacity_positive','rooms_hours_ordered',
    'bookings_pkey','bookings_room_id_fkey','bookings_booked_by_fkey','bookings_company_id_fkey','bookings_cancelled_by_fkey','bookings_attendee_count_positive','bookings_time_ordered','bookings_cancellation_consistent','bookings_cancellation_after_creation','no_overlapping_bookings',
    'booking_events_pkey','booking_events_booking_id_fkey','booking_events_actor_id_fkey',
    'schedule_updates_pkey','schedule_updates_singleton','schedule_updates_revision_nonnegative'
  ] loop
    if not exists (select 1 from pg_constraint where conname = required_constraint and connamespace = 'public'::regnamespace) then
      raise exception 'Missing constraint: %', required_constraint;
    end if;
  end loop;

  if not exists (
    select 1 from pg_constraint where conname = 'no_overlapping_bookings' and contype = 'x'
      and pg_get_constraintdef(oid) ilike '%gist%'
      and pg_get_constraintdef(oid) like '%tstzrange%'
      and pg_get_constraintdef(oid) like '%[)%'
      and pg_get_constraintdef(oid) like '%confirmed%'
  ) then raise exception 'Exclusion constraint definition mismatch'; end if;
  if not exists (select 1 from pg_extension where extname = 'btree_gist') then
    raise exception 'btree_gist missing';
  end if;
end $$;

do $$
begin
  if (select count(*) from public.companies) <> 3 or
     (select array_agg(name order by name) from public.companies) <>
       array['GoFloaters','IBM','Spodata Solutions'] then
    raise exception 'Company reference data mismatch';
  end if;
  if (select count(*) from public.rooms) <> 5 or exists (
    select 1 from public.rooms r
    full join (values ('Kaveri',4),('Narmada',6),('Godavari',8),('Yamuna',10),('Ganga',12)) expected(name,capacity)
      on r.name = expected.name
    where r.id is null or expected.name is null or r.capacity <> expected.capacity
      or r.opening_time <> time '08:00' or r.closing_time <> time '20:00' or not r.is_active
  ) then raise exception 'Room reference data mismatch'; end if;
  if (select count(*) from public.schedule_updates) <> 1 or
     not exists (select 1 from public.schedule_updates where id=1 and revision >= 0) then
    raise exception 'Schedule revision structure mismatch'; end if;
end $$;

do $$
begin
  begin
    insert into public.rooms(name,capacity) values ('invalid-capacity',0);
    raise exception 'Invalid room capacity accepted';
  exception when check_violation then null; end;
  begin
    insert into public.rooms(name,capacity,opening_time,closing_time)
      values ('invalid-hours',2,time '20:00',time '08:00');
    raise exception 'Invalid opening hours accepted';
  exception when check_violation then null; end;
  begin
    insert into public.schedule_updates(id,revision) values (2,0);
    raise exception 'Second schedule row accepted';
  exception when check_violation then null; end;
  begin
    update public.schedule_updates set revision=-1 where id=1;
    raise exception 'Negative revision accepted';
  exception when check_violation then null; end;
  begin
    insert into public.profiles(id,full_name,role)
      values ('30000000-0000-4000-8000-000000000001','Invalid Member','member');
    raise exception 'Member without company accepted';
  exception when check_violation then null; end;
end $$;
rollback;
select '01_structure_reference passed; transaction rolled back' as verification,
       current_user as effective_role;
