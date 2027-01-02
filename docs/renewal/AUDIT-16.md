# Audit for round 16 (2027-01-02)

How: the demo city opened screen by screen as three people (a guest who knows nobody, somebody hosting for the first time, somebody who isn't good with phones), on the web at 390, 900 and 1440, and the server side read rule by rule and function by function. Every finding was confirmed in the code or on a picture before it was fixed. Each bug has a test, unless it can only be seen or measured. The Android emulator hung that night, so Android came in the morning: last part.

## Colours
| Look | What was wrong | Now |
|---|---|---|
| Neon | Home and the games stood on brown, the posters were nearly black: a dark app, not a party | Posters are pink, violet and purple on near-black, washes carry colour |
| Pastel | At night the yellow wall was as bright as by day | Its own night posters |
| Material | Skin-coloured cards, moss green | Rose and plum, emerald |

Changed in `src/theme/palette.ts` only. All text stays at 4.5:1 or more, which `tests/unit/contrast.test.ts` measures for all six. Before and after, night and day: [neon](pictures/16/neon-night.jpg) ([day](pictures/16/neon-day.jpg)), [pastel](pictures/16/pastel-night.jpg) ([day](pictures/16/pastel-day.jpg)), [material](pictures/16/material-night.jpg) ([day](pictures/16/material-day.jpg)).

## Bugs on the server
Tests: `firebase/tests/audit.test.mjs`, `rules.test.mjs`, `tests/unit/audit-demo.test.ts`. Live needs the new rules, functions and index: `NEEDS-YOU.md`.

| # | What happened | Now |
|---|---|---|
| 1 | A story could name an invite-only party to everybody on Tipsy | Invite-only parties can't be named in a story |
| 2 | Nobody was told about a comment on their photo (the demo told them) | They are, once |
| 3 | One account could publish thousands of parties and bury the real ones | Ten a day, the next ones never appear |
| 4 | Ask, take back, ask again: a new message to the host each time | Once a day for each party |
| 5 | Codes for friends used up the host's 50 | Counted apart, 20 for each guest |
| 6 | A full invite-only party was "not here" for who waited for it | They see what they wait for, without the address |
| 7 | A friend's old code worked again after the guest left and came back | Only the newest code opens |
| 8 | A start moved back and forth wasn't told the last time | Every move is told |
| 9 | Closing early could bring the thank-yous a day late | The same morning |
| 10 | Who the host said no to could come in with a guest's code | The no stays. The host's own code still works |
| 11 | "Let them in after all" ignored a block | Refused |
| 12 | The door didn't buzz for who left and came back | It does |
| 13 | Stories stayed up to an hour too long on an open app | Gone on time |
| 14 | A ring left over from the night could check somebody in the day after | Only while the party is on |
| 15 | The demo let people in under the age limit, and kept news from who you blocked | Like live |
| 16 | A message delivered twice can count as two unread ones, when another came in between | **Left.** Rare, the number is right again once the chat is opened, and remembering every message costs a write each |
| 17 | A duel where the two don't agree: whoever answered second heard nothing, and the buttons came back as if the tap had failed | Both read "You two don't say the same". The duel itself remembers it (`clash`) |

"Rated 4.9" and the blue tick were on eight screens, and nothing on live ever wrote them. Both are gone; what guests say about a host is in `APP.md`, "Reviews".

## Screens that confused
Tests: `tests/flows/audit.test.tsx`.

| # | Where | Was | Now |
|---|---|---|---|
| 1 | Live mode | "15 here, 15 on the list" above "14 of 14 guests are here" | One way of counting: guests |
| 2 | Thank-you notes | "Glad you came" looked like a label and sent a message | `Answer: "Glad you came"`, with a send icon |
| 3 | Invitation I already took | "Not for me", as if it took me off the list | Only "To the party" |
| 4 | A used code | Said twice, under "It doesn't open anything" | Once, under the field |
| 5 | Dashboard | "Nights 3, Guests 31" next to a profile with 8 parties | "Past parties", "Guests so far" |
| 6 | Requests | Titled "At the door", like two other things | "Requests and guests" |
| 7 | Settings and offers | "Pings" here, "Notifications" there | "Notifications" everywhere |
| 8 | Sign-up | "Handle" | "Username" |
| 9 | Sign-up, step 2 | "Your key" over e-mail and password. A key is an invitation elsewhere | "Your sign-in" |
| 10 | A new party nobody knows | The big button opened an empty guest list | "Invite people" |
| 11 | The same | "5 of 6 places free" with nobody in | "…, one is yours" |
| 12 | Explore, last songs | "No door like that", "Use as a sign" | "No party like that", "Show it big" |
| 13 | Asking to come | The example was about a rooftop, at every party | "Hi! I'd love to come…" |
| 14 | Host's buttons beside "Live mode" | Broke into two lines | "1 request" |
| 15 | Invitation | "today at 05:15" on its own line | "Today at 05:15" |
| 16 | A party that is over, full, or said no | "This one is over" and the others looked like the main button, and did nothing | "See the photos" for who was there, plain words for the others |
| 17 | Polls and games | In Material by day nobody could see how far an answer's bar goes | Its end is a strong line |
| 18 | Switches, also under Extras | What a switch does was cut after three lines: "Only for …" | Read to the end |

## On Android, the morning after
Every new screen opened and used on the emulator, in Neon by night, Pastel by day and Material by night ([pictures](pictures/16/android.jpg)). How busy the app keeps the phone was measured over five quiet seconds, in processor cores.

| # | What was wrong | Now |
|---|---|---|
| 1 | `Beat` and `PartyLights` never stopped, also under other pages. Each frame redraws the whole page: Home took 0.95 of a core for three small bars | They move for a while each time you come to the page, then rest (`useSway`). Home 0.12, live mode 0.22. What these take while they move is the same as before |
| 2 | Demo only: somebody asked me for a duel while I was in one. The rules said no, nobody caught it, and the app stopped with an error | They are told no, and come back later. After "Start the demo city again" they come again too, which they didn't (`tests/flows/meet.test.tsx`) |
| 3 | Demo only: with a game on, every move of the others wrote the whole city (870 KB) to the phone, once a second, all night | Their moves only tell the screens (`tests/unit/demo-quiet.test.ts`) |
| 4 | What guests liked about a host: three ticks without words. `Fact` takes a whole line, and side by side its words get no width on Android | `Trait`, as made for that |
| 5 | Sent to somebody while others wait for an answer: the page went to the top, and the person was below the edge | The page goes to the person (`meet.test.tsx`) |
| 6 | The guide's six steps didn't name meeting people | They do |
