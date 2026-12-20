# RoomSync test results

The blocks below contain the complete sanitized console output captured during Phase 011 for the submitted source. PowerShell's native-command wrapper around harmless npm notices was removed; the Vitest test lines and build output are preserved. Exit code was 0 for each command. No private credentials are included.

## Offline suite

Command: `npm.cmd test -- --reporter=verbose`

```text
npm notice run vitest run --reporter=verbose

 RUN  v5.1.2 <project-root>

 ✓ tests/unit/schedule-realtime.test.ts > schedule revision subscription > subscribes only to the revision row, refreshes on changes and reconnects 15ms
 ✓ tests/unit/schedule-realtime.test.ts > schedule revision subscription > rechecks shortly after joining if a create event is missed, and clears the timer on sign-out 11ms
 ✓ tests/unit/assistant-edge.test.ts > parse-booking request boundary > handles a complete request with trusted IST time and no mutation capability 489ms
 ✓ tests/unit/assistant-edge.test.ts > parse-booking request boundary > preserves missing fields and unsupported or injected requests 10ms
 ✓ tests/unit/assistant-edge.test.ts > parse-booking request boundary > denies anonymous, invalid-token and missing-profile callers before Gemini 5ms
 ✓ tests/unit/assistant-edge.test.ts > parse-booking request boundary > handles CORS and rejects invalid shape without calling Gemini 3ms
 ✓ tests/unit/assistant-edge.test.ts > parse-booking request boundary > rejects malformed model responses and maps quota and timeout safely 12ms
 ✓ tests/unit/assistant-edge.test.ts > Gemini REST boundary > requests structured JSON from the stable Flash-Lite model 9ms
 ✓ tests/unit/assistant-edge.test.ts > Gemini REST boundary > classifies quota, safety, malformed response and provider timeout 20ms
 ✓ tests/unit/assistant-edge.test.ts > Gemini REST boundary > formats server-provided IST time independently of the machine timezone 3ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > restores the initial session through the Auth subscription 81ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > resolves sign-in after an early SIGNED_IN event and one profile load 10ms
 ✓ tests/unit/auth-foundation.test.ts > public configuration > accepts a hosted Supabase project URL and a publishable key 11ms
 ✓ tests/unit/auth-foundation.test.ts > public configuration > reports missing configuration without throwing 1ms
 ✓ tests/unit/auth-foundation.test.ts > profile mapping > maps a member company and an admin with no company 5ms
 ✓ tests/unit/auth-foundation.test.ts > profile mapping > rejects an incomplete member profile 4ms
 ✓ tests/unit/personal-bookings.test.tsx > personal bookings > retrieves only the existing owner-scoped RPC, with no direct table query 15ms
 ✓ tests/unit/personal-bookings.test.tsx > personal bookings > separates upcoming from completed and cancelled rows and renders IST details 123ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > deduplicates notifications and keeps authenticated state during token refresh 31ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > does not restore a profile after sign-out while the RPC is pending 57ms
 ✓ tests/unit/personal-bookings.test.tsx > personal bookings > requires an explicit confirmation before cancellation and shows loading, empty and error states 26ms
 ✓ tests/unit/personal-bookings.test.tsx > personal bookings > passes a single cancellation to the authorized RPC and handles backend errors 3ms
 ✓ tests/unit/personal-bookings.test.tsx > personal bookings > prevents duplicate cancellation while a request is pending 3ms
 ✓ tests/unit/daily-schedule.test.tsx > daily schedule model and rendering > uses IST today and calendar-safe previous/next dates 70ms
 ✓ tests/unit/daily-schedule.test.tsx > daily schedule model and rendering > sorts multiple bookings and calculates occupied and available periods 10ms
 ✓ tests/unit/daily-schedule.test.tsx > daily schedule model and rendering > never displays private titles, people, booker or company, while showing permitted details 116ms
 ✓ tests/unit/booking-flow.test.ts > editable booking and explicit confirmation > keeps partial details and validates manual corrections without creating a booking 18ms
 ✓ tests/unit/booking-flow.test.ts > editable booking and explicit confirmation > only calls create through explicit confirmation and passes the reviewed proposal 16ms
 ✓ tests/unit/booking-flow.test.ts > editable booking and explicit confirmation > blocks duplicate submissions while create is pending 4ms
 ✓ tests/unit/booking-flow.test.ts > editable booking and explicit confirmation > returns conflict and safe network errors without a success confirmation 4ms
 ✓ tests/unit/daily-schedule.test.tsx > daily schedule model and rendering > shows five active rooms, empty, loading and failure states 37ms
 ✓ tests/unit/daily-schedule.test.tsx > daily schedule model and rendering > loads only active rooms and authorized schedule RPC rows 5ms
 ✓ tests/unit/assistant-service.test.ts > deterministic proposal preparation > converts IST, supplies a neutral title and picks the smallest available room 21ms
 ✓ tests/unit/assistant-service.test.ts > deterministic proposal preparation > preserves partial details and supports manual revalidation without AI 4ms
 ✓ tests/unit/assistant-service.test.ts > deterministic proposal preparation > rejects unknown and unavailable preferred rooms without substitution 2ms
 ✓ tests/unit/assistant-service.test.ts > deterministic proposal preparation > keeps the editable intent when the availability service cannot be reached 2ms
 ✓ tests/unit/assistant-service.test.ts > deterministic proposal preparation > rejects invalid dates, midnight crossings, headcount, duration and alignment 3ms
 ✓ tests/unit/assistant-service.test.ts > deterministic proposal preparation > returns an unsupported response and safe provider errors 5ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > prevents an old account response from replacing a newer account 144ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > ignores a stale sign-out error after a newer sign-in 59ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > does not revive a sign-in superseded by SIGNED_OUT 3ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > invalidates deferred work and old callbacks on subscription cleanup 12ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > rejects a missing profile 9ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > classifies invalid credentials 2ms
 ✓ tests/unit/auth-service.test.ts > AuthService lifecycle > handles transient sign-in and profile network failures 10ms
 ✓ tests/unit/booking-errors.test.ts > booking error boundary > maps a concurrent exclusion conflict without disclosing another booking 6ms
 ✓ tests/unit/booking-errors.test.ts > booking error boundary > maps timestamp parsing failures to actionable input errors 1ms
 ✓ tests/unit/phase009.test.tsx > Phase 009 alternatives > suggests another suitable room at the original time and requires revalidation after selection 16ms
 ✓ tests/unit/phase009.test.tsx > Phase 009 alternatives > finds the closest aligned available time and rejects undersized rooms 3ms
 ✓ tests/unit/phase009.test.tsx > Phase 009 protected views > derives tablet status without rendering private booking fields 70ms
 ✓ tests/unit/phase009.test.tsx > Phase 009 protected views > loads admin history only through the gated RPC 6ms
 ✓ tests/unit/frontend-shell.test.tsx > protected shell and error states > renders verified member identity, navigation and sign-out only after authentication 101ms
 ✓ tests/foundation.test.tsx > RoomSync frontend foundation > renders a real sign-in form for unauthenticated users 25ms
 ✓ tests/foundation.test.tsx > RoomSync frontend foundation > shows restoration before the login form and reports recoverable errors 8ms
 ✓ tests/unit/frontend-shell.test.tsx > protected shell and error states > renders admin identity and role-only history navigation 18ms
 ✓ tests/unit/frontend-shell.test.tsx > protected shell and error states > announces configuration errors without protected content 5ms
 ✓ tests/unit/frontend-shell.test.tsx > protected shell and error states > announces network errors without protected content 5ms
 ✓ tests/unit/frontend-shell.test.tsx > protected shell and error states > announces missing_profile errors without protected content 4ms

 Test Files  12 passed (12)
      Tests  58 passed (58)
   Start at  10:50:18
   Duration  2.58s (import 73%, tests 17%, transform 7%, worker 3%)
```

