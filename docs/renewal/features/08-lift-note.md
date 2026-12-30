# 08 Lift Note

**Moment.** 23:50, 4th floor in Koukaki. The music is louder than Nikos thinks. The woman on the 3rd floor doesn't have his number and won't stand at his door in a dressing gown. She waits, gets angry, and calls the police at 00:40.

**In one sentence.** A note in the lift with a code, so a neighbour can say "too loud" without the app and without the police.

**Reuses.** `/event/[id]`, `/event/[id]/live`, `postAnnouncement`, `Card`, `expo-haptics`. **Needs first:** the owner publishes one web page (`NEEDS-YOU.md`). Until then everything works inside the app through the preview.

## Flow
1. **Host, `/event/[id]`:** "Tell the neighbours" opens `/event/[id]/neighbours`. It shows the finished note, in Greek and English:
   > **Music tonight until 03:00.** Too loud? Point your camera here. It goes straight to us. No app, no name.
2. "Print", "Share as PDF", and "See it as your neighbour", which opens the same page inside the app.
3. **The neighbour** scans it. A plain page opens in their language: "A bit loud" and "Far too loud". Nothing to type, no sign-in, no cookies.
4. After a tap: "Sent at 23:52. Not seen yet."
5. **The host's live mode:** an amber card, "A neighbour, 23:52: a bit loud", with two short knocks in the hand. Guests don't see it. It also pings the hosts where push works (01): "A note from the building". Buttons: "Turning it down", "Give me 5 minutes".
6. The neighbour's page changes by itself: "Seen at 23:54. They're turning it down. It ends at 03:00."
7. "Tell the room" posts an announcement: "Voices down on the balcony for ten minutes, please." It never mentions a neighbour.
8. After the end the page says "It's over. Thank you for your patience", and the buttons are gone.

## Stored
- `neighbourNotes/{token}`, a random 20-character id: `startsAt`, `endsAt`, `answer`, `seenAt`, `mutedUntil`, `closed`. **No** host, title, floor, address or event id. Anyone with the token can `get` it without signing in. Nobody can list.
- `neighbourNotes/{token}/private/owner`: `eventId`. Nobody can read it. The rules look it up to know who the hosts are.
- `neighbourNotes/{token}/signals/{slot}`: `kind` (`bit` or `far`), `at`. The id is the number of the current 10-minute slot, so the rules alone allow 6 an hour with no server code. Within a slot, "a bit" may become "far", nothing else. Hosts read all of them. Anyone with the token can `get` one slot by its number, which is how the page knows that someone was first.
- `events/{id}/private/neighbour`: the token. Hosts only.
- All deleted 48 hours after the end.
- The page: `web/neighbour/index.html`, plain HTML and JavaScript under 50 KB. The Firebase library is bigger than that, so it calls Firestore's REST API with `fetch`, and asks again every 10 seconds while it is open. Its address is `EXPO_PUBLIC_NEIGHBOUR_URL`. `firebase.json` gets a `hosting` part, built and tested on the emulator, **not deployed**.

**Permissions.** None. New packages: `expo-print`, `expo-sharing`, and a small QR generator in plain JavaScript (check its licence and note it).

## Empty, error, offline
- `EXPO_PUBLIC_NEIGHBOUR_URL` empty, so the page isn't published: Print is off, with "The neighbour page isn't online yet", and the preview works. No code is printed that leads nowhere.
- No signals: "Quiet so far."
- The neighbour has no signal: the page says "Not sent. Try again", never a false "Sent".
- Nobody upstairs looks: it stays "Not seen yet". It never pretends.
- No printer: "Share as PDF", or show the QR on the phone to photograph.

## Abuse and privacy
- Someone taps all night: 6 an hour at most, and the host can mute for 30 minutes or close the code, which ends that note at once.
- A stranger photographs the note: they learn that there is music in this building until 03:00, which they can hear.
- The neighbour stays unknown. The host sees a time and one of two words, never a floor or a guess.
- Two neighbours in one slot: the second reads "Someone told them at 23:52."
- The web page can't open the event and doesn't say Tipsy party.

**Not in v1.** Free text, other languages, a phone number on the note, statistics about noise.

## Demo city
Parties of Alex: no note yet (`e_host_empty`), a note without signals, one signal waiting and one answered (`e_host_live`), 6 in an hour with the limit reached, muted, closed, and over (`e_house_past`). "See it as your neighbour" lets one person press both sides.

## Checks
1. Open the preview, tap "A bit loud", go to live mode: the card is there. Answer: the preview shows it.
2. A second tap in the same 10 minutes: "Someone told them." "Far too loud" after "a bit" is accepted.
3. With a test address set: the PDF has no name, floor, title or street, and the decoded QR code is that address plus the token.
4. Rules, not signed in: `get` with the token allowed, list refused, an old or future slot refused, a third kind refused.
5. After the end the buttons are gone, and the rules refuse a signal.
6. The page works at 360 px wide and with a screen reader, against the Firebase emulator.

## As built
- The token stands behind a `#` in the address, so it never reaches a server's log.
- The page takes the time from the server, because the ten minutes have to match.
- The preview says "Someone told them" where the page says "Sent" to whoever sent it.
