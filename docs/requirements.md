# Approved requirements

RoomSync is a meeting room booking assistant for one fictional coworking centre. It is a two-day technical interview assignment.

## Mandatory

1. Users sign in as Member or Centre Admin.
2. Users enter plain-English booking requests. Gemini extracts room, date, time, duration and headcount. Users review and correct the interpretation before confirming.
3. A booking is accepted only when the room is free for the full slot, its capacity is sufficient, the slot is inside opening hours and it is in the future. Concurrent requests cannot double-book a room.
4. Members create and cancel only their own bookings. Centre Admins may cancel any. Members see other companies' bookings as “Booked”, without names or private details.
5. A self-built daily schedule shows all rooms against time, supports date navigation, and refreshes live after bookings and cancellations. No calendar or scheduler library.
6. Record each booking and cancellation, including actor, time and action.
7. Support phone, tablet, desktop and keyboard-only use.
8. Automate tests for important functionality.
9. Apply production-minded security, reliability, maintainability and error handling.

## Optional, in priority order

1. Suggest an available room or nearest free slot.
2. Centre Admin booking history.
3. Tablet room-door view with current and next booking and a “Book 30 minutes now” action.

## Business assumptions

- Centre timezone: Asia/Kolkata; open 08:00–20:00 every day.
- Five rooms: Kaveri (4), Narmada (6), Godavari (8), Yamuna (10), Ganga (12).
- Three illustrative companies (Spodata Solutions, GoFloaters, IBM) and seven fictional sample users: two members per company, one Centre Admin.
- Email/password sign-in with preconfigured demo accounts; no public self-registration.
- Bookings use 15-minute increments, last at least 15 minutes, and cannot be overnight or recurring.
- Modifying a confirmed booking means cancelling and rebooking. Cancelled records are retained.
- Centre Admins see full details, create bookings under their own identity and cancel any booking.
- No room or company CRUD interface.

## Submission

Provide a public hosted URL and GitHub repository, setup and test instructions, a complete automated test run, and a one-page design note covering data model, decisions, trade-offs, scope cuts and work needed before real customer use.
