# Approved architecture

The React/TypeScript/Vite frontend communicates with Supabase Auth, authorized data interfaces, PostgreSQL RPCs, Supabase Realtime and an authenticated Supabase Edge Function. Tailwind CSS and Lucide React support the UI; Zod validates client and integration inputs; date-fns handles date calculations. Vitest covers logic and Playwright will cover browser flows.

Phase 002 migrations define `companies`, `profiles`, `rooms`, `bookings`, `booking_events` and `schedule_updates`. All application IDs are UUIDs except the singleton schedule row (`id = 1`); profile IDs reference `auth.users`. Booking timestamps and audit events use `timestamptz`. The approved hosted target is **roomsync**, reference `icyepztydyuoemyyivfh`, in Mumbai (`ap-south-1`). The earlier Ireland project is superseded and must not be used. Migration application and remote verification status are recorded in [database verification](database-verification.md).

PostgreSQL owns availability, capacity, opening hours, future-slot validation, authorization and concurrency rules. A GiST exclusion constraint on half-open timestamp ranges will reject overlapping confirmed bookings for one room; cancelled bookings will not block availability. Booking creation, cancellation, audit events and schedule revisions will be transactional.

Private booking details must be filtered by backend authorization. A non-sensitive schedule revision can be sent through Realtime, after which the client refreshes through an authorized interface. Gemini is restricted to interpreting natural language; it cannot create bookings or override validation. Gemini credentials stay in Edge Function secrets; privileged Supabase credentials never enter frontend variables.

The centre uses Asia/Kolkata time. Rooms store local wall-clock opening and closing times; bookings store absolute timestamps. Phase 004 RPC contracts are documented in [booking engine](booking-engine.md).

The schema migration uses explicit `ON DELETE RESTRICT` foreign keys to preserve history. Enums constrain user roles, booking status and audit actions. Checks enforce nonblank names/title, positive capacities and headcount, time ordering, cancellation consistency, member company association and singleton revision shape. Time-dependent booking rules belong in controlled RPCs in Phase 004, so historical rows remain valid.

The GiST exclusion constraint is `EXCLUDE USING gist (room_id extensions.gist_uuid_ops WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status = 'confirmed')`. The `btree_gist` UUID operator class is installed in `extensions`. This rejects overlapping confirmed slots in one room while permitting adjacent slots, other rooms and cancelled bookings.

Indexes support profile lookup by company; bookings by user, company and start time; daily schedule time scans; cancellation actor foreign keys; and audit lookup by booking/time or actor. Primary keys, unique constraints and the exclusion index already cover their own access paths.

All six tables have RLS. `PUBLIC` and `anon` get no table grants. `authenticated` receives SELECT on profiles, rooms and schedule_updates only, with policies limiting profiles to self and the latter two to callers with an application profile. There are no direct client writes or direct reads of companies, bookings or booking_events. `authenticated` is a PostgreSQL API role shared by signed-in users; `member` and `admin` are application roles in profiles and confer no privileges by themselves. Future RPCs must enforce those roles and return privacy-filtered data. No privileged helper functions exist in this phase.

Only schedule_updates is added to the `supabase_realtime` publication; remote verification confirmed no other application table is published. Booking RPCs increment its revision in the same transaction as booking and audit changes, then clients fetch an authorized, sanitized schedule.

Reference data uses deterministic UUIDs. Companies are Spodata Solutions, GoFloaters and IBM; rooms are Kaveri (4), Narmada (6), Godavari (8), Yamuna (10) and Ganga (12), active daily from 08:00 to 20:00. The names were explicitly approved by the project owner. No authentication users or bookings are seeded.

Phase 003 adds a narrow `get_my_profile()` SECURITY DEFINER RPC and service-role-only profile provisioning grants. Browser access remains limited to the existing table grants; the RPC validates `auth.uid()` and returns only the caller's profile with company name. A lazy singleton browser client uses the publishable key. Authentication state handling discards stale profile responses after logout or account changes. See [authentication setup](authentication.md) for the fictional accounts and secret separation.

Phase 004 implements the booking logic through authenticated, hardened SECURITY DEFINER RPCs. PostgreSQL validates centre-local time, room capacity and hours, authorization and privacy. The existing exclusion constraint and row locks handle concurrent creation and cancellation. Booking changes, audit events and singleton revision increments share one transaction. Read RPCs expose filtered schedules and personal bookings; raw bookings and audit tables remain inaccessible to clients. See [booking engine](booking-engine.md) for contracts and verification.
