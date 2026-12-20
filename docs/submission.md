# RoomSync submission checklist

Publication and deployment require the owner's explicit approval. Fill the two public URLs only after the intended GitHub repository and Vercel deployment have been verified.

| Item | Location or status |
| --- | --- |
| Public GitHub repository | Pending approved repository URL |
| Live Vercel application | Pending verified deployment URL |
| Project setup and security notes | [README](../README.md) |
| One-page technical design note | [Design note](design-note.md) |
| Full sanitized offline test output | [Test results](test-results.md) |
| Demo credentials | Owner delivers privately; never attach passwords to the public repository or frontend configuration |

Suggested demo identities for the private handoff: member `arjun.spodata@example.com` and Centre Admin `admin.roomsync@example.com`. The owner supplies their existing passwords through a separate private channel. Do not send the assignment to the interviewer automatically.

## Draft message for owner review

> Hello,
>
> RoomSync is available at **[verified Vercel URL]**, with the source and setup guide at **[verified public GitHub URL]**. The repository includes the one-page design note and full automated test output. The application demonstrates authenticated natural-language and manual booking, transactional conflict protection, privacy-aware schedules, cancellation, Realtime refresh, room alternatives, a managed-device room display and Centre Admin audit history.
>
> I will share the fictional member and Centre Admin demo credentials separately and privately.
>
> Best,
> [Owner name]

Before sending, replace both placeholders, confirm the deployed commit matches the public repository, verify both demo accounts on the actual production URL and deliver passwords through the private channel. The room-door display is for managed/trusted devices only.
