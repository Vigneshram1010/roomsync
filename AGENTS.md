# RoomSync engineering instructions

- Follow the numbered implementation prompt supplied by the project owner. Stop at its stated boundary; do not implement later phases early.
- Keep React and TypeScript strict, architecture simple, and dependencies within the approved stack unless the owner approves a change.
- PostgreSQL is the authority for booking rules, permissions, and concurrency. Gemini interprets requests only. Never bypass Auth, RLS or database authorization.
- Keep privileged Supabase and Gemini keys server side. Never commit secrets or place them in `VITE_` variables.
- Use explicit migrations. Do not make destructive Git or database changes, enable billing, deploy, or publish without owner authorization.
- Run relevant checks and report actual results. Do not weaken security or requirements to pass tests.
- Maintain public documentation in `docs/` and private, gitignored phase handoff notes in `context/`. Update context files at each phase end.
- Ask the owner about missing credentials, significant architectural choices, or ambiguous requirements. Do not request secret values in chat.
