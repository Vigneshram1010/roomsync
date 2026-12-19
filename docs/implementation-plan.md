# Numbered implementation roadmap

Phases 001, 002, 002A, 003, 003A, 004, 005 and 006 are architect-approved. Later numbers are planning labels, not implementation approval.

1. **001 — Foundation:** Git, Vite/React/TypeScript, Tailwind, approved dependencies, ESLint, Vitest, smoke test, documentation and placeholders.
2. **002 — Database and security:** explicit migrations, reference data, RLS, grants, exclusion constraint, audit table and schedule revision. Full booking and schedule RPCs are deferred.
3. **003 — Authentication and authorized data:** seven fictional Auth users/profiles, own-profile RPC, frontend Auth service, real-session security verification and booking constraint probes. Prompt 003A lifecycle corrections are architect-approved.
4. **004 — Booking backend:** deterministic booking and cancellation RPCs, privacy-filtered reads, availability lookup, audit, revision and concurrency verification. Architect-approved under Prompt 004A. Gemini and final booking UI are not part of this phase.
5. **005 — Gemini assistant foundation:** authenticated intent parsing, deterministic proposal preparation, hosted smoke tests and documentation. Architect-approved under Prompt 005A.
6. **006 — Frontend and Auth UI:** light-theme design foundation, email/password sign-in, protected responsive shell and dashboard regions. Architect-approved.
7. **007–008 — Core UI:** editable booking confirmation, availability revalidation after edits, stale-response protection, manual entry, daily schedule and personal bookings. Await detailed prompts.
8. **009 — Optional assignment features:** alternative room/time suggestions, room-door tablet display and admin booking/cancellation history. Reinstated by the owner under Prompt 006; do not implement in Phase 006. The transactional backend audit history remains mandatory.
9. **Delivery:** browser and accessibility verification, documentation, deployment and submission. Await detailed prompts and owner authorization for external changes.

Phase 003 verified sequential booking constraints, overlapping rejection, back-to-back acceptance, cancelled-slot reuse, profile-specific RLS, actual signed-in access and cross-user profile isolation. A rollback-only simulated JWT test also verified missing-profile denial; a real hosted Auth identity without a profile remains untested. Phase 004 passed concurrency, booking rule, RPC authorization, audit and revision tests. Phase 005 tests focus on interpretation and proposal preparation without booking mutations.

Future frontend work must provide explicit editable booking confirmation, revalidate availability after edits, prevent stale asynchronous responses from replacing newer inputs, offer manual entry when AI fails, and work responsively with keyboard access. The owner reinstated the three optional features for Phase 009; they are outside Phase 006.
