# RoomSync

RoomSync includes Supabase Auth, deterministic booking rules, Gemini interpretation, editable confirmation, alternatives, a daily schedule, personal bookings, cancellation, Realtime refresh, a room-door display and Centre Admin audit history.

The room-door display is for **managed, trusted devices only**. Its authenticated session also grants the signed-in user's normal workspace access after display exit or browser reload. Control physical and browser access to the device, and sign out when supervision ends. It is not a public kiosk account or a stand-alone access boundary.

Meeting room booking assistant for a fictional coworking centre. Phases 001–009 are architect-approved; Phase 010 final stabilization is pending review.

The company names Spodata Solutions, GoFloaters and IBM are used illustratively for this technical demonstration. They do not imply affiliation, endorsement or customer relationships. Demo users and bookings will be fictional; no employee information, logos or proprietary data are included.

## Local setup

Requirements: Node.js and npm. Run `npm install`, then `npm run dev`. On Windows PowerShell systems where script execution blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

Create `.env.local` from `.env.example` with the approved project URL and publishable key. The browser receives these values. Do not put Gemini keys, Supabase secret keys or service role keys in any `VITE_` variable; Vite exposes those to browser code. Keep privileged credentials in provisioning-only or server-side secrets.

## Checks

Run `npm run typecheck`, `npm run build`, `npm run lint`, and `npm test`. `npm run test:watch` runs Vitest in watch mode.

`npm run test:integration` runs hosted Auth and RLS tests separately. `npm run test:booking:integration` deliberately creates hosted booking fixtures and requires inspected cleanup afterward; see [booking engine](docs/booking-engine.md). Both use gitignored `.env.integration.local` containing the publishable key and two demo password variables; neither uses a privileged key. The default `npm test` runs offline tests only.

`npm run test:assistant:integration` runs four hosted assistant smoke checks, including three real Gemini prompts; see [assistant](docs/assistant.md). This test does not create bookings.

See [requirements](docs/requirements.md), [architecture](docs/architecture.md), [implementation plan](docs/implementation-plan.md), and [design note](docs/design-note.md). The final full test output, hosted URL and public repository will be added in later phases.

The frontend provides email/password sign-in, an explicit review-and-confirm booking assistant, a room-by-room daily schedule and a personal bookings page with confirmed cancellation. The assistant supports manual entry when AI is unavailable. Schedule changes refresh through the published revision signal and authorized RPC; manual refresh remains available. See [authentication](docs/authentication.md), [assistant](docs/assistant.md) and [implementation plan](docs/implementation-plan.md).

## Database foundation

The approved hosted Supabase project is `roomsync` (`icyepztydyuoemyyivfh`, Mumbai). The earlier Ireland project is superseded. Never target it. The project-local CLI is installed as a development dependency; use `npx.cmd supabase` in PowerShell. Reproducible configuration is in `supabase/config.jsonc`, versioned migrations are in `supabase/migrations/`, and SQL checks are in `supabase/tests/`.

The two Phase 002 migrations were applied to the approved project after project, schema, migration-history and dry-run checks. On a fresh project, inspect the target and run `npx.cmd supabase db query --remote --read-only --file supabase/tests/00_preflight.sql`, then `npx.cmd supabase db push --dry-run --remote` before applying. Stop on unexpected state. Reusable scripts `01_structure_reference.sql` and `02_privileges_realtime.sql` use transactions, roll back probes and return explicit success rows. `05_initial_deployment_state.sql` checks the one-time empty seed state. `03_booking_constraints_after_phase003.sql` passed after the fictional profiles were created. `04_postdeploy_snapshot.sql` provides read-only evidence. Do not run a database reset. See [database verification](docs/database-verification.md) for the exact procedure and results.

## Demo identity provisioning

The seven fictional accounts and their approved company assignments are documented in [authentication setup](docs/authentication.md). A project-local script, `npm.cmd run provision:demo`, creates confirmed Auth users and their matching profiles through an administrative API. It requires a gitignored `.env.provision.local` with `SUPABASE_SECRET_KEY`, `ROOMSYNC_MEMBER_PASSWORD`, and `ROOMSYNC_ADMIN_PASSWORD`. Passwords must be distinct and at least 16 characters. The script checks for existing users before creation, does not reset passwords, and stops on inconsistent or partial state. After successful provisioning, the local provisioning file can be removed when no longer needed; keep demo passwords available privately for integration testing and the interview. Never commit either local environment file.
