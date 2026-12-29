# 01 Pings

**Moment.** Eleni asked to join a party on Tuesday. The host said yes at 19:10 on Friday. She finds out on Saturday, too late. The host didn't know she was waiting either.

**In one sentence.** Your phone tells you the few things that matter, and the app says honestly when nobody has seen you yet.

**Reuses.** `notify()` in `firebase/functions/src/index.ts`, `/notifications`, `settings.pushEnabled`, `expo-notifications` (installed, never imported). **Needs first:** nothing.

## Flow
1. **Asking for permission.** Never at launch. Right after the first request is sent, the sheet says "Want to know when Maria answers?" with "Tell me" and "I'll check myself". Only "Tell me" opens the system prompt. A host is asked after publishing the first event.
2. **What pings.**

| Who | When | Opens |
|---|---|---|
| Guest | Approved. Party cancelled or moved | `/event/[id]` |
| Guest | Party starts in 2 hours (a reminder set on the phone) | `/event/[id]` |
| Host, co-host | First request, then at most one ping every 15 minutes: "5 people are waiting" | `/event/[id]/requests` |
| Anyone | Direct message, one per chat until it is opened | `/chat/[id]` |

   Everything else goes to the inbox only: declined, likes, party chat, friend requests, announcements, "party is live". Remove the server's own one-hour reminder, or guests get two. Later features add rows here.
3. **Seen or not.** `/requests` and `/event/[id]` show one line under a pending request: "Maria hasn't seen this yet" or "Maria has seen it". No time, and no reminder button.
4. **Settings.** The dead push switch becomes three: "Parties", "Requests to my parties", "Direct messages". If the phone blocks notifications, the row says so and opens the system settings.
5. A ping for the screen you are already on shows nothing.

## Stored
- `users/{uid}/private/push`: `tokens[]`, `parties`, `requests`, `messages`. Owner only. Remove `fcmTokens` from the readable `users/{uid}` document.
- `events/{id}/private/pings`: `lastAt`, functions only. The 5-minute function `eventStateTick` sends the grouped ping, so requests that come within the 15 minutes aren't lost.
- `eventRequests.seenAt`: written by the host's phone when the card has been on screen for 1 second. The rules let a host change only this field while the status stays `pending`.
- New service `src/services/notifications.ts`: `askPermission`, `registerToken`, `scheduleLocal(key, at, text, route)`, `cancelLocal(key)`. Local reminders use a fixed key such as `start:<eventId>`, so setting one twice replaces it.
- Sending: Expo's push service (free, one token type for both platforms), called from `notify()`. The project id is already in `app.json`. Firebase alone can't send to the iPhone token that Expo gives.

**Permissions.** Notifications only. Everything works without it.

## Empty, error, offline
- Expo Go on Android can't receive push. Local reminders do work there. Import the push part only outside Expo Go, or it logs an error.
- Refused permission: no second prompt. The inbox badge and the "seen" line still do the job.
- Reminders may be some minutes late on Android 14 and newer. Never write an exact time as a promise.
- Date changed, party cancelled, request cancelled or signed out: cancel the reminder.

## Abuse and privacy
- Text on a locked screen never has an address, a surname or anything a person wrote: "You're in. Saturday, Koukaki.", "Maria sent you a message." Today `notify()` sends the full text of messages.
- Signing out removes this phone's token, so the next person on the phone gets nothing.
- Blocked people never cause a ping.

**Not in v1.** Email, quiet hours, party-chat pings, badge numbers, sounds.

## Demo city
Pending request the host has seen (`e_pool_sat`) and one not seen. "Send me a test ping in 5 seconds" in Settings, demo only. A host event with one new request and one with 46 (`e_host_busy`), which must give one grouped ping. A party starting in under 2 hours (`e_soon_in`), which sets no reminder. The demo host answers a new request after 8 seconds. Its ping is set with `scheduleLocal` when the request is sent, because timers in the app stop once it is in the background.

## Checks
1. Fresh install: no permission prompt until the first request is sent.
2. Tap "Tell me", press Home, wait: the approval ping arrives, and tapping it opens that event.
3. Refuse permission: every screen works, and Settings explains how to turn it on.
4. Request to `e_open_air`, then sign in as its host and open requests: the guest's line changes from "hasn't seen" to "has seen".
5. Unit test: an event that turns `cancelled`, or gets a new date, removes or replaces the reminder `start:<eventId>`.
6. Rules: another user can't read `private/push`, and a host can't change `message` while setting `seenAt`.
