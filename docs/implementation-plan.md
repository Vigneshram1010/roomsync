# Numbered implementation roadmap

Only Prompt 001 is authorized in this repository so far. Later numbers below are planning labels, not implementation approval; the project owner and architect will provide detailed prompts and acceptance criteria.

1. **001 — Foundation:** Git, Vite/React/TypeScript, Tailwind, approved dependencies, ESLint, Vitest, smoke test, documentation and placeholders.
2. **002 — Database and security:** explicit migrations, sample data approach, RLS, RPCs, exclusion constraint, audit events and schedule revision. Await detailed specification.
3. **003 — Authentication and authorized data:** Supabase Auth integration, roles and authorized interfaces. Await detailed specification.
4. **004 — Booking flow and Gemini:** authenticated Edge Function for parsing, review/correction, booking and cancellation UX. Await detailed specification.
5. **005 — Live schedule:** responsive day view, date navigation, privacy filtering and Realtime refresh. Await detailed specification.
6. **006 — Verification and delivery:** important unit/integration/browser tests, accessibility pass, documentation, design note, deployment and submission. Await detailed specification and owner authorization for external changes.

Optional features follow mandatory work in the priority listed in [requirements](requirements.md).