## TypeScript

Command: `npm.cmd run typecheck`

```text
npm notice run tsc -b
```

## ESLint

Command: `npm.cmd run lint`

```text
npm notice run eslint .
```

## Production build

Command: `npm.cmd run build`

```text
npm notice run tsc -b && vite build
vite v8.4.4 building client environment for production...
transforming...
✓ 2390 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.47 kB │ gzip:   0.29 kB
dist/assets/index-DiC_1fle.css   29.58 kB │ gzip:   6.70 kB
dist/assets/index-CfcwqBRz.js   594.21 kB │ gzip: 167.46 kB

[plugin builtin:vite-reporter]
(!) Some chunks are larger than 500 kB after minification. Consider:
- Using dynamic import() to code-split the application
- Use build.rolldownOptions.output.codeSplitting to improve chunking:
https://rolldown.rs/reference/OutputOptions.codeSplitting
- Adjust chunk size limit for this warning via build.chunkSizeWarningLimit.
✓ built in 1.48s
```

## Earlier hosted and browser verification

Phase 010, before this read-only delivery preparation, passed 10/10 hosted Auth/RLS tests in two files. Its real Chrome check covered member sign-in, one Gemini request, editable proposal and revalidation, explicit create, My Bookings, daily schedule, room/time alternatives, capacity filtering, cancellation, admin history, tablet display, session restoration and sign-out. One exact fictional fixture and both audit events were inspected and removed. The final read-only database snapshot was 7 profiles, 5 active rooms, zero bookings/events, revision 24. The Phase 010 review bundle contains the detailed evidence and limits. Phase 011 did not repeat mutating hosted suites.

