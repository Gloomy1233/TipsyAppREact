# 07 Three Songs Left

**Moment.** 02:40. Nikos has been tired since 01:30, and 19 people are in his flat. If he turns the music off, he killed the party. Across the room Marina wants to go home, but goodbye means "already?" and 20 more minutes.

**In one sentence.** The host holds one button, the room picks the last song, and anyone can slip out with a thank-you.

**Reuses.** `/event/[id]/live`, `PollCard`, `postAnnouncement`, `/notifications`, `expo-keep-awake` and the `exit` line (04), `expo-haptics`. **Needs first:** the readable light theme in live mode (step 06).

## Flow: the ending
1. **Host, `/event/[id]/live`:** "Start the ending", held for 1 second. Hidden in the first hour. A sheet asks for up to 3 last songs as plain text (saved from last time) and one line for the room, such as "Coats are in the bedroom."
2. Every open phone turns from purple to amber: **"Three songs left"**. No name on it. Below: "What should the last one be?" with the songs. One vote each, and it can be changed.
3. The host taps "Next song" when the music changes. After 6 minutes without a tap, the host's phone asks once: "Did the song change?" Tipsy never plays or controls music.
4. "Two songs left" also shows the host's line. "Last song" shows the winner, full screen.
5. After it: **"That was it. Thank you for coming."** Live mode becomes the album, and the host gets "Close the night", which sets the end time to now with `updateEvent`, so the address locks and the lift note ends too.
6. "Not yet" is there for 60 seconds after starting and takes everything back.
7. **The sign.** "Use as a sign" fills the host's phone with "3 songs left" in huge type and keeps it awake, to lean against the speaker. This is why it works when nobody else has the app.

## Flow: slip out
8. **Any guest,** always at the top of live mode: "Slip out". One tap, no question.
9. A dark screen: "You're out. Nobody was told." Then how to open the street door, if the host wrote it (`exit`, 04). Then: "Leave Maria a thank-you? She gets it at 11:00." Three starters or 120 characters. "No note" is just as big.
10. "I came back" undoes it until the end. Nothing is written to the chat or the guest list: everyone can read `mutedBy`, so it would tell them who left.
11. At 11:00 the host gets **one** entry in the inbox: "4 people left you a note". She can answer "Glad you came", and only then a direct chat opens.

## Stored
- `events/{id}/live/ending`: `songsLeft` (3 to 0), `options`, `line`, `tally`, `winnerId`, `startedAt`. Members read, hosts write.
- `events/{id}/live/ending/votes/{uid}`: `optionId`. Readable by the voter and the hosts. **The host's phone** counts and writes `tally` at most every 3 seconds, so 100 guests don't each read 100 votes. Tie: the host's first song wins. Votes are deleted a day later.
- `farewells/{event_user}`: `eventId`, `userId`, `note`, `deliverAt`: the first 11:00 at least 2 hours after the end, the same for everyone. Only the writer reads, changes and deletes it. At that time the function that runs every 5 minutes moves all of them to `events/{id}/notes/{uid}`, which hosts read. Hosts never read the original, because Firestore shows when a document was created, and that is when the guest left. Notes are deleted after 30 days.

**Permissions.** None.

## Empty, error, offline
- No songs written: no vote, just the countdown. No votes: the host's first song.
- One phone only: the sheet suggests the sign first.
- The host loses signal: the sign works on, and other phones keep the last number.
- "Slip out" works offline and shows the exit line saved on the phone. The note is sent later.

## Abuse and privacy
- Someone takes the host's phone: the 1-second hold, "Not yet", and nothing in the first hour.
- Guests get no "one more song" button. It would push the host.
- A nasty note: always signed, one per guest and party, with Report and Block on it.
- The host is never told who left or when.
- "Slip out" never asks "are you sure?" and never shows who is still there.

**Not in v1.** Connecting a music service, starting by itself, rides home, "home safe" checks.

## Demo city
Alex hosts four more live parties that began over an hour ago (`e_host_live` is too young, so there the button is hidden): ready to start, with demo guests voting once a second; two songs left with 14 votes; a tie; the last song. As guest: Settings has "Start an ending in the rooftop party" (demo only). Past parties of Alex with no note, one note, and 12 notes (one very long, one Greek, one already reported). One note by Alex that is still waiting.

## Checks
1. A short tap does nothing. A 1-second hold starts it, and the guest account sees amber.
2. Vote, change the vote, go to the last song: the right winner. A tie gives the first song.
3. "Not yet" within 60 seconds: every phone is back to normal.
4. Slip out with "No signal" on (`FEATURES.md`, rules for every feature): the exit line shows, and the note is sent after switching it off.
5. Before 11:00 the host sees nothing. Move `deliverAt` to the past in the demo: one inbox entry with all notes.
6. The sign stays on for 3 minutes. Rules: a guest can't write `ending` or read another's vote, and a host can't read `farewells`.

## As built
- "Not yet" shows for 60 seconds, while the server allows two minutes, so it never fails under the finger.
- Holding opens the sheet with the songs, and the sheet starts the ending.
- With a screen reader a normal tap is enough, because the sheet asks again.
