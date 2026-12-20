# RoomSync submission checklist

The public repository and live application have been checked. The owner reviews this package before sending it to the interviewer.

| Item | Location or status |
| --- | --- |
| Public GitHub repository | https://github.com/Vigneshram1010/roomsync |
| Live Vercel application | https://roomsync-drab-ten.vercel.app/ |
| Project setup and security notes | [README](../README.md) |
| One-page technical design note | [Markdown](design-note.md) · [one-page PDF](design-note.pdf) |
| Full sanitized offline test output | [Test results](test-results.md) |
| Demo credentials | Separate private interviewer handoff; never attach passwords to the public repository or frontend configuration |

Suggested demo identities: member `arjun.spodata@example.com` and Centre Admin `admin.roomsync@example.com`. The private handoff contains all seven fictional demo accounts and their existing passwords. Share that file only through a private channel. Do not send the assignment to the interviewer automatically.

## Production acceptance

The owner manually verified member and Centre Admin sign-in, Gemini interpretation and an editable proposal, explicit booking and cancellation, retained history, and role-specific navigation. GoFloaters member Karthik saw an occupied interval without another company's title or booker, while his My Bookings stayed empty. Kaveri showed Occupied during a booking and automatically returned to Available at 17:45 IST without showing private details. A separate read-only Chrome check covered session restoration, sign-out, a 400 px mobile view and authorized API reads. The first room-display load once returned a generic service error; exit and re-entry recovered. Physical-tablet use, complete accessibility and broader cross-company privacy checks remain outstanding. [Detailed production results](test-results.md#production-acceptance--20-december-2026) are separate from the unchanged 58/58 automated output.

An **earlier historical** read-only snapshot showed 7 profiles, 5 active rooms, 2 bookings, 3 audit events and schedule revision 27. The owner retained acceptance bookings and created others afterward; no fresh counts were taken. GitHub reports Vercel success for publication commit `34d872483cd237f068b6b18d0f34840da58b7778`; the production alias's exact commit metadata was not independently accessible.

## Suggested demonstration

1. Sign in as a member and describe a meeting to Gemini.
2. Edit the proposal, check availability and explicitly confirm.
3. Show Room Schedule and My Bookings, then cancel and show retained history.
4. Show room occupancy on a managed device.
5. Sign in as Centre Admin and review booking and cancellation history.

## Draft message for owner review

> Hello,
>
> RoomSync is live at **https://roomsync-drab-ten.vercel.app/**. The source, setup guide, one-page design note and full automated test output are at **https://github.com/Vigneshram1010/roomsync**. The application demonstrates authenticated natural-language booking with explicit confirmation, transactional conflict protection, privacy-aware schedules, cancellation and Centre Admin history.
>
> I will share the fictional member and Centre Admin demo credentials separately and privately.
>
> Best,
> [Owner name]

Before sending, review the production acceptance notes and deliver passwords through a private channel. The room-door display is for managed/trusted devices only. Do not send this draft automatically.
