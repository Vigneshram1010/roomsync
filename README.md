# RoomSync

RoomSync is a meeting-room booking assistant for a fictional coworking centre. It combines natural-language interpretation with explicit, editable booking confirmation; PostgreSQL remains the authority for availability, permissions and concurrent reservations.

**Live application:** https://roomsync-drab-ten.vercel.app/

**Public repository:** https://github.com/Vigneshram1010/roomsync

The companies Spodata Solutions, GoFloaters and IBM, and all demo users, are illustrative. They imply no affiliation or endorsement; no real employee data or company logos are used.

## What it does

- Members sign in, describe a meeting or enter details manually, edit the proposal, recheck availability and explicitly confirm a booking.
- When a preferred room or time is unavailable, RoomSync offers capacity-suitable rooms and nearby aligned times. Choosing one rechecks availability; it never books automatically.
- The daily schedule shows available and occupied periods with company-aware privacy. My Bookings shows only the signed-in user's reservations and requires a second confirmation to cancel.
- Realtime revision signals refresh authorized views. A managed-device room-door display shows occupancy and times without meeting titles or personal details.
- The Centre Admin can see backend-authorized booking and cancellation history. Admin history does not grant direct audit-table access.

## Stack and design

React, strict TypeScript, Vite, Tailwind CSS and Vitest form the frontend. Supabase supplies email/password Auth, PostgreSQL, Realtime and an Edge Function. The Edge Function authenticates the caller, verifies an application profile and asks Gemini only to interpret a request. Booking creation, cancellation, audit inserts and schedule-revision updates are transactional PostgreSQL RPC operations. A GiST exclusion constraint prevents overlapping confirmed bookings even when requests race. Browser clients cannot read or write raw booking or audit tables. See [architecture](docs/architecture.md) and the one-page design note ([Markdown](docs/design-note.md), [PDF](docs/design-note.pdf)).

## Run locally

Prerequisites: Node.js and npm, plus access to the approved Supabase project or an owner-controlled equivalent. Install dependencies with `npm install` and copy `.env.example` to `.env.local`. On Windows PowerShell systems where execution policy blocks `npm.ps1`, use `npm.cmd` instead of `npm`.

Set only these browser variables in `.env.local`:

```dotenv
VITE_SUPABASE_URL=https://icyepztydyuoemyyivfh.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_project_key
```

The URL and publishable key identify the approved Mumbai project; the example key above is a placeholder. Run `npm run dev` for local development, `npm run build` for a production build, or `npm run preview` to serve that build locally. The Vite configuration needs no local absolute path.

Never put a Gemini key, Supabase secret/service-role key, database password or demo password in a `VITE_` variable. Vite embeds those variables in browser assets.

## Supabase setup

The approved hosted project is `roomsync` (`icyepztydyuoemyyivfh`, Mumbai). The earlier Ireland project is superseded. Versioned migrations are in [`supabase/migrations`](supabase/migrations), the Gemini function is in [`supabase/functions/parse-booking`](supabase/functions/parse-booking), and SQL checks are in [`supabase/tests`](supabase/tests). The project-local Supabase CLI is a development dependency; use `npx supabase` (or `npx.cmd supabase` on Windows).

For an owner-authorized fresh setup, inspect the target project and its migration history, link the intended project with `npx supabase link PROJECT_REF`, run `npx supabase db push --remote --dry-run`, then apply the reviewed migrations with `npx supabase db push --remote --yes`. Do **not** reset the approved Mumbai database or rerun migrations against an unexpected target. See [database verification](docs/database-verification.md) and [booking engine](docs/booking-engine.md) for the checks and fixture-cleanup procedure.

In Supabase Auth, keep email/password sign-in enabled and public self-registration disabled. Set `GEMINI_API_KEY` only in the hosted Edge Function secrets, then deploy `parse-booking` from the reviewed source using `npx supabase functions deploy parse-booking --remote --use-api --no-verify-jwt --yes`. The function explicitly validates bearer JWTs and application profiles; `--no-verify-jwt` accommodates the publishable key used by this project, not unauthenticated POST access. Production configuration changes require owner approval. See [assistant setup](docs/assistant.md) and [authentication setup](docs/authentication.md).

Seven fictional demo identities are documented in [authentication setup](docs/authentication.md). The suggested interviewer accounts are member `arjun.spodata@example.com` and Centre Admin `admin.roomsync@example.com`. **Passwords are delivered separately and privately** by the owner. Provisioning, if explicitly authorized for a fresh project, uses `npm run provision:demo` with gitignored `.env.provision.local` containing `SUPABASE_SECRET_KEY`, `ROOMSYNC_MEMBER_PASSWORD` and a distinct `ROOMSYNC_ADMIN_PASSWORD`; it must never be committed or imported into a frontend deployment.

## Verification

Run `npm test` (offline Vitest suite), `npm run typecheck`, `npm run lint` and `npm run build`. The [full sanitized test output](docs/test-results.md) contains the final 58/58 offline result and complete typecheck, lint and build console output.

Hosted suites are separate from the offline checks. A gitignored `.env.integration.local` needs `VITE_SUPABASE_PUBLISHABLE_KEY`, `ROOMSYNC_MEMBER_PASSWORD` and `ROOMSYNC_ADMIN_PASSWORD`, with no secret/service-role key. `npm run test:integration` checks hosted Auth/RLS. `npm run test:assistant:integration` invokes the live Gemini function. `npm run test:booking:integration` **creates hosted fixtures**; run it only with an approved target and the exact-ID inspection and guarded cleanup procedure in [booking engine](docs/booking-engine.md). Do not reset schedule revisions. Earlier browser and hosted lifecycle evidence is summarized in the test output and private phase handoff.

On 20 December 2026, the owner manually accepted the deployed sign-in, Gemini proposal, explicit booking and cancellation flow, cross-company schedule masking, Centre Admin history and an occupied room display that returned to Available when the booking ended. The earlier read-only Chrome check also covered member/admin navigation, session restoration, sign-out and a 400 px mobile view. The [production acceptance record](docs/test-results.md#production-acceptance--20-december-2026) separates those observations from the 58/58 offline tests. The room display once returned a transient service error on first load and worked after exit and re-entry; first-load reliability remains unproven.

## Vercel deployment and limits

The live frontend was imported from the public GitHub repository into the owner's Vercel account. For a repeat deployment, use the Vite preset, project root `.`, build command `npm run build` and output directory `dist`. Configure only `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the frontend production build. The Gemini key stays in Supabase Edge Function secrets. The standard Vercel URL is used; no paid plan or custom domain is required.

The room-door display is **only for managed, trusted devices**. It runs under a normal signed-in account; exit or browser reload can return to that account's workspace. Staff must control device/browser access and sign out when supervision ends. It is not an unrestricted public kiosk. Realtime delivery is best effort, with reconnection, foreground and manual refresh recovery. My Bookings and admin history return up to 100 and 200 rows respectively. The build has a nonblocking bundle-size advisory; physical-tablet and complete screen-reader acceptance remain future checks before real customer use.
