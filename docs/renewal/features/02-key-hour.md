# 02 Key Hour

**Moment.** Saturday, 17:00. Maria approved 26 people on Tuesday. She doesn't know if she cooks for 26 or 9, and 26 strangers have had her home address all week.

**In one sentence.** The street opens on the day, once you say you're still coming, and locks again after the party.

**Reuses.** `LocationPrivacyCard`, `events/{id}/private/location`, `/event/[id]/requests`, `Stepper`, reminders from `src/services/notifications.ts`. **Needs first:** the address leak in `src/utils/geo.ts` fixed, and leaving after approval (groundwork in `FEATURES.md`).

## Flow
1. **`/event/new`, Where.** The switch "Hidden until approved" becomes three choices: "On the day" (default, 5 hours before the start), "Right after approval", "Public". One line below: "Guests see your street from 17:00 on Saturday, once they confirm. It locks 2 hours after the end." The same row is in `/event/[id]/edit`.
2. **`/event/[id]` after approval.** The address card shows a key with your first name on it, not yet cut: "Your key opens Saturday at 17:00. Koukaki." A reminder is set for that time.
3. **From key hour.** The card asks "Still coming?" with "Yes, just me", "Yes, with 2 friends" (stepper up to what was approved) and "I can't make it".
4. **Yes:** the key turns with one haptic tap, then the address, Copy and Directions appear. This is the special moment. **Can't make it:** "Thanks for telling Maria. She can give your spot to someone." You leave the guest list, and you can ask again.
5. "I can't make it" is on the card before key hour too, small.
6. **Two hours after the end:** "The key is back with Maria." The address is gone for guests.
7. **Host, `/event/[id]/requests`, tab In.** On top: "12 people can see your address right now". Below, three groups: Coming (12, 4 friends), No answer yet (9), Can't make it (5).
8. For a silent guest the host has "Ask again" (once per guest) and "Take the spot back" (asks to confirm). Nothing happens to silent guests by itself, even after the start.

Someone approved after key hour gets the same question at once. A party that starts in under 5 hours opens right away.

## Stored
- `events/{id}.keyHour`: `{ opensAt, locksAt }` or `null` for "Right after approval". Existing events have no field, which means `null`. Changing the date or the end rewrites both, inside `updateEvent`.
- `events/{id}/keys/{uid}`: `answer` (`coming` or `cant`), `plusOnes`, `answeredAt`, `askedAgainAt`. Readable by that guest and the hosts, **not** in `eventMembers`. Deleted 30 days after the party.
- Rule for `private/location`: hosts; anyone signed in when `location.hiddenUntilApproved` is false ("Public"); a member when `keyHour` is null; a member whose key says `coming` while `request.time` is between `opensAt` and `locksAt`. That is 3 document reads of the 10 allowed.
- "I can't make it" sets the request to `cancelled`. A function removes the member and fixes the counts.

**Permissions.** None new.

## Empty, error, offline
- No approved guests: "Nobody has a key yet."
- Answer sent without signal: "We'll open it when you're back online." It retries. Never show the address before the server agrees.
- Address already opened, then offline: still visible until `locksAt`, then removed from the phone.
- A refused read shows the locked card, never endless loading.

## Abuse and privacy
- Someone confirms only to get the address: the host sees the name and can remove them, which locks it. A screenshot can't be prevented, and the wizard says so in one line.
- The phone's clock never opens the key. The server's clock does.
- Guests never see who answered what, and silence is not marked as rude anywhere.

**Not in v1.** Choosing other hours, offering spots to a waiting list by itself, a map route.

## Demo city
As guest: key opens in 3 days, opens in 10 minutes, open and not answered, answered with +2 (address showing), locked after the end, "Right after approval". As host: 12 coming, 9 silent, 5 can't; nobody answered; everyone coming; no approved guests. While the host screen is open, a demo guest answers every 6 seconds.

## Checks
1. Before key hour: the card shows the time, and the event data on the phone has no address.
2. Answer yes at an open one: the address appears, and signing in as the host shows one more in Coming.
3. "I can't make it": the spot is free (`counts.approved` drops), and "Request to join" works again.
4. Ended party: the address is gone for the guest and still there for the host.
5. Rules tests: refused before `opensAt`, after `locksAt`, without an answer, for a removed guest. Allowed for host, co-host and a confirmed guest.
6. An old event without `keyHour` behaves as today.

## Changed while building (2026-12-30)
- Stored as in `DATA.md`: hours before and after in minutes, so moving a party moves them too.
- **One yes button, not two.** It reads "Yes, just me" or "Yes, with 2 friends" as the stepper changes.
- A yes can be changed afterwards ("Change"). Fewer friends doesn't free their places.
- **"I can't make it" is there for every guest**, also at a party without a key hour. Nothing else let them leave. It asks once more, because the party chat goes too. It is hidden after check-in.
- After leaving, or when the host took the spot back, the party page says so above "Ask for a spot".
- The host also sees how many to cook for: "16 guests for sure, friends included. 10 more if everyone says yes." A fourth group shows spots taken back.
- Before the hour the host sees one list, "On the list". Nobody can be silent yet.
- The host's own address card says from when guests see it, and leads to the answers. Home says "Still coming?" on the door.
- An event page left open changes by itself when the hour begins and when the key goes back.
- A yes said offline is kept on the phone and sent from any screen, also after the app was closed: "Your yes arrived". Signing out forgets it.
- A question the host has open ("Take the spot back?") closes when that guest answers meanwhile.
- The demo has a "No signal" switch in Settings, which `FEATURES.md` asked of the first feature that needs it.
