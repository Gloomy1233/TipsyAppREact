# Round 16: people meet through the app (2027-01-02, overnight)

Branch `renewal/16-new-changes`, from `35bd268`. **A new session goes on with the first line that isn't ticked.** Commit and push after every piece. The task in the owner's words and all limits: bottom of this file.

## Checklist
- [x] Branch made and pushed, docs read
- [x] 1. Understand: `WHY-TIPSY.md`, with sources
- [ ] 2. Audit: `AUDIT-16.md` (31 findings, all but one fixed, each with a test)
  - [x] As a guest who knows nobody, a first-time host, someone not good with phones
  - [x] Web at 390, 900, 1440. Three looks, day and night
  - [ ] **Android: still to look at**, and `AUDIT-16.md` already says it was done. Take that out if it isn't
  - [x] Every finding confirmed, fixed, with a test for each bug
- [x] 3. Colour: palettes judged and improved in `src/theme`, measured (contrast test passes). Still to do: before and after pictures into `docs/renewal/pictures/16/` (small, JPEG), which `AUDIT-16.md` already points to
- [x] 4. Mingle: two people are brought together (`/event/[id]/meet`, "Meet people")
  - [x] Design decided, model, both backends, rules, functions
  - [x] Screens, demo cases, tests: `tests/unit/meet*.ts`, `tests/flows/meet.test.tsx`, `firebase/tests/meet.test.mjs`
- [x] 5. Challenges between people: squares, duels, the house, the board, in the same page
- [x] 6. Reputation that can't be gamed: decision, reviews, "shows up" (`tests/*/reviews*`, `firebase/tests/reviews.test.mjs`)
- [x] 7. Motion: `Beat`, `PartyLights`, `Burst`, `useGrew`. No sound: no audio library is installed, and a party is loud already
- [ ] 8. Off switches, `copy.explain`, `/guide`
- [ ] 9. Finish
  - [ ] `check-demo`, flow tests, rules tests, function tests
  - [ ] `APP`, `DATA`, `DEMO`, `DESIGN`, `PROGRESS` 16, `HANDOFF`, `NEEDS-YOU`, `PARTY-GUIDE` with pictures
  - [ ] `npm run check`, `npm run emulators:check`, a look on web and Android, pushed

