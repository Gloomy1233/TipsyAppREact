# Step 10: Backend for the new features

Effort: high. Ultracode: no. No subagents.
First read `docs/renewal/RULES.md`, `APP.md`, `FEATURES.md` and the briefs in `features/`, all in `docs/renewal/`.
Skills, if installed: the Firebase plugin's Firestore and rules skills.

## Goal
One data design that supports all chosen features, so that step 11 can build each one without redesigning storage.

## Do
1. Write `docs/renewal/DATA.md`, 150 lines at most: collections and fields, which screen reads what, indexes, who may read and write, how long data is kept, and expected reads per user session. Prefer extending what exists.
2. Decide what must run on the server because a client can't be trusted with it: counts, votes, invitations, timed reveals, notifications, clean-up. Note which parts need Firebase's paid plan, and design a free path where that is reasonable.
3. Keep location private by design: store the least precise position that works, expire it, and never let one person query another's position unless that person is sharing it with them.
4. Build it: types, converters, services, rules, indexes, and functions with safe repeats. Add limits against spam.
5. Add the server side of blocking, reporting and account deletion if step 09 listed it.
6. Write a script that fills the Firebase emulators with believable sample data for development. It must refuse to run against a live project. Reuse `buildDemoCity()` from `src/services/api/seed/`, so the emulators and the demo show the same cases.
7. If existing data has to change shape, write the migration so it can be tested without writing anything. Don't run it on live data; add instructions to `NEEDS-YOU.md`.

## Done when
- Rules tests cover each collection, both allowed and refused.
- The app runs against the emulators with the sample data.
- `NEEDS-YOU.md` lists the deploy commands in order.
