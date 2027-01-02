# Round 16: people meet through the app (2027-01-02, overnight)

Branch `renewal/16-new-changes`, from `35bd268`. **A new session goes on with the first line that isn't ticked.** Commit and push after every piece. The task in the owner's words and all limits: bottom of this file.

## Checklist
- [x] Branch made and pushed, docs read
- [ ] 1. Understand: `WHY-TIPSY.md`, with sources
- [ ] 2. Audit: `AUDIT-16.md`
  - [ ] As a guest who knows nobody, a first-time host, someone not good with phones
  - [ ] Web at 390, 900, 1440. Android. Three looks, day and night
  - [ ] Every finding confirmed, fixed, with a test for each bug
- [ ] 3. Colour: palettes judged and improved in `src/theme`, measured, before and after
- [ ] 4. Mingle: two people are brought together
  - [ ] Design decided, model, both backends, rules, functions
  - [ ] Screens, demo cases, tests
- [ ] 5. Challenges between people
- [ ] 6. Reputation that can't be gamed: decision, reviews, "shows up"
- [ ] 7. Motion and effects for good moments
- [ ] 8. Off switches, `copy.explain`, `/guide`
- [ ] 9. Finish
  - [ ] `check-demo`, flow tests, rules tests, function tests
  - [ ] `APP`, `DATA`, `DEMO`, `DESIGN`, `PROGRESS` 16, `HANDOFF`, `NEEDS-YOU`, `PARTY-GUIDE` with pictures
  - [ ] `npm run check`, `npm run emulators:check`, a look on web and Android, pushed

## Where I am
Started 03:25.

## The task, in short
The owner wants reasons for people **at** a party to interact through the app, not just a planner. Simple, cozy, lively, clear for people who aren't good with technology, the same on web and Android.

Limits: no deploy, nothing live, nothing on `master`, no force-push. New things that need new rules show as "not available yet" on the old ones. Creating the fullest party is near 1000 rule expressions. A ring needs `knock: null`. API methods in both backends, counters only in functions, documents only through `converters.ts`, words only in `src/copy/en.ts`. No challenge may push people to drink, touch or embarrass someone. Never ask who somebody is: let them choose. No shaming list of guests. No identity documents, no face matching. One Android emulator at most (`emulator-5554`, `adb -P 5038`), nothing beside `npm run check` and `npm run emulators:check`.

Owner's words, verbatim: "make a full check for bugs design UI UX … understand what is the point of this app, why people will want to use it, what problem it solves, read about how people create parties, vip in instagram and other applications, what a host will need, what a guest will need and fix issues, colours that are bad … verification process or guest rankings maybe, think if it's necessary (this can't be abused like people can't invite the same person, same with host, a host won't be able to create event to update his host ranking) like host reviews … make some games that will take one girl and one guy to communicate, like it will say talk to this girl and then something in the app and gamify it … be very creative and the UI UX everything should be clear and understanding … make challenges between people, i want people to interact through the app, not just be a party planner, this still can be disabled … make them like a party app also animations vfx and other things make this app addicting for people to want to interact through the app" (spelling corrected)
