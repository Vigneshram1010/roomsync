-- RoomSync Phase 002: additive schema and baseline privileges.
-- All application foreign keys use RESTRICT to preserve historical associations.
create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

create type public.user_role as enum ('member', 'admin');
create type public.booking_status as enum ('confirmed', 'cancelled');
create type public.booking_event_action as enum ('created', 'cancelled');

create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  constraint companies_name_nonblank check (length(btrim(name)) > 0)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  company_id uuid references public.companies(id) on delete restrict,
  full_name text not null,
  role public.user_role not null,
  created_at timestamptz not null default now(),
  constraint profiles_full_name_nonblank check (length(btrim(full_name)) > 0),
  constraint members_require_company check (role <> 'member' or company_id is not null)
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  capacity integer not null,
  opening_time time without time zone not null default time '08:00',
  closing_time time without time zone not null default time '20:00',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint rooms_name_nonblank check (length(btrim(name)) > 0),
  constraint rooms_capacity_positive check (capacity > 0),
  constraint rooms_hours_ordered check (closing_time > opening_time)
);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete restrict,
  booked_by uuid not null references public.profiles(id) on delete restrict,
  company_id uuid references public.companies(id) on delete restrict,
  title text not null,
  attendee_count integer not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.booking_status not null default 'confirmed',
  created_at timestamptz not null default now(),
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles(id) on delete restrict,
  constraint bookings_title_nonblank check (length(btrim(title)) > 0),
  constraint bookings_attendee_count_positive check (attendee_count > 0),
  constraint bookings_time_ordered check (ends_at > starts_at),
  constraint bookings_cancellation_consistent check (
    (status = 'confirmed' and cancelled_at is null and cancelled_by is null)
    or (status = 'cancelled' and cancelled_at is not null and cancelled_by is not null)
  ),
  constraint bookings_cancellation_after_creation check (cancelled_at is null or cancelled_at >= created_at),
  constraint no_overlapping_bookings exclude using gist (
    room_id extensions.gist_uuid_ops with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status = 'confirmed')
);

create table public.booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete restrict,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  action public.booking_event_action not null,
  occurred_at timestamptz not null default now()
);

create table public.schedule_updates (
  id integer primary key,
  revision bigint not null default 0,
  constraint schedule_updates_singleton check (id = 1),
  constraint schedule_updates_revision_nonnegative check (revision >= 0)
);

-- The exclusion index already covers room equality and overlapping time ranges.
create index profiles_company_id_idx on public.profiles (company_id);
create index bookings_booked_by_starts_at_idx on public.bookings (booked_by, starts_at desc);
create index bookings_company_id_starts_at_idx on public.bookings (company_id, starts_at desc);
create index bookings_starts_at_idx on public.bookings (starts_at);
create index bookings_cancelled_by_idx on public.bookings (cancelled_by) where cancelled_by is not null;
create index booking_events_booking_id_occurred_at_idx on public.booking_events (booking_id, occurred_at desc);
create index booking_events_actor_id_idx on public.booking_events (actor_id);

alter table public.companies enable row level security;
alter table public.profiles enable row level security;
alter table public.rooms enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_events enable row level security;
alter table public.schedule_updates enable row level security;

-- Explicit object grants. The PostgreSQL role authenticated is distinct from
-- the member/admin application role stored in public.profiles.
revoke all on table public.companies, public.profiles, public.rooms,
  public.bookings, public.booking_events, public.schedule_updates from public, anon, authenticated;
grant select on table public.profiles, public.rooms, public.schedule_updates to authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated using (id = (select auth.uid()));

-- The profile subquery sees only the caller's row through profiles_select_own.
create policy rooms_select_active_for_profile on public.rooms
  for select to authenticated using (
    is_active and exists (
      select 1 from public.profiles p where p.id = (select auth.uid())
    )
  );

create policy schedule_updates_select_for_profile on public.schedule_updates
  for select to authenticated using (
    id = 1 and exists (
      select 1 from public.profiles p where p.id = (select auth.uid())
    )
  );

-- Realtime carries only the non-sensitive singleton revision.
alter publication supabase_realtime add table public.schedule_updates;