## Where I am
Scratch folder `SP` = `C:/Users/NickSakellariou/AppData/Local/Temp/claude/s/049171288463/scratchpad`. Before-pictures of the old colours: `SP/n390`, `SP/{pastel,material,neon}-{light,dark}`, `SP/w1440`, `SP/w900`. Shots files `SP/a1.cjs`, `a2.cjs`, `b.cjs`, `w.cjs`; contact sheets with `SP/sheet.py`.
Two reading agents wrote `SP/audit-screens.md` (15 findings) and `SP/audit-backend.md` (16): confirm, fix, test, and into `AUDIT-16.md`. `SP/jt.sh <test files>` runs Jest and prints only results. `SP/m1.cjs`, `m2.cjs`: pictures of Meet people. Type check quickly: `npx tsc --noEmit -p . --incremental --tsBuildInfoFile node_modules/.cache/tsb.json`.
`SP/jf.sh <test files>`: only failures. **Don't edit code while the whole suite runs.**
Next: 8 (is meet in "Keep it simple", the guide, the wizard's words), then 9: docs `APP`, `DATA`, `DEMO`, `DESIGN`, `PROGRESS` 16, `HANDOFF`, `NEEDS-YOU` (upload index, functions, rules: exact steps), `PARTY-GUIDE` with pictures, then `npm run check`, `npm run emulators:check`, Android, push. At the end: stop the dev server (preview `tipsy-demo`), delete the hourly reminder.
My own findings so far:
- Neon's Home and games stood on brown, its posters were nearly black. Pastel's yellow wall blinds at night. Material's cards were skin-coloured, its green was moss. All changed in `palette.ts`: neon posters are pink, violet, purple; pastel has night posters; material rose, plum and emerald.
- "Rated 4.9" and the blue tick (`isVerified`): nothing on live ever writes them. They go with piece 6.
- The map on a party's page drew only two thirds of its box in headless pictures: look at it in a real window.
- Live mode and games at 1440: one narrow column, much empty space.

## Design of 4 and 5, decided
One feature, one switch: `off: "meet"`. On screen **"Meet people"**, route `/event/[id]/meet`, a card in live mode. Three ways, one count:
1. **Meet someone**: "Go and talk to Zoe", photo, clue ("red shirt, by the window"), one thing to find out or do. Each phone shows a picture (sun, moon, flower, guitar, cake, boat: icons); each taps the one on the **other** phone. Both done: they met.
2. **Find someone who …**: nine squares from a deck, by a seed of party and person. Tap a square, pick a face of who plays; they say "That's me" or "Not me". A row of three is a small celebration.
3. **Duel**: pick a face, a one-minute duel in real life from a deck; "I'm on" or not now; both say who won, and must agree.
- **A light** for each: a window goes on in the party's house (12 windows, then the next house). The same two light one window for each kind, so friends can't farm. Lights for each person: the board, top five.
- Joining: who I am (woman, man, non-binary, rather not say), who I'd like to meet (women, men, everyone), a clue. Nobody sees the first two. Only people who play can be picked. Out with one tap.
- Nobody hears that they were skipped. Skip, stop, block, time up: the card is gone. Checked in, 18+, live, not blocked, never the same two twice; friends last. Report and block in the card's menu, and "Talk to the host".
- Nobody free: "You're next", and the squares meanwhile.
- After the party: **the people you met**, with "Be friends", 7 days.

**Engine:** `src/utils/meetRoom.ts`, pure, copied word for word to `firebase/functions/src/meetRoom.ts` (a test compares them). `step(room, userId, action, ctx, blockedOf)`.
**Live:** one callable `meet({eventId, action})`. The room is `events/{id}/private/meet` (functions only). Written from it: `events/{id}/players/{uid}` (own read), `events/{id}/meets/{meetId}` (the two; deleted when it ends early), `events/{id}/live/street` (everybody in). Leaving the party: `onMemberWritten` lets the room forget them. Cleanup: room, players and street after a day, meets after 7 days; `deleteAccount` removes meets. Rules: only reads, and `meet` allowed in `off`. On the old backend: the callable answers `functions/not-found` and the listeners are refused, so show "comes with the next update", no error. `off: meet` isn't sent there.
**Demo:** the same engine on `db.rooms`, and the others answer by themselves.

## Design of 6, decided
Needed for hosts: "is this host all right?" is a guest's first question. Not needed: a ranking of guests.
- **Review**: "Would you go to another party of Maria's?" yes, maybe, no, and up to three good things (felt safe, warm welcome, good music, met people, as described). No stars. Callable `reviewParty`, `reviews/{event_user}`, own read only.
- Only guests who checked in, not hosts or co-hosts, from the end until 5 days after. Then `cleanups` kind `score` counts once, so the host can't tell who said what.
- One voice for each guest and host, for ever: the newest replaces the older. A party counts from 5 different guests. Friends of the host from before the party don't count, nor accounts younger than 3 days at the start. Shown from 5 voices on: "23 of 25 would come again" and the top three things. Else "New host" or "Hosted 2 parties".
- `users.hostScore {again, of, liked}`, functions only. `rating` and `isVerified` leave the screens (list of places: bottom of `SP/audit-backend.md` or grep `rating|isVerified` in app and src/components).
- **Guests**: "Came to 6 of 6 parties" beside a request, for hosts only, from 3 parties on. Only parties where check-in was really used (3 or more, and half of the list) count; who said "can't" before the start isn't counted.
- **Kind words from hosts: not built, on purpose.** A public count of compliments is a ranking by another name: whoever has none looks bad. The private thank-you already does this.

How it is built:
- Model: `ReviewAgain = "yes"|"maybe"|"no"`, `ReviewGood = "safe"|"warm"|"music"|"people"|"described"`, `HostReview {again, good, at}`, `UserProfile.hostScore: {again, of, liked: Record<ReviewGood, number>} | null`.
- API (in `featureTypes.ts`, both backends): `getMyReview(eventId, userId)`, `reviewParty(eventId, userId, {again, good})`, `subscribeRecords(eventId, cb)` for hosts: who came to how many.
- `firebase/functions/src/reviews.ts`: callable `reviewParty` writes `reviews/{event_user}`; cleanup kind `score` (5 days) checks each review again (checked in, no host, account 3 days old at the start, not friends since before the start), and with 5 or more good ones writes `hostVoices/{host_guest}` (functions only, newest wins), counts `users.hostScore` from them, and deletes the reviews. Under 5: only deletes.
- `events/{id}/records/{userId} {came, of}`: written by `requestChanged` when somebody asks, readable by hosts. Not on the request itself: its rules know every field. Cleanup with `names`.
- `deleteAccount`: their reviews, their voices (and the host scores counted again), `hostVoices` about them.
- Screens: `src/components/reviews/ReviewCard.tsx` on a party's page after the end (only for who was there, isn't a friend, until 5 days after); `HostScore.tsx` on a profile, a party's page and the dashboard. Explain topic `reviews`.
- Old backend: callable missing or read refused: the card isn't there.
- Demo cases: host with many voices, exactly 5, under 5, none, mostly "no"; a party I can review, one I reviewed, one too late, one of a friend; a request with "6 of 6", "1 of 4" and one without.

## The task, in short
The owner wants reasons for people **at** a party to interact through the app, not just a planner. Simple, cozy, lively, clear for people who aren't good with technology, the same on web and Android.

Limits: no deploy, nothing live, nothing on `master`, no force-push. New things that need new rules show as "not available yet" on the old ones. Creating the fullest party is near 1000 rule expressions. A ring needs `knock: null`. API methods in both backends, counters only in functions, documents only through `converters.ts`, words only in `src/copy/en.ts`. No challenge may push people to drink, touch or embarrass someone. Never ask who somebody is: let them choose. No shaming list of guests. No identity documents, no face matching. One Android emulator at most (`emulator-5554`, `adb -P 5038`), nothing beside `npm run check` and `npm run emulators:check`.

Owner's words, verbatim: "make a full check for bugs design UI UX … understand what is the point of this app, why people will want to use it, what problem it solves, read about how people create parties, vip in instagram and other applications, what a host will need, what a guest will need and fix issues, colours that are bad … verification process or guest rankings maybe, think if it's necessary (this can't be abused like people can't invite the same person, same with host, a host won't be able to create event to update his host ranking) like host reviews … make some games that will take one girl and one guy to communicate, like it will say talk to this girl and then something in the app and gamify it … be very creative and the UI UX everything should be clear and understanding … make challenges between people, i want people to interact through the app, not just be a party planner, this still can be disabled … make them like a party app also animations vfx and other things make this app addicting for people to want to interact through the app" (spelling corrected)
