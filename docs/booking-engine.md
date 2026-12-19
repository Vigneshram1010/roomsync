# Booking engine and authorization

Phase 004 uses five authenticated PostgreSQL RPCs in the approved Mumbai `roomsync` project. The new migrations are `20261219000400_booking_engine.sql` and `20261219000410_schedule_null_privacy.sql`. The latter corrects a null-company privacy flag found by the first hosted test run; the applied first migration was left unchanged. Direct client reads or writes of bookings, companies and audit events remain denied. Only the non-sensitive schedule revision is published through Realtime.

## RPC contracts

| RPC | Inputs | Result |
|---|---|---|
| `create_booking` | room UUID, title, attendee count, start and end timestamps | One confirmation row with booking ID, trusted owner/company, times, creation time and new revision |
| `cancel_booking` | booking UUID | One row with booking ID, cancellation time and new revision |
| `get_day_schedule` | centre-local date | Confirmed bookings overlapping that day's Asia/Kolkata boundaries, ordered by start, room name and ID |
| `get_my_bookings` | none | Up to 100 own bookings, confirmed or cancelled, newest start first and ID tie-breaker |
| `find_available_rooms` | start, end, attendee count; optional preferred room UUID | Active, sufficiently large, open and currently free rooms, capacity ascending then name and ID |

The TypeScript `BookingService` wraps these RPCs and returns typed success or safe error results. It does not decide booking validity. Availability is an advisory snapshot; confirmation rechecks every rule and the database exclusion constraint resolves concurrent overlap.

## Rules and error semantics

The backend derives the actor, company, creation time, status, cancellation actor and audit information. Titles are trimmed and must contain 1–120 characters. Attendee count must be positive and no greater than room capacity. Timestamps must be finite, start in the future, end after start, last at least 15 minutes, fall on 15-minute Asia/Kolkata boundaries, remain on one centre-local date and fit the selected room's opening hours. The room must exist and be active.

| SQLSTATE | Meaning |
|---|---|
| `28000` / `P0002` | Authentication required / application profile missing |
| `P1003` | Invalid input, duration or alignment |
| `P1004` | Capacity exceeded |
| `P1005` | Outside opening hours or crossing the centre date |
| `P1006` | Start in the past |
| `P1007` | Confirmed booking conflict, including concurrent exclusion failure |
| `P1008` | Room unavailable, booking absent or cancellation not authorized |
| `P1009` | Authorized repeated cancellation; no mutation |
| `P1010` | Completed meeting cannot be cancelled |
| `P1011` | Schedule revision invariant unavailable |

Members cancel only their own bookings. Admins may cancel any active or future booking. A same-company colleague has no cancellation authority. Historical meetings whose end time has passed cannot be cancelled; an ongoing meeting can. A repeated authorized cancellation returns `P1009`, without another event or revision increment. Missing and unauthorized booking IDs both return `P1008`.

The day schedule exposes full details to admins, the booking owner and members of the booking's non-null company. Other bookings show title `Booked`, room and times only; owner, company, headcount and actionable booking ID are null. An admin booking with null company is masked to all ordinary members. `is_mine`, `can_cancel` and `is_private` support rendering without granting authority. Personal bookings return only the caller's own records.

The Phase 007 UI reads this schedule RPC and the authenticated active-room catalogue. It sorts bookings chronologically per room, shows open periods between confirmed bookings and applies a second presentation mask whenever `is_private` is true. Members never see hidden title, headcount, booker or company details through this view. Date controls use the centre-local date.

Phase 008 adds an owner-only My Bookings view from `get_my_bookings`, grouped into upcoming and past/cancelled bookings. A cancellation requires an explicit second click, uses `cancel_booking`, prevents duplicate requests and refreshes the personal list and schedule after backend success. Realtime subscribes only to `schedule_updates` row 1. It receives a non-sensitive revision, then refetches through authorized RPCs; reconnection and foreground return also refresh. Failed subscriptions show a retry path and manual refresh remains available. The database does not publish booking or audit rows.

Each successful create or cancel performs booking mutation, one audit insert and a single `revision = revision + 1` update within the RPC transaction. The exclusion constraint prevents simultaneous overlapping confirmed bookings; row locking serializes cancellation. A failed statement rolls back the entire RPC. The revision remains monotonic after test cleanup.

## Verification and fixture cleanup

Rollback-only SQL scripts 09–11 check RPC behavior, effective grants, missing-profile denial, inactive and historical cases, and audit/revision fault rollback. `npm.cmd run test:integration` runs the read-only Auth suite. Run the mutating booking suite deliberately with `npm.cmd run test:booking:integration`; it uses ordinary publishable-key sessions and uniquely prefixed future fixtures. The suite writes only fixture IDs, titles and revisions to ignored `context/PHASE_004_FIXTURE_LEDGER.json`. Before administrative cleanup, verify the exact IDs, prefix, date, booking and event counts, and revision. Delete only that run's audit events and bookings in one transaction; never reset or rewind the revision. The two executed cleanup scripts and sanitized results are in ignored `context/`.

The first hosted run found a null-company privacy flag bug and stopped with five test bookings; its inspected cleanup removed five bookings and six events, leaving revision 6. After the corrective migration, the second run passed: six bookings and three cancellations produced nine revision increments, moving revision 6 to 15. Two independent-client simultaneous slot races each had one success and one conflict. A simultaneous owner/admin cancellation had one success and one already-cancelled response. Cleanup verified six created and three cancelled events, one creation event per booking, then removed exactly those six bookings and nine events. Final state: seven profiles, no bookings or audit events, revision 15.

The real hosted test covered future bookings. Rollback-only SQL fixtures verified historical cancellation denial and cancellation of an ongoing meeting. A real Auth identity without an application profile was not created; simulated JWT context denied access to all five new RPCs.

Phase 008 hosted verification used two separately inspected, uniquely titled owner fixtures. Each was created and cancelled through authenticated RPCs. Owner-only personal retrieval passed; a same-company member could not cancel the booking, and the admin's personal list did not expose another owner's booking. Both runs generated one creation and one cancellation audit event per fixture. The first Realtime check missed the creation revision immediately after subscription but received cancellation revision 18. A focused retest after the subscription settled received both revision 19 and 20 with payload keys `id` and `revision` only. Each fixture and its two events were removed by an exact-ID guarded transaction. Final read-only state: seven profiles, five active rooms, zero bookings/events and revision 20, which was not reset. Realtime delivery is best effort; the UI also refreshes on reconnection, foreground return and user request.
