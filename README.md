# RoomSync

Meeting room booking assistant for a fictional coworking centre. Phase 002 adds database migration and verification files. Authentication, booking RPCs, Gemini integration, the live schedule and deployment are not implemented.

The company names Spodata Solutions, GoFloaters and IBM are used illustratively for this technical demonstration. They do not imply affiliation, endorsement or customer relationships. Demo users and bookings will be fictional; no employee information, logos or proprietary data are included.

## Local setup

Requirements: Node.js and npm. Run `npm install`, then `npm run dev`. On Windows PowerShell systems where script execution blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

Create `.env.local` from `.env.example` when frontend Supabase configuration is needed in a later phase. Do not put Gemini keys, Supabase secret keys or service role keys in any `VITE_` variable; Vite exposes those to browser code. Keep privileged credentials in server-side secrets only.

## Checks

Run `npm run typecheck`, `npm run build`, `npm run lint`, and `npm test`. `npm run test:watch` runs Vitest in watch mode.

See [requirements](docs/requirements.md), [architecture](docs/architecture.md), [implementation plan](docs/implementation-plan.md), and [design note](docs/design-note.md). The final full test output, hosted URL and public repository will be added in later phases.

## Database foundation

The approved hosted Supabase project is `roomsync` (`icyepztydyuoemyyivfh`, Mumbai). The earlier Ireland project is superseded. Never target it. The project-local CLI is installed as a development dependency; use `npx.cmd supabase` in PowerShell. Reproducible configuration is in `supabase/config.jsonc`, versioned migrations are in `supabase/migrations/`, and SQL checks are in `supabase/tests/`.

The two Phase 002 migrations were applied to the approved project after project, schema, migration-history and dry-run checks. On a fresh project, inspect the target and run `npx.cmd supabase db query --remote --read-only --file supabase/tests/00_preflight.sql`, then `npx.cmd supabase db push --dry-run --remote` before applying. Stop on unexpected state. Reusable scripts `01_structure_reference.sql` and `02_privileges_realtime.sql` use transactions, roll back probes and return explicit success rows. `05_initial_deployment_state.sql` checks the one-time empty seed state. `03_booking_constraints_after_phase003.sql` needs a legitimate fictional profile and remains deferred. `04_postdeploy_snapshot.sql` provides read-only evidence. Do not run a database reset. See [database verification](docs/database-verification.md) for the exact procedure and results.
