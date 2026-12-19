-- DEFERRED until Phase 003 creates at least one legitimate fictional profile.
-- Run in SQL Editor only after 01 and 02 pass. Everything rolls back.
-- This tests sequential constraints, NOT simultaneous transaction behavior.
begin;
do $$
declare
  actor uuid;
  booking_company uuid;
  room_one uuid := '20000000-0000-4000-8000-000000000001';
  room_two uuid := '20000000-0000-4000-8000-000000000002';
  existing_booking uuid;
  adjacent_booking uuid;
begin
  select id, company_id into actor, booking_company from public.profiles order by id limit 1;
  if actor is null then raise exception 'DEFERRED: no legitimate profile exists until Phase 003'; end if;

  begin
    insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
      values(room_one,actor,booking_company,'Invalid count',0,'2035-01-01 10:00+05:30','2035-01-01 11:00+05:30');
    raise exception 'Invalid attendee count accepted';
  exception when check_violation then null; end;
  begin
    insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
      values(room_one,actor,booking_company,'Invalid order',1,'2035-01-01 11:00+05:30','2035-01-01 10:00+05:30');
    raise exception 'Invalid booking time order accepted';
  exception when check_violation then null; end;
  begin
    insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at,status)
      values(room_one,actor,booking_company,'Invalid cancellation',1,'2035-01-01 12:00+05:30','2035-01-01 13:00+05:30','cancelled');
    raise exception 'Missing cancellation metadata accepted';
  exception when check_violation then null; end;
  begin
    insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at,status,cancelled_at,cancelled_by)
      values(room_one,actor,booking_company,'Invalid cancellation time',1,'2035-01-01 12:00+05:30','2035-01-01 13:00+05:30','cancelled','2000-01-01 00:00+00',actor);
    raise exception 'Early cancellation accepted';
  exception when check_violation then null; end;

  insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
    values(room_one,actor,booking_company,'Base',1,'2035-01-01 10:00+05:30','2035-01-01 11:00+05:30') returning id into existing_booking;

  begin
    insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
      values(room_one,actor,booking_company,'Overlap',1,'2035-01-01 10:30+05:30','2035-01-01 11:30+05:30');
    raise exception 'Overlapping confirmed booking accepted';
  exception when exclusion_violation then null; end;
  begin
    insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
      values(room_one,actor,booking_company,'Identical',1,'2035-01-01 10:00+05:30','2035-01-01 11:00+05:30');
    raise exception 'Identical confirmed booking accepted';
  exception when exclusion_violation then null; end;
  begin
    insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
      values(room_one,actor,booking_company,'Contains',1,'2035-01-01 09:45+05:30','2035-01-01 11:15+05:30');
    raise exception 'Containing confirmed booking accepted';
  exception when exclusion_violation then null; end;

  insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
    values(room_one,actor,booking_company,'Adjacent',1,'2035-01-01 11:00+05:30','2035-01-01 12:00+05:30') returning id into adjacent_booking;
  insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
    values(room_two,actor,booking_company,'Other room',1,'2035-01-01 10:00+05:30','2035-01-01 11:00+05:30');
  insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at,status,cancelled_at,cancelled_by)
    values(room_one,actor,booking_company,'Cancelled',1,'2035-01-01 12:00+05:30','2035-01-01 13:00+05:30','cancelled',now(),actor);
  insert into public.bookings(room_id,booked_by,company_id,title,attendee_count,starts_at,ends_at)
    values(room_one,actor,booking_company,'Reused cancelled slot',1,'2035-01-01 12:00+05:30','2035-01-01 13:00+05:30');

  begin
    update public.bookings set starts_at='2035-01-01 10:30+05:30' where id=adjacent_booking;
    raise exception 'Overlapping update accepted';
  exception when exclusion_violation then null; end;
  if not exists(select 1 from public.bookings where id=existing_booking) then
    raise exception 'Base fixture was lost';
  end if;
end $$;
rollback;
select '03_booking_constraints passed; transaction rolled back' as verification,
       current_user as effective_role;
