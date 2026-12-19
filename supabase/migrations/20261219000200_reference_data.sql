-- Deterministic reference IDs support later fictional demo user provisioning.
insert into public.companies (id, name) values
  ('10000000-0000-4000-8000-000000000001', 'Spodata Solutions'),
  ('10000000-0000-4000-8000-000000000002', 'GoFloaters'),
  ('10000000-0000-4000-8000-000000000003', 'IBM');

insert into public.rooms (id, name, capacity) values
  ('20000000-0000-4000-8000-000000000001', 'Kaveri', 4),
  ('20000000-0000-4000-8000-000000000002', 'Narmada', 6),
  ('20000000-0000-4000-8000-000000000003', 'Godavari', 8),
  ('20000000-0000-4000-8000-000000000004', 'Yamuna', 10),
  ('20000000-0000-4000-8000-000000000005', 'Ganga', 12);

insert into public.schedule_updates (id, revision) values (1, 0);
