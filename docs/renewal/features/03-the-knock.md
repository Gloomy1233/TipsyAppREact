# 03 The Knock (signature)

> **Taken out of the app on 2027-01-02, the owner's word.** Kept as a record. What is left: the door that opens once after a yes (`YesDoor`).

**Moment.** Sofia knows nobody. The message box is empty and everything she types sounds needy. On the other side Maria reads request 17 of 31, and they all say "hey, sounds fun!".

**In one sentence.** You knock on the host's door with your own rhythm, they feel it in their hand, and a yes knocks back.

**Reuses.** The "Request to join" sheet in `app/event/[id]/index.tsx`, the cards in `/event/[id]/requests`, the "You're in" state, `expo-haptics`, `react-native-reanimated`. **Needs first:** nothing. Better with 01, which brings the guest back at the right second.

## Flow
1. **The door.** The join sheet opens with a front door drawn in the app's own shapes, with the party's title on the bell plate. "Knock, if you like." Each tap on the door gives one haptic tap, a small shake and a ring that spreads from the finger.
2. Up to 8 knocks in 4 seconds. After 1.2 seconds of quiet it plays back once, so you feel what they will feel. Then: "That's your knock", with "Again" and "No knock". The message and plus-ones are below, as today. Sending without a knock is normal and looks the same to the host.
3. **While waiting,** `/event/[id]` shows the closed door with your knock as a row of dots, spaced like the rhythm.
4. **The host.** A card with a knock has a small door button showing the same dots. Tapping it plays the rhythm in the host's hand, and the guest's photo moves with every beat. It never plays by itself while scrolling.
5. **Yes.** Approve works as today, in one tap. The host feels two short knocks: that is the answer going out.
6. **The second of the yes.** When the guest next opens the event, or is looking at it, the door fills the screen once: their own rhythm, a breath, two knocks from inside, and the door swings open into "You're in". Under 3 seconds, a tap skips it, and it is shown once per party.
7. **No.** No door and no sound. The plain text of today.

## Stored
- `eventRequests.knock`: list of the gaps between knocks in milliseconds, at most 7 numbers, or `null`. One knock alone is an empty list.
- Rules: a list of at most 7, set only in a write that makes the request `pending` (first time, or asking again), never changed otherwise.
- Reading: ignore anything that isn't a number, keep each gap between 60 and 2,000 ms, and stop after 4 seconds, so bad data can't buzz a phone forever.
- On the phone: `yesSeen:<eventId>`.
- Code: `src/components/door/Door.tsx` (states `closed`, `knocking`, `opening`), `src/utils/knock.ts` (record, clean, play, stop). Playing uses timers that stop when the screen closes.

**Permissions.** None. Android: use `performAndroidHapticsAsync` and test the strength on a phone. iPhones stay silent in Low Power Mode, so the movement must be enough alone.

## Empty, error, offline
- No knock: no door button on the card. Never "didn't knock".
- No vibration motor, or haptics off: the dots and the moving photo carry it.
- "Reduce motion" on: the door fades open, and nothing shakes.
- Screen reader: the door reads "Knock, optional. 4 knocks recorded", and the card "Play Sofia's knock, 4 knocks".
- Sending fails: the sheet stays open with knock and message kept.

## Abuse and privacy
- A rhythm says nothing private and can't insult anyone. No free text and no recording of sound is added.
- It can't be used to nag: one per request, no repeat, no ping of its own.
- Hosts can't sort or filter by it, so nobody is judged for not knocking.

**Not in v1.** Sounds, the phone's motion sensor, a custom answer from the host, a knock on your profile.

## Demo city
Requests on `e_host_busy` with: no knock, one knock, 8 fast knocks, a slow rhythm, the longest gaps, and broken data (`["x", -5, 99999]`). A waiting request of Alex with a knock (`e_pool_sat`). One approved but not yet seen, so the door opens on first visit. One declined with a knock. The demo host answers a new request after 8 seconds.

## Checks
1. Knock a rhythm in the join sheet: it plays back the same, and the ninth tap does nothing.
2. Send, sign in as the host, play it: the same rhythm. The broken-data card doesn't crash or buzz for more than 4 seconds.
3. Approve, sign back in as the guest: the door opens once, and not on the second visit.
4. Close the screen during playback: the vibration stops.
5. Unit tests for `knock.ts`: clean, limits, empty, one knock.
6. Rules: 8 gaps refused, changing it while `pending` refused, a new one when asking again allowed.

## Changed while building (2026-12-30)
- **One button, "Clear it", instead of "Again" and "No knock".** Both would have done the same. After clearing you can knock again, or send without. Tapping the door plays your knock once more.
- While waiting the door is ajar, not closed: everywhere in Tipsy that means "you knocked".
- Sending plays your own knock, in at most 1.5 seconds, instead of the usual knock-knock.
- **Once per yes, not once per party.** Someone who left and is let in again sees the door again. On the phone: `tipsy.yes.seen`, request and the time of the answer.
- Everybody who is let in gets the door. Without a knock there are only the two from inside.
- No door for a yes older than 7 days (a new phone would open them all), for guests who came with a code, or for a party that is over or called off.
- Your rhythm is told in at most 1.2 seconds there, or a slow one alone would take four.
- The door waits until somebody looks: app in front, sheet closed. Put away halfway, it begins again. With a screen reader it stays until it is tapped.
- The host's two short knocks are the ones the success toast already gave.
- The host can also play the knock of someone they passed on.
- The dots are spaced like the rhythm, but a quick one is drawn wider, or it looked like one line.
