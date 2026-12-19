# Numbered implementation roadmap

Phases 001, 002, 002A, 003, 003A, 004 and 005 are architect-approved. Later numbers are planning labels, not implementation approval.

1. **001 — Foundation:** Git, Vite/React/TypeScript, Tailwind, approved dependencies, ESLint, Vitest, smoke test, documentation and placeholders.
2. **002 — Database and security:** explicit migrations, reference data, RLS, grants, exclusion constraint, audit table and schedule revision. Full booking and schedule RPCs are deferred.
3. **003 — Authentication and authorized data:** seven fictional Auth users/profiles, own-profile RPC, frontend Auth service, real-session security verification and booking constraint probes. Prompt 003A lifecycle corrections are architect-approved.
4. **004 — Booking backend:** deterministic booking and cancellation RPCs, privacy-filtered reads, availability lookup, audit, revision and concurrency verification. Architect-approved under Prompt 004A. Gemini and final booking UI are not part of this phase.
5. **005 — Gemini assistant foundation:** authenticated intent parsing, deterministic proposal preparation, hosted smoke tests and documentation. Architect-approved under Prompt 005A.
6. **006 onward — UI and delivery:** final assistant, live schedule and login UI, browser and accessibility verification, deployment and submission. Await detailed prompts and owner authorization for external changes.

Phase 003 verified sequential booking constraints, overlapping rejection, back-to-back acceptance, cancelled-slot reuse, profile-specific RLS, actual signed-in access and cross-user profile isolation. A rollback-only simulated JWT test also verified missing-profile denial; a real hosted Auth identity without a profile remains untested. Phase 004 passed concurrency, booking rule, RPC authorization, audit and revision tests. Phase 005 tests focus on interpretation and proposal preparation without booking mutations.

Future frontend work must provide explicit editable booking confirmation, revalidate availability after edits, prevent stale asynchronous responses from replacing newer inputs, offer manual entry when AI fails, and work responsively with keyboard access. Implement mandatory assignment requirements only. Omit alternative-slot suggestions, a room-door tablet display and a separate admin audit history UI; retain the backend audit history.
