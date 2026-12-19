-- Phase 003: authenticated own-profile lookup and narrow admin provisioning grants.
-- Existing application table grants and RLS policies are unchanged.
create function public.get_my_profile()
returns table (
  id uuid,
  full_name text,
  role public.user_role,
  company_id uuid,
  company_name text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  caller_id uuid := auth.uid();
begin
  if caller_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  return query
  select p.id, p.full_name, p.role, p.company_id, c.name
  from public.profiles p
  left join public.companies c on c.id = p.company_id
  where p.id = caller_id;

  if not found then
    raise exception 'Application profile missing' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.get_my_profile() from public, anon;
grant execute on function public.get_my_profile() to authenticated;

-- The project disables automatic API grants. Administrative account creation
-- needs only profile lookup/insert and company lookup. The provisioning script
-- uses a secret key outside the browser and cannot update or delete profiles.
grant select, insert on table public.profiles to service_role;
grant select on table public.companies to service_role;
