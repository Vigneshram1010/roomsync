-- Phase 004 correction: null company never implies shared-company visibility.
create or replace function public.get_day_schedule(p_day date)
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
      (actor_company is not null and b.company_id is not null and b.company_id = actor_company)
      then b.title else 'Booked'::text end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id is not null and b.company_id = actor_company)
      then b.booked_by else null::uuid end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id is not null and b.company_id = actor_company)
      then p.full_name else null::text end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id is not null and b.company_id = actor_company)
      then b.company_id else null::uuid end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id is not null and b.company_id = actor_company)
      then c.name else null::text end,
    case when actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id is not null and b.company_id = actor_company)
      then b.attendee_count else null::integer end,
    b.booked_by = actor,
    (actor_role = 'admin' or b.booked_by = actor) and b.ends_at > pg_catalog.clock_timestamp(),
    not (actor_role = 'admin' or b.booked_by = actor or
      (actor_company is not null and b.company_id is not null and b.company_id = actor_company))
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
