-- Phase 004. All client access to bookings and audit remains through narrow RPCs.
-- P1003 invalid window/input, P1004 capacity, P1005 hours/day, P1006 past,
-- P1007 conflict, P1008 unavailable/not authorized, P1009 already cancelled,
-- P1010 completed. 28000 unauthenticated; P0002 missing profile.
create function public._check_booking_window(p_starts_at timestamptz, p_ends_at timestamptz)
returns void
language plpgsql volatile security definer set search_path = ''
as $$
declare
  local_start timestamp;
  local_end timestamp;
begin
  if p_starts_at is null or p_ends_at is null or
     not pg_catalog.isfinite(p_starts_at) or not pg_catalog.isfinite(p_ends_at) or
     p_ends_at <= p_starts_at or p_ends_at - p_starts_at < interval '15 minutes' then
    raise exception 'Invalid time range or duration' using errcode = 'P1003';
  end if;
  if p_starts_at < pg_catalog.clock_timestamp() then
    raise exception 'Start time is in the past' using errcode = 'P1006';
  end if;
  local_start := p_starts_at at time zone 'Asia/Kolkata';
  local_end := p_ends_at at time zone 'Asia/Kolkata';
  if pg_catalog.date_part('minute', local_start)::int % 15 <> 0 or
     pg_catalog.date_part('second', local_start) <> 0 or
     pg_catalog.date_part('minute', local_end)::int % 15 <> 0 or
     pg_catalog.date_part('second', local_end) <> 0 then
    raise exception 'Use 15-minute boundaries in centre time' using errcode = 'P1003';
  end if;
  if local_start::date <> local_end::date then
    raise exception 'Booking must stay within one centre day' using errcode = 'P1005';
  end if;
end;
$$;
revoke all on function public._check_booking_window(timestamptz,timestamptz)
  from public, anon, authenticated;

create function public.create_booking(
  p_room_id uuid, p_title text, p_attendee_count integer,
  p_starts_at timestamptz, p_ends_at timestamptz
)
returns table (
  booking_id uuid, room_id uuid, booked_by uuid, company_id uuid,
  title text, attendee_count integer, starts_at timestamptz, ends_at timestamptz,
  created_at timestamptz, revision bigint
)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_company uuid;
  selected_room public.rooms%rowtype;
  new_id uuid;
  made_at timestamptz;
  next_revision bigint;
begin
  if actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select p.company_id into actor_company from public.profiles p where p.id = actor;
  if not found then raise exception 'Application profile missing' using errcode = 'P0002'; end if;
  if p_room_id is null or p_title is null or
     pg_catalog.length(pg_catalog.btrim(p_title)) not between 1 and 120 or
     p_attendee_count is null or p_attendee_count < 1 then
    raise exception 'Invalid booking details' using errcode = 'P1003';
  end if;
  perform public._check_booking_window(p_starts_at, p_ends_at);
  select r.* into selected_room from public.rooms r
    where r.id = p_room_id and r.is_active;
  if not found then raise exception 'Room unavailable' using errcode = 'P1008'; end if;
  if p_attendee_count > selected_room.capacity then
    raise exception 'Attendee count exceeds room capacity' using errcode = 'P1004';
  end if;
  if (p_starts_at at time zone 'Asia/Kolkata')::time < selected_room.opening_time or
     (p_ends_at at time zone 'Asia/Kolkata')::time > selected_room.closing_time then
    raise exception 'Outside room opening hours' using errcode = 'P1005';
  end if;
  made_at := pg_catalog.clock_timestamp();
  insert into public.bookings(room_id, booked_by, company_id, title, attendee_count,
                              starts_at, ends_at, status, created_at)
    values (p_room_id, actor, actor_company, pg_catalog.btrim(p_title), p_attendee_count,
            p_starts_at, p_ends_at, 'confirmed', made_at)
    returning id into new_id;
  insert into public.booking_events(booking_id, actor_id, action, occurred_at)
    values (new_id, actor, 'created', made_at);
  update public.schedule_updates s set revision = s.revision + 1
    where s.id = 1 returning s.revision into next_revision;
  if not found then raise exception 'Schedule revision unavailable' using errcode = 'P1011'; end if;
  return query select new_id, p_room_id, actor, actor_company, pg_catalog.btrim(p_title),
                      p_attendee_count, p_starts_at, p_ends_at, made_at, next_revision;
exception when exclusion_violation then
  raise exception 'Room is no longer available' using errcode = 'P1007';
end;
$$;
revoke all on function public.create_booking(uuid,text,integer,timestamptz,timestamptz)
  from public, anon;
grant execute on function public.create_booking(uuid,text,integer,timestamptz,timestamptz)
  to authenticated;

create function public.cancel_booking(p_booking_id uuid)
returns table (booking_id uuid, cancelled_at timestamptz, revision bigint)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_role public.user_role;
  target public.bookings%rowtype;
  cancelled_time timestamptz;
  next_revision bigint;
