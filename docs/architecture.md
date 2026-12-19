# Approved architecture

The React/TypeScript/Vite frontend communicates with Supabase Auth, authorized data interfaces, PostgreSQL RPCs, Supabase Realtime and an authenticated Supabase Edge Function. Tailwind CSS and Lucide React support the UI; Zod validates client and integration inputs; date-fns handles date calculations. Vitest covers logic and Playwright will cover browser flows.

Planned PostgreSQL tables are `companies`, `profiles`, `rooms`, `bookings`, `booking_events` and `schedule_updates`. Their schema and API contracts are **not yet specified or implemented**.

PostgreSQL owns availability, capacity, opening hours, future-slot validation, authorization and concurrency rules. A GiST exclusion constraint on half-open timestamp ranges will reject overlapping confirmed bookings for one room; cancelled bookings will not block availability. Booking creation, cancellation, audit events and schedule revisions will be transactional.

Private booking details must be filtered by backend authorization. A non-sensitive schedule revision can be sent through Realtime, after which the client refreshes through an authorized interface. Gemini is restricted to interpreting natural language; it cannot create bookings or override validation. Gemini credentials stay in Edge Function secrets; privileged Supabase credentials never enter frontend variables.

The centre uses Asia/Kolkata time. Exact timestamp and API representation decisions are deferred to the database/API phase.
