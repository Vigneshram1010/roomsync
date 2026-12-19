# Numbered implementation roadmap

Phase 009 implementation is ready for architect review: alternative room/time suggestions, authenticated room-door display and Centre Admin event history. Migration `20261220000900_admin_history.sql` adds only the role-gated read-only RPC. No dependency or existing policy changed.

Phases 001, 002, 002A, 003, 003A, 004, 005, 006, 007 and 008 are architect-approved. Later numbers are planning labels, not implementation approval.

1. **001 — Foundation:** Git, Vite/React/TypeScript, Tailwind, approved dependencies, ESLint, Vitest, smoke test, documentation and placeholders.
2. **002 — Database and security:** explicit migrations, reference data, RLS, grants, exclusion constraint, audit table and schedule revision. Full booking and schedule RPCs are deferred.
3. **003 — Authentication and authorized data:** seven fictional Auth users/profiles, own-profile RPC, frontend Auth service, real-session security verification and booking constraint probes. Prompt 003A lifecycle corrections are architect-approved.
4. **004 — Booking backend:** deterministic booking and cancellation RPCs, privacy-filtered reads, availability lookup, audit, revision and concurrency verification. Architect-approved under Prompt 004A. Gemini and final booking UI are not part of this phase.
5. **005 — Gemini assistant foundation:** authenticated intent parsing, deterministic proposal preparation, hosted smoke tests and documentation. Architect-approved under Prompt 005A.
6. **006 — Frontend and Auth UI:** light-theme design foundation, email/password sign-in, protected responsive shell and dashboard regions. Architect-approved.
7. **007 — Assistant and daily schedule:** editable booking confirmation, availability revalidation after edits, stale-response protection, manual entry and a privacy-safe room schedule. Architect-approved after hosted confirmation, audit and exact-fixture cleanup verification.
8. **008 — Realtime and booking management:** live schedule updates, personal bookings and cancellation controls. Architect-approved after targeted Realtime review.
9. **009 — Optional assignment features:** alternative room/time suggestions, room-door tablet display and admin booking/cancellation history. Reinstated by the owner under Prompt 006; do not implement in Phase 007. The transactional backend audit history remains mandatory.
10. **Delivery:** browser and accessibility verification, documentation, deployment and submission. Await detailed prompts and owner authorization for external changes.

Phase 003 verified sequential booking constraints, overlapping rejection, back-to-back acceptance, cancelled-slot reuse, profile-specific RLS, actual signed-in access and cross-user profile isolation. A rollback-only simulated JWT test also verified missing-profile denial; a real hosted Auth identity without a profile remains untested. Phase 004 passed concurrency, booking rule, RPC authorization, audit and revision tests. Phase 005 tests focus on interpretation and proposal preparation without booking mutations.

Phase 007 implements explicit editable booking confirmation, availability revalidation after edits, stale-response protection, manual entry, responsive layout and keyboard access. The owner reinstated three optional features for Phase 009; they remain outside the current phase.
