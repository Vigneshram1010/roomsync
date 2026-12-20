# RoomSync — technical design note

**Live:** https://roomsync-drab-ten.vercel.app/ · **Source:** https://github.com/Vigneshram1010/roomsync

## Purpose and architecture

RoomSync helps members of a fictional coworking centre find and reserve meeting rooms. A member signs in, describes a meeting or enters its details manually, edits the proposed booking, checks availability, and explicitly confirms. The React, strict TypeScript and Vite frontend runs on Vercel. Supabase provides email/password Auth, PostgreSQL, Realtime and an authenticated Edge Function.

## Data and booking authority

`companies` group member accounts; Auth-linked `profiles` hold company and role; `rooms` hold capacity and opening hours. `bookings` reference a room and owner, `booking_events` record creation and cancellation, and the singleton `schedule_updates` row carries a revision. PostgreSQL is the source of truth. Narrow `SECURITY DEFINER` RPCs verify the caller's profile and enforce role, company, ownership, future time, 15-minute alignment, opening hours and capacity. Booking and cancellation update the booking, audit event and revision in one transaction. A GiST exclusion constraint rejects overlapping confirmed reservations, including concurrent requests.

## Interpretation, privacy and live refresh

An Edge Function validates the caller and asks Gemini to interpret natural language into structured intent. Gemini has no booking tool or privileged database access. The frontend validates the editable proposal through authorized RPCs; only the user's Confirm Booking action creates a reservation. Deterministic room/time alternatives and manual entry still work without Gemini. Browser clients cannot directly read or write booking or audit tables. Member schedules mask other companies' private details; personal bookings are owner-scoped, while the Centre Admin has a separately role-gated history RPC. Realtime publishes only the schedule revision, after which clients refetch authorized views. Reconnection, foreground and manual refresh cover missed signals.

## Trade-offs, scope and operation

Narrow RPCs and revision-only Realtime reduce browser privileges and payload disclosure but require extra reads. Alternatives use deterministic availability checks rather than model authority. History queries return the newest 100 personal bookings or 200 admin events. The evaluation assumes one fictional centre, IST, 08:00–20:00 hours and a 15-minute minimum meeting. General user administration, booking edits and instant room-door booking were left out to keep the assignment focused. The room-door view shows occupancy and time only, and is **for managed, trusted devices**, not an unattended public kiosk: exit or reload can expose the signed-in workspace. Realtime is best effort, and the build has a nonblocking chunk-size advisory. The Vercel deployment is for evaluation; before real customer use, replace demo accounts, rotate credentials, add monitoring and retention controls, assess scaling, and complete keyboard/screen-reader and physical-tablet acceptance.
