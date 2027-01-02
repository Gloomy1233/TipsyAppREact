# Before and after

The renewal in one page. Before: 2026-12-29. After: 2026-12-31, branch `renewal/12-final-review`.

| | Before | After |
|---|---|---|
| Welcome | ![](before/welcome.jpg) | ![](after/welcome.jpg) |
| Home | ![](before/home.jpg) | ![](after/home.jpg) |
| A party | ![](before/event-details.jpg) | ![](after/event-details.jpg) |
| On the night | ![](before/live-feed.jpg) | ![](after/event-live.jpg) |
| New: the door, the last songs, the note for the lift | none | ![](after/door.jpg) ![](after/ending.jpg) ![](after/lift-note.jpg) |

## Numbers

| | Before | After |
|---|---|---|
| Type errors | 14 | 0 |
| Lint | not set up | clean, and part of the check |
| Tests | none | 268 for the app, 218 for rules and functions, run on every push |
| Confirmed P0 and P1 problems | 6 and 32 | all fixed in the code, **not live yet** |
| Map | "API KEY REQUIRED" on every tile | works, no key |
| Demo city | 7 parties | every state of every feature, checked by `npm run demo:check` |

## The eight features

| | State |
|---|---|
| 01 Pings | Delivered. Pings from the server need a real build and the deploy |
| 02 Key Hour | Delivered |
| 03 The Knock | Built, then taken out on 2027-01-02: the owner found it hard to understand. "I'm downstairs" stayed |
| 04 At the Door | Delivered, seen on the emulator from both sides |
| 05 Named Keys | Delivered, seen on the emulator, also by someone who signs up from a code |
| 06 Give Me a Job | Delivered. Checked by tests, not by hand |
| 07 Three Songs Left | Delivered, seen on the emulator from both sides |
| 08 Lift Note | Delivered in the app. The neighbour's web page is **not published**. Printing, the PDF and scanning were never tried |

## Reduced
- Expo stays on SDK 54: a newer one needs a newer Node on this machine.
- Reports carry a reason, but nobody reads them: there is no moderation screen.
- A price is only a label. Tipsy takes no payments.
- The final review was one narrow review of the server and three walkthroughs, not the planned eight agents, to stay inside the weekly limit.

## Missing
- **The live backend still runs the old rules** until the owner deploys: `NEEDS-YOU.md`. Until then, no party at a real home address.
- Email check, Google and Apple sign-in. Terms and privacy policy are drafts since step 13.
- Co-hosts can't be added, saved events and adding to a calendar don't exist, ratings can't be given.
- Never tested: iOS, a real phone, TalkBack from start to finish, many people at once on the live project.
