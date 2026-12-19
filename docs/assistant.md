# Natural-language booking assistant

## Phase 009 alternatives

When a valid request has no available preferred room or slot, the client asks `find_available_rooms` for other rooms at the original time, then aligned nearby times in closest-first order (up to three hours). Suggestions obey existing future, opening-hour, duration and capacity checks. Selection updates the editable form and calls `revalidate()` before **Confirm Booking** becomes available. Suggestions never create a booking; the backend remains authoritative if availability changes again.

Phase 005 adds an authenticated `parse-booking` Supabase Edge Function and a typed `AssistantService`. The function sends one short booking request and trusted current Asia/Kolkata time to Gemini. It returns an intent; it has no database mutation tool. The frontend service validates the intent, reads the active room catalogue and calls the existing `find_available_rooms` RPC. A proposal is editable and must be revalidated before the later confirmation flow invokes `create_booking`.

## Deployment and configuration

The only approved hosted target is Mumbai project `roomsync` (`icyepztydyuoemyyivfh`). Set `GEMINI_API_KEY` in that project's Edge Function secrets. The optional server-side `GEMINI_MODEL` may be `gemini-3.5-flash-lite` (default) or `gemini-3.6-flash`. Keep the Gemini key and Supabase privileged keys out of browser `VITE_` variables and Git. The browser needs only its existing Supabase URL and publishable key.

After verifying `supabase/.temp/project-ref` is the approved reference, deploy with `npx.cmd supabase functions deploy parse-booking --remote --use-api --no-verify-jwt --yes`. The deployed function accepts public OPTIONS preflight, then explicitly verifies the actual bearer JWT with Supabase Auth and the caller's application profile through `get_my_profile()` before calling Gemini. The publishable key identifies the project and does not authorize the caller. `--no-verify-jwt` is required because the current publishable key is not a JWT; POST authorization is enforced in function code.

The function uses the official Gemini `generateContent` REST API with `responseMimeType: application/json` and a JSON response schema. It limits input to 500 characters, provider time to 12 seconds, output to 2,048 tokens and parsed output to 4,096 characters. It makes one provider call per request, with no automatic retries. Google documents [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) as a stable model with structured output and a standard free tier. Actual free-tier quotas depend on the owner's Google project and can change; check [rate limits](https://aistudio.google.com/docs/rate-limits) when needed.

## Intent contract and conventions

The strict intent fields are `status` (`ready`, `needs_clarification`, `unsupported`), `title`, `attendee_count`, `date` (`YYYY-MM-DD`), `start_time` (`HH:mm`), `duration_minutes`, `preferred_room_name`, `missing_fields` and `clarification_message`. Unknown values are null. A neutral `Meeting` title is allowed. Room preference is optional. The function accepts a provider's `HH:mm:00` as the exact `HH:mm` time; nonzero seconds are rejected. Other malformed or extra fields are rejected.

`today` and `tomorrow` use trusted server time in Asia/Kolkata. `next Monday` means the next Monday strictly after today. Explicit `3 PM`, `noon`, `half an hour` and `90 minutes` are resolved; a bare hour without AM/PM needs clarification unless the surrounding request resolves it. Missing date, time, attendee count or duration stays missing. Multiple distinct bookings, recurring requests, cancellations and other actions return `unsupported`. A user prompt cannot change the response schema or grant database access.

The application checks calendar validity, future start, positive attendee count, at least 15 minutes, 15-minute start and end boundaries, same local day and centre hours (08:00–20:00 IST). It converts local wall time using the fixed IST offset, independent of the browser timezone, without rounding. It resolves preferred rooms by exact case-insensitive name against active rooms. Without a preference it selects the smallest suitable room returned by the availability RPC; with one, it reports that room's unavailability or unsuitability rather than silently substituting another.

`AssistantService.analyze()` yields a proposal, clarification, invalid details, no room, availability failure or AI failure. The intent is retained for manual editing when available. `revalidate()` checks edited intent again. On quota, timeout, safety, invalid output or provider trouble, the UI can fall back to manual entry. Gemini can be unavailable intermittently on the free tier; no booking operation depends on its availability.

## Verification

`npm.cmd test` runs offline assistant/provider tests. `npm.cmd run test:assistant:integration` requires gitignored `.env.integration.local` with a publishable key and demo passwords and sends three actual Gemini prompts through two real sessions plus one anonymous request. It is deliberately separate from the mutating booking integration suite. A read-only database snapshot should confirm zero new bookings/events and no revision change. A real hosted Auth user lacking a profile is still deferred; the function's unit tests cover that denial and earlier SQL checks simulated it.

## Phase 007 booking interface

The authenticated assistant now accepts one natural-language request and displays each extracted field for review. Missing or invalid details remain editable; a manual-entry action works without Gemini. Changing any field invalidates the previous proposal. **Check availability** calls `AssistantService.revalidate()` and shows the selected room and capacity. Only **Confirm Booking** calls `BookingService.create()`; a synchronous gate prevents duplicate submissions. The backend independently checks capacity, hours, authorization and conflicts at that point. A success message uses the confirmed backend row, and a conflict requires a fresh availability check. User input and partial details stay available after provider or availability errors.

All displayed dates and times are in Asia/Kolkata. The interface does not round an invalid time. A successful create signals the daily schedule to reload for the booked date. The initial Phase 007 browser smoke checked manual and live Gemini proposals without confirming. A later hosted browser check confirmed one fictional member booking, verified the refreshed schedule and one matching audit event, then removed the exact fixture and event through inspected cleanup. The final hosted snapshot had no bookings or audit events; schedule revision advanced from 15 to 16 and was not reset. Successful and conflicting creation paths also passed focused offline tests.