begin
  if actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select p.role into actor_role from public.profiles p where p.id = actor;
  if not found then raise exception 'Application profile missing' using errcode = 'P0002'; end if;
  select b.* into target from public.bookings b where b.id = p_booking_id for update;
  if not found or (actor_role <> 'admin' and target.booked_by is distinct from actor) then
    raise exception 'Booking unavailable' using errcode = 'P1008';
  end if;
  if target.status = 'cancelled' then
    raise exception 'Booking already cancelled' using errcode = 'P1009';
  end if;
  if target.ends_at <= pg_catalog.clock_timestamp() then
    raise exception 'Completed booking cannot be cancelled' using errcode = 'P1010';
  end if;
  cancelled_time := pg_catalog.clock_timestamp();
  update public.bookings b set status = 'cancelled',
    cancelled_at = cancelled_time, cancelled_by = actor where b.id = p_booking_id;
  insert into public.booking_events(booking_id, actor_id, action, occurred_at)
    values (p_booking_id, actor, 'cancelled', cancelled_time);
  update public.schedule_updates s set revision = s.revision + 1
    where s.id = 1 returning s.revision into next_revision;
  if not found then raise exception 'Schedule revision unavailable' using errcode = 'P1011'; end if;
  return query select p_booking_id, cancelled_time, next_revision;
end;
$$;
revoke all on function public.cancel_booking(uuid) from public, anon;
grant execute on function public.cancel_booking(uuid) to authenticated;

create function public.get_day_schedule(p_day date)
returns table (
  booking_id uuid, room_id uuid, room_name text, starts_at timestamptz,
  ends_at timestamptz, title text, booked_by uuid, booker_name text,
  company_id uuid, company_name text, attendee_count integer,
  is_mine boolean, can_cancel boolean, is_private boolean
)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
  actor_role public.user_role;
  actor_company uuid;
  day_start timestamptz;
  day_end timestamptz;
begin
  if actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select p.role, p.company_id into actor_role, actor_company from public.profiles p where p.id = actor;
  if not found then raise exception 'Application profile missing' using errcode = 'P0002'; end if;
  if p_day is null or p_day = 'infinity'::date or p_day = '-infinity'::date then
    raise exception 'Invalid centre date' using errcode = 'P1003';
  end if;
  day_start := p_day::timestamp at time zone 'Asia/Kolkata';
  day_end := (p_day + 1)::timestamp at time zone 'Asia/Kolkata';
  return query
  select
    case when actor_role = 'admin' or b.booked_by = actor then b.id else null::uuid end,
    r.id, r.name, b.starts_at, b.ends_at,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id = actor_company)
      then b.title else 'Booked'::text end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id = actor_company)
      then b.booked_by else null::uuid end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id = actor_company)
      then p.full_name else null::text end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id = actor_company)
      then b.company_id else null::uuid end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id = actor_company)
      then c.name else null::text end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id = actor_company)
      then b.attendee_count else null::integer end,
    b.booked_by = actor,
    (actor_role = 'admin' or b.booked_by = actor) and b.ends_at > pg_catalog.clock_timestamp(),
    not (actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id = actor_company))
  from public.bookings b
  join public.rooms r on r.id = b.room_id
  join public.profiles p on p.id = b.booked_by
  left join public.companies c on c.id = b.company_id
  where b.status = 'confirmed' and b.starts_at < day_end and b.ends_at > day_start
  order by b.starts_at, r.name, b.id;
end;
$$;
revoke all on function public.get_day_schedule(date) from public, anon;
grant execute on function public.get_day_schedule(date) to authenticated;

create function public.get_my_bookings()
returns table (
  booking_id uuid, room_id uuid, room_name text, title text, attendee_count integer,
  starts_at timestamptz, ends_at timestamptz, status public.booking_status,
  created_at timestamptz, cancelled_at timestamptz, cancelled_by uuid
)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = actor) then
    raise exception 'Application profile missing' using errcode = 'P0002';
  end if;
  return query
  select b.id, r.id, r.name, b.title, b.attendee_count, b.starts_at,
         b.ends_at, b.status, b.created_at, b.cancelled_at, b.cancelled_by
  from public.bookings b join public.rooms r on r.id = b.room_id
  where b.booked_by = actor
  order by b.starts_at desc, b.id desc
  limit 100;
end;
$$;
revoke all on function public.get_my_bookings() from public, anon;
grant execute on function public.get_my_bookings() to authenticated;

create function public.find_available_rooms(
  p_starts_at timestamptz, p_ends_at timestamptz,
  p_attendee_count integer, p_preferred_room_id uuid default null
)
returns table (
  room_id uuid, room_name text, capacity integer,
  opening_time time, closing_time time
)
language plpgsql volatile security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = actor) then
    raise exception 'Application profile missing' using errcode = 'P0002';
  end if;
  if p_attendee_count is null or p_attendee_count < 1 then
    raise exception 'Invalid attendee count' using errcode = 'P1003';
  end if;
  perform public._check_booking_window(p_starts_at, p_ends_at);
  return query
  select r.id, r.name, r.capacity, r.opening_time, r.closing_time
  from public.rooms r
  where r.is_active and r.capacity >= p_attendee_count
    and (p_preferred_room_id is null or r.id = p_preferred_room_id)
    and (p_starts_at at time zone 'Asia/Kolkata')::time >= r.opening_time
    and (p_ends_at at time zone 'Asia/Kolkata')::time <= r.closing_time
    and not exists (
      select 1 from public.bookings b
      where b.room_id = r.id and b.status = 'confirmed'
        and b.starts_at < p_ends_at and b.ends_at > p_starts_at
    )
  order by r.capacity, r.name, r.id;
end;
$$;
revoke all on function public.find_available_rooms(timestamptz,timestamptz,integer,uuid)
  from public, anon;
grant execute on function public.find_available_rooms(timestamptz,timestamptz,integer,uuid)
  to authenticated;
