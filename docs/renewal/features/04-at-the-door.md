# 04 At the Door

> Since 2027-01-02 without the knock: a ring is two plain taps, felt twice. Everything else is as written here.

**Moment.** 23:05, a street door in Exarchia with 22 surnames on the panel. Dimitris doesn't know Nikos's surname. He writes "here!" in a chat where 40 people post photos. Upstairs Nikos holds two bags of ice and hears nothing.

**In one sentence.** "I'm downstairs" makes the right phones buzz with your knock and your face, and shows which bell to ring.

**Reuses.** The rule for `private/location` (02), `checkIn`, `/event/[id]/live`, the request's `knock` and `src/utils/knock.ts` (03), `useSubscription`. **Needs first:** 02 (only a guest with an open address can ring). Better with 01.

## Flow
1. **`/event/new`, Where, and edit.** "How do people get in?": name on the bell, floor, one hint ("the lift sticks"), and how to get out ("green button, left wall"). All optional. "Who can open the door?": up to 3 approved guests, chosen later on `/event/[id]/requests`.
2. **Guest, `/event/[id]`,** from 1 hour before the start until the end: "I'm downstairs". It opens `/event/[id]/door`.
3. **`/event/[id]/door` for the guest.** In very large type: "Ring PAPADAKIS", "4th floor", the hint. Below: "Knocking upstairs…" with their own rhythm moving. If no phone upstairs is open: "Nobody is watching the door right now. Ring the bell." The bell shows in every case.
4. **Host and door people.** On `/event/[id]/live` a full-width card slides in: face, first name, "with 2 friends". The guest's knock plays in the hand twice, or two plain knocks if they never recorded one. Several rings stack, oldest first.
5. **"I'll get it"** closes the card on every other phone. The guest sees "Eleni is coming down", with her photo.
6. **At the door,** the person who went down has two buttons: "It's them" checks the guest in, "It's not them" tells the host and checks nobody in.
7. A ring also pings hosts and door people whose phones can receive push (01): "Someone is downstairs", which opens live mode. No answer after 90 seconds: "Nobody felt it. Knock again, or ring the bell."
8. **Door screen.** The host and door people can open `/event/[id]/door` as a page that stays awake, to leave on a shelf by the entrance. It says "Watching the door" and flashes on a ring.

## Stored
- `events/{id}/private/entry`: `bell`, `floor`, `hint`, `exit`, max 60 characters each. Same rule as the address in 02, except that with a public address only members read it.
- `events/{id}/private/door`: `people` (max 3 user ids) and `watching` (user id to last time, written every 2 minutes while live mode or the door screen is open; older than 5 minutes counts as not watching). Members read, hosts change `people`, door people change their own time.
- `events/{id}/rings/{uid}`: `plusOnes`, `knock`, `at`, `count`, `status` (`waiting`, `taken`, `in`), `takenBy`. Readable by that guest, the hosts and the door people. Deleted 12 hours after the end. The card takes name and photo from `eventMembers`, so they can't be faked.
- "It's not them" leaves the ring `taken` and adds `events/{id}/doorAlerts/{uid}`, which only hosts read.
- Taking a ring is allowed only while `takenBy` is empty, so the first tap wins.
- When a ring becomes `in`, a function checks the guest in. The demo does it directly.

**Permissions.** None. No location is read: being downstairs is the guest's own tap. New package: `expo-keep-awake`.

## Empty, error, offline
- No bell name: "Maria didn't write a bell name. Knock and she'll come."
- No signal: bell, floor and hint were saved on the phone when the address opened. "No signal. Ring PAPADAKIS." They are removed when the address locks.
- Two people tap "I'll get it" at once: the second sees "Eleni got it."
- The end time passes during a ring: that ring still works.

## Abuse and privacy
- The rules allow one ring a minute and five a night. Declined, removed and blocked people have no button.
- Someone uses a ring to bring one person down alone: only the host and people the host chose get it, and face and name show first.
- "It's not them" never tells the guest what was pressed. They see "Maria will be with you."
- Address, bell and floor never appear in a ping or in the chat.

**Not in v1.** Sound, stair notes, ticking off each plus-one, a call button.

## Demo city
As guest at a live party where Alex hasn't checked in yet (new, in `e_rooftop_live` Alex is already inside): first ring answered in 5 seconds, second unanswered. One party with no bell name, one with nobody watching, one starting tomorrow (no button). As host of `e_host_live`: one ring waiting, one taken, one missed 6 minutes ago, one with a dead photo link and +5, and "Send me a knock" (demo only), pressed three times to see the stack.

## Checks
1. Ring as guest, sign in as host: the card is there with the right face and rhythm.
2. "I'll get it", back as guest: name and photo of who is coming. "It's them": the guest is checked in on live mode.
3. "No signal" switched on (`FEATURES.md`, rules for every feature), app restarted: the bell and floor are still shown.
4. A second ring within a minute is refused, in the app and by the rules.
5. Rules: a normal guest can't read rings, a second take is refused, and the ringing guest can't read `doorAlerts`.
6. The door screen stays on for 3 minutes with the phone's timeout set to 30 seconds.

## As built
- "It's not them" leaves the guest reading "Nikos is coming down". The guest can't be told more, because the rules keep the alert from them.
- Door people get the cards once they are checked in themselves. Until then they are guests on the street too.
- The host reaches the door from the party's page, live mode, and the edit screen.
