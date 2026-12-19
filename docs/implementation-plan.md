# Numbered implementation roadmap

Phases 001, 002, 002A, 003, 003A and 004 are architect-approved. Later numbers are planning labels, not implementation approval; the project owner and architect will provide detailed prompts and acceptance criteria.

1. **001 — Foundation:** Git, Vite/React/TypeScript, Tailwind, approved dependencies, ESLint, Vitest, smoke test, documentation and placeholders.
2. **002 — Database and security:** explicit migrations, reference data, RLS, grants, exclusion constraint, audit table and schedule revision. Full booking and schedule RPCs are deferred.
3. **003 — Authentication and authorized data:** seven fictional Auth users/profiles, own-profile RPC, frontend Auth service, real-session security verification and booking constraint probes. Prompt 003A lifecycle corrections are architect-approved.
4. **004 — Booking backend:** deterministic booking and cancellation RPCs, privacy-filtered reads, availability lookup, audit, revision and concurrency verification. Architect-approved under Prompt 004A. Gemini and final booking UI are not part of this phase.
5. **005 — Live schedule:** responsive day view, date navigation, privacy filtering and Realtime refresh. Await detailed specification.
6. **006 — Verification and delivery:** important unit/integration/browser tests, accessibility pass, documentation, design note, deployment and submission. Await detailed specification and owner authorization for external changes.

Phase 003 verified sequential booking constraints, overlapping rejection, back-to-back acceptance, cancelled-slot reuse, profile-specific RLS, actual signed-in access and cross-user profile isolation. A rollback-only simulated JWT test also verified missing-profile denial; a real hosted Auth identity without a profile remains untested. **Phase 004** must test genuine concurrent booking requests, capacity, opening hours, past-time rejection, 15-minute alignment, controlled RPC authorization, transactional audit history and transactional schedule revisions. These Phase 004 tests are not yet passed.

Optional features follow mandatory work in the priority listed in [requirements](requirements.md).