Known limits: the build reports a nonblocking JavaScript chunk-size advisory; Realtime delivery is best effort with refresh recovery; the room-door display is for managed/trusted devices only; a complete screen-reader and physical-tablet audit has not been performed.

## Production acceptance — 20 December 2026

This manual production acceptance is separate from the unchanged 58-test automated output above. The owner performed the booking and occupied-display checks below on the deployed application at https://roomsync-drab-ten.vercel.app/. The additional Chrome checks were read-only and did not create, cancel or remove bookings.

| Check | Result | Evidence source and limit |
| --- | --- | --- |
| Member and Centre Admin sign-in | PASS | Owner reported both logins and correct role-specific navigation; an earlier read-only Chrome check also signed in with both demo roles. An incorrect member password was rejected. |
| Session restoration and sign-out | PASS | Read-only Chrome check restored the member session on reload; member and admin sign-out returned to login, and a signed-out reload showed no protected content. |
| Member pages | PASS | Read-only Chrome check opened Workspace, Booking Assistant, Room Schedule and My Bookings with the expected profile identity. |
| Gemini and editable proposal | PASS | Owner reported correct interpretation of a natural-language request into an editable proposal with the expected date, time, duration and attendee count. Seven attendees led to eight-seat Godavari. |
| Booking confirmation and views | PASS | Owner reported that explicit confirmation created a booking, which then appeared in My Bookings and Room Schedule. The read-only check also saw an upcoming booking. |
| Cancellation and retained history | PASS | Owner reported successful cancellation. The read-only check saw the cancelled entry under Past & cancelled and creation/cancellation events in Centre Admin history. |
| Centre Admin access boundary | PASS | Read-only Chrome check signed in as Centre Admin and loaded Admin History; member navigation had no Admin History entry. |
| Targeted cross-company privacy | PASS | Owner reported that GoFloaters member Karthik saw an occupied interval without the other company's meeting title or booker; his own My Bookings remained empty. Broader cross-company scenarios remain pending. |
| Room display initial load | KNOWN ISSUE | The earlier read-only Chrome check first showed “The booking service could not complete the request.” Exiting and re-entering recovered. First-load reliability has not been established. |
| Available room display after retry | PASS | Read-only Chrome check showed Kaveri Available with no meeting title, attendee or booking detail and no mounted workspace controls. |
| Occupied room display | PASS | Owner observed Kaveri as Occupied at 17:32 IST for a 17:30–17:45 booking, with only the end time and no private meeting information. It automatically changed to Available at 17:45 IST. |
| Desktop and 400 px mobile navigation | PASS | Read-only Chrome check found usable desktop navigation and a 400 px responsive viewport with mobile navigation, account identity and readable workspace content. |
| Critical network requests | PASS | Fresh profile, schedule and room reads returned HTTP 200; Realtime connected with HTTP 101. A favicon 404 and browser-extension deprecation warning did not block the application. |
| Exact production-alias commit | NOT TESTED | GitHub reports Vercel deployment success for `34d872483cd237f068b6b18d0f34840da58b7778`; alias-to-commit metadata was not independently accessible. |

**Not completed:** physical-tablet testing; complete keyboard and screen-reader accessibility acceptance; broader cross-company privacy testing; and independent confirmation of the exact source commit behind the production Vercel alias. The room display is for managed/trusted devices only. Its earlier first-load error remains observed despite successful retry.

**Historical snapshot:** an earlier read-only Mumbai query returned 7 profiles, 5 active rooms, 2 bookings, 3 audit events and schedule revision 27. The owner deliberately retained bookings made during manual acceptance, including additional bookings created after that snapshot. Counts were not re-queried after the final manual tests; the earlier figures are not a current-state claim. No production records were changed by the read-only closeout checks.
