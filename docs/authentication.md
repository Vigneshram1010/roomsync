# Authentication and demo accounts

Phase 003 uses Supabase email/password Auth. Public self-registration must be disabled in the approved `roomsync` project. The trusted `public.profiles` table determines the application role and company; user-editable Auth metadata does not. `profiles.id` equals `auth.users.id`. The browser has no direct write grant on profiles, so users cannot promote themselves or change company assignment.

The browser client in `src/lib/supabase.ts` is created lazily from `.env.local` and reused. It accepts a valid HTTPS Supabase hosted project URL and a `sb_publishable_` key, so another legitimate deployment can configure its own project without editing source. It rejects `sb_secret_` keys. Missing or invalid configuration yields a clear configuration state rather than an import-time crash. This frontend portability does not change the privileged provisioning and hosted verification target: both remain pinned to approved Mumbai `icyepztydyuoemyyivfh`. The generated `src/lib/database.types.ts` matches the linked project; regenerate after schema changes with `npx.cmd supabase gen types typescript --remote --schema public` and save stdout to that file.

The `get_my_profile()` RPC is a narrow `SECURITY DEFINER` function. It derives identity from `auth.uid()`, rejects anonymous or missing-profile callers, and returns only the caller's profile and associated company name. It has a hardened empty search path, qualified table references, no user-ID argument, and EXECUTE only for `authenticated`. The existing company table remains unreadable directly to clients.

`AuthService` receives `INITIAL_SESSION` from the Auth subscription for restoration. `SIGNED_IN` loads the trusted profile once per user; `signIn()` awaits that same transition and returns the resulting application state. Duplicate `SIGNED_IN`, `TOKEN_REFRESHED` and `USER_UPDATED` events for an already authenticated user preserve the profile and avoid global loading; a changed email is updated. A different user starts a fresh profile load. `SIGNED_OUT` clears the application identity immediately. Profile RPC calls start from a timer task after the callback returns, following [Supabase's callback guidance](https://supabase.com/kb/troubleshooting/why-is-my-supabase-api-call-not-returning-PGzXw0). Generation and subscription checks discard stale requests after account changes, sign-out or cleanup. A missing application profile never becomes an authenticated application state. Frontend role information is for presentation only; backend grants, RLS and RPC checks are authoritative.

## Fictional demo identities

| Company | Name | Email | Role |
|---|---|---|---|
| Spodata Solutions | Arjun Raman | arjun.spodata@example.com | member |
| Spodata Solutions | Priya Menon | priya.spodata@example.com | member |
| GoFloaters | Karthik Iyer | karthik.gofloaters@example.com | member |
| GoFloaters | Ananya Rao | ananya.gofloaters@example.com | member |
| IBM | Rahul Sharma | rahul.ibm@example.com | member |
| IBM | Meera Krishnan | meera.ibm@example.com | member |
| Centre | Vikram Narayanan | admin.roomsync@example.com | admin, no company |

These names and email addresses are fictional. Company names are illustrative and imply no affiliation or endorsement. No real employee details or company logos are used.

## Owner setup

1. In the approved [Supabase dashboard](https://supabase.com/dashboard/project/icyepztydyuoemyyivfh), open **Settings → API Keys**. Copy the publishable key into gitignored `.env.local` as `VITE_SUPABASE_PUBLISHABLE_KEY=...`, alongside `VITE_SUPABASE_URL=https://icyepztydyuoemyyivfh.supabase.co`.
2. In **Authentication → Providers → Email**, turn off **Allow new users to sign up** if enabled. Keep normal email/password sign-in available. Verify the setting stays off after saving. Administrative creation of confirmed fictional accounts is distinct from public sign-up.
3. For provisioning only, copy the secret key from **Settings → API Keys** into gitignored `.env.provision.local` as `SUPABASE_SECRET_KEY=...`. Add `ROOMSYNC_MEMBER_PASSWORD=...` and a different `ROOMSYNC_ADMIN_PASSWORD=...`; both must have at least 16 characters. Use dedicated demo passwords, never a personal or database password. Do not paste any value into chat or shell arguments.
4. Run `npm.cmd run provision:demo`. The script uses supported Auth admin creation with `email_confirm: true`, avoiding verification email delivery to fictional addresses. It checks existing identities and profiles, refuses to change passwords or assignments, and stops on unexpected users. If Auth creation succeeds but profile insertion fails, it prints the affected email and ID, leaves the user intact, and requires human review before retry or correction. Do not delete users automatically.
5. For ordinary-user hosted tests, make a separate gitignored `.env.integration.local` containing `VITE_SUPABASE_PUBLISHABLE_KEY`, `ROOMSYNC_MEMBER_PASSWORD`, and `ROOMSYNC_ADMIN_PASSWORD`; run `npm.cmd run test:integration`. This process needs no secret key. When provisioning is no longer required, the owner can remove the local `.env.provision.local` file from this machine and remove any securely stored duplicate of its secret key. Keep the demo passwords in a secure channel for the interview and integration tests; rotating or revoking the provisioner's key is an owner decision in the Supabase dashboard.

The six members deliberately share one demo-only password for easy interview handoff; the Centre Admin uses a separate password. This is a scope trade-off for fictional accounts and is not a recommended production credential policy. Credentials are communicated privately to the interviewer, never committed.

## Verification status

The seven fictional Auth users and profiles were created and verified through the administrative script. A repeat run verified existing accounts without resetting passwords. SQL identity assertions and the hosted publishable-key suite passed (10 tests, including the real `AuthService` flow). A rollback-only SQL probe simulated a valid-shaped JWT subject with no profile: RPC rejected it and protected table queries returned no rows. It is not a real hosted Auth account test, which remains deferred. The read-only Auth settings endpoint confirmed `disable_signup: true` and email sign-in enabled. Offline tests do not require hosted credentials or network access.

Phase 006 adds the email/password login screen and protected application shell. Initial Auth restoration displays a loading state before rendering a login form, avoiding a login flash for an existing session. The form uses the existing `AuthService`, waits for the caller's application profile, announces validation and Auth errors, and allows retry after missing-profile or network failures. Configuration errors give administrator guidance. No public registration or password recovery route is exposed. Sign-out removes the protected shell and its page state immediately. A real browser smoke test exercised member and admin sessions, invalid credentials, session restoration, sign-out, mobile navigation and layouts at 375, 768 and 1440 pixels; no demo password appears in source or screenshots.
