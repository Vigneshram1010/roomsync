# RoomSync

Meeting room booking assistant for a fictional coworking centre. This repository currently contains **Phase 001 project foundation only**. Authentication, booking, Gemini integration, database schema, live schedule and deployment are not implemented.

## Local setup

Requirements: Node.js and npm. Run `npm install`, then `npm run dev`. On Windows PowerShell systems where script execution blocks `npm.ps1`, use `npm.cmd` in place of `npm`.

Create `.env.local` from `.env.example` when frontend Supabase configuration is needed in a later phase. Do not put Gemini keys, Supabase secret keys or service role keys in any `VITE_` variable; Vite exposes those to browser code. Keep privileged credentials in server-side secrets only.

## Checks

Run `npm run typecheck`, `npm run build`, `npm run lint`, and `npm test`. `npm run test:watch` runs Vitest in watch mode.

See [requirements](docs/requirements.md), [architecture](docs/architecture.md), [implementation plan](docs/implementation-plan.md), and [design note](docs/design-note.md). The final full test output, hosted URL and public repository will be added in later phases.
