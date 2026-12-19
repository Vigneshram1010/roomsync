-- Run after administrative provisioning. No mutation.
do $$
begin
  if (select count(*) from auth.users) <> 7 or
     (select count(*) from public.profiles) <> 7 then
    raise exception 'Expected exactly seven Auth users and seven profiles';
  end if;
  if exists (
    select 1 from public.profiles p full join auth.users u on u.id=p.id
    where p.id is null or u.id is null or u.email_confirmed_at is null
  ) then raise exception 'Missing or unconfirmed Auth/profile identity'; end if;
  if exists (
    select 1 from (values
      ('arjun.spodata@example.com','Arjun Raman','member','10000000-0000-4000-8000-000000000001'::uuid),
      ('priya.spodata@example.com','Priya Menon','member','10000000-0000-4000-8000-000000000001'::uuid),
      ('karthik.gofloaters@example.com','Karthik Iyer','member','10000000-0000-4000-8000-000000000002'::uuid),
      ('ananya.gofloaters@example.com','Ananya Rao','member','10000000-0000-4000-8000-000000000002'::uuid),
      ('rahul.ibm@example.com','Rahul Sharma','member','10000000-0000-4000-8000-000000000003'::uuid),
      ('meera.ibm@example.com','Meera Krishnan','member','10000000-0000-4000-8000-000000000003'::uuid),
      ('admin.roomsync@example.com','Vikram Narayanan','admin',null::uuid)
    ) expected(email,full_name,role,company_id)
    left join auth.users u on u.email=expected.email
    left join public.profiles p on p.id=u.id
    where p.id is null or p.full_name<>expected.full_name
      or p.role::text<>expected.role or p.company_id is distinct from expected.company_id
  ) then raise exception 'Demo identity assignment mismatch'; end if;
  if (select count(*) from public.profiles where role='member') <> 6 or
     (select count(*) from public.profiles where role='admin' and company_id is null) <> 1 then
    raise exception 'Role distribution mismatch'; end if;
  if exists (
    select c.id from public.companies c left join public.profiles p
      on p.company_id=c.id and p.role='member'
    group by c.id having count(p.id)<>2
  ) then raise exception 'Company member distribution mismatch'; end if;
end $$;
select '07_demo_identity_verification passed' as verification,
       (select count(*) from auth.users) as auth_count,
       (select count(*) from public.profiles) as profile_count;
