-- Effective function privilege and hardening assertions; no mutation.
do $$
declare
  signature text;
  rpc regprocedure;
begin
  foreach signature in array array[
    'public.create_booking(uuid,text,integer,timestamp with time zone,timestamp with time zone)',
    'public.cancel_booking(uuid)',
    'public.get_day_schedule(date)',
    'public.get_my_bookings()',
    'public.find_available_rooms(timestamp with time zone,timestamp with time zone,integer,uuid)'
  ] loop
    rpc := signature::regprocedure;
    if has_function_privilege('anon',rpc,'EXECUTE') or
       not has_function_privilege('authenticated',rpc,'EXECUTE') then
      raise exception 'Booking RPC effective EXECUTE grant mismatch: %', signature;
    end if;
    if not exists (
      select 1 from pg_proc p where p.oid=rpc and p.prosecdef and
        'search_path=""' = any(p.proconfig)
    ) then raise exception 'Booking RPC security boundary mismatch: %',signature; end if;
  end loop;
  if has_function_privilege('anon',
       'public._check_booking_window(timestamp with time zone,timestamp with time zone)', 'EXECUTE') or
     has_function_privilege('authenticated',
       'public._check_booking_window(timestamp with time zone,timestamp with time zone)', 'EXECUTE') then
    raise exception 'Internal time validator is publicly executable';
  end if;
  if has_table_privilege('authenticated','public.bookings','SELECT') or
     has_table_privilege('authenticated','public.bookings','INSERT') or
     has_table_privilege('authenticated','public.bookings','UPDATE') or
     has_table_privilege('authenticated','public.booking_events','SELECT') or
     has_table_privilege('authenticated','public.companies','SELECT') then
    raise exception 'Direct table grant broadened';
  end if;
  if exists (
    select 1 from pg_publication_tables
    where pubname='supabase_realtime' and schemaname='public'
      and tablename in ('bookings','booking_events')
  ) then raise exception 'Sensitive booking table added to Realtime'; end if;
end $$;
select '11_booking_rpc_security passed' as verification;
