-- Phase 009: read-only, role-gated audit history. No direct table grants.
create function public.get_admin_booking_history(p_from date default null, p_to date default null)
returns table (
  event_id uuid, booking_id uuid, action public.booking_event_action,
  occurred_at timestamptz, title text, room_name text, actor_name text
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if not exists (select 1 from public.profiles p where p.id = actor and p.role = 'admin') then
    raise exception 'Centre admin required' using errcode = 'P1008';
  end if;
  if p_from is not null and p_to is not null and p_from > p_to then
    raise exception 'Invalid date range' using errcode = 'P1003';
  end if;
  return query
  select recent.event_id, recent.booking_id, recent.action, recent.occurred_at,
         recent.title, recent.room_name, recent.actor_name
  from (
    select e.id as event_id, e.booking_id, e.action, e.occurred_at,
           b.title, r.name as room_name, p.full_name as actor_name
    from public.booking_events e
    join public.bookings b on b.id = e.booking_id
    join public.rooms r on r.id = b.room_id
    join public.profiles p on p.id = e.actor_id
    where (p_from is null or (e.occurred_at at time zone 'Asia/Kolkata')::date >= p_from)
      and (p_to is null or (e.occurred_at at time zone 'Asia/Kolkata')::date <= p_to)
    order by e.occurred_at desc, e.id desc
    limit 200
  ) recent
  order by recent.occurred_at asc, recent.event_id asc;
end;
$$;
revoke all on function public.get_admin_booking_history(date,date) from public, anon, authenticated;
grant execute on function public.get_admin_booking_history(date,date) to authenticated;
