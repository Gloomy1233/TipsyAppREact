# What Tipsy becomes

Decided in step 03 (2026-12-29) from 32 ideas by four agents, scored by two judges. One brief per feature in `features/`.

**In one sentence:** Tipsy takes you from "who are you?" to inside a stranger's home, and kindly out again, and treats the host's address like a key.

Everything chosen sits on that line: ask, be let in, get the key, reach the door, find your place, leave well. The middle of the night is left alone on purpose, because a good party needs no phone.

## The features, in build order

| # | Feature | Kind | In one sentence | Why, and why here |
|---|---|---|---|---|
| 01 | [Pings](features/01-pings.md) | Basic | Your phone tells you the few things that matter, and the app says honestly when nobody has seen you yet | Approval is the best moment in the app and guests miss it today. 02, 04, 06 and 08 use its reminders and pings |
| 02 | [Key Hour](features/02-key-hour.md) | Support | The street opens on the day, once you say you're still coming, and locks again after the party | The host's two real worries: who has my address, and who is coming |
| 03 | [The Knock](features/03-the-knock.md) | **Signature** | You knock on the host's door with your own rhythm, they feel it in their hand, and a yes knocks back | Turns a form into a human moment. Nobody else could have it, because it only makes sense at a door **Taken out on 2027-01-02** |
| 04 | [At the Door](features/04-at-the-door.md) | Support | "I'm downstairs" makes the right phones buzz with your knock and your face, and shows which bell to ring | Pays off the knock at a real door. Needs 02 (open address) and 03 (rhythm) |
| 05 | [Named Keys](features/05-named-keys.md) | Basic | Invite with a code, and give each plus-one a name and a key of their own | Invite-only parties can't have guests today, and "+4" tells a host nothing |
| 06 | [Give Me a Job](features/06-give-me-a-job.md) | Support | When you ask to come you can take a small job, so you arrive with a reason to talk to people | For the guest who knows nobody. The door job uses 04 |
| 07 | [Three Songs Left](features/07-three-songs-left.md) | Support | The host holds one button, the room picks the last song, and anyone can slip out with a thank-you | Ending a party is the hardest thing a host does. Works with one phone |
| 08 | [Lift Note](features/08-lift-note.md) | Support | A note in the lift with a code, so a neighbour can say "too loud" without the app and without the police | Works with no other users. Last, because it needs a web page only the owner can publish |

**What each reuses**

| # | Already there | New |
|---|---|---|
| 01 | `notify()`, inbox, `settings.pushEnabled`, `expo-notifications` (installed, unused) | Token storage, local reminders, "seen" on a request |
| 02 | `LocationPrivacyCard`, `private/location`, requests screen | `keyHour` on the event, `events/{id}/keys/{uid}` |
| 03 | Join sheet, request card, "You're in" state, `expo-haptics` | `knock` on the request, one door component |
| 04 | `checkIn`, live mode, `private/location` | `events/{id}/rings`, `/event/[id]/door`, `expo-keep-awake` |
| 05 | Plus-ones stepper, requests screen | `invites/{code}`, two functions, names on the request, `/invite/[code]` |
| 06 | Join sheet, request card, People list | `jobs` on the event, `job` on the request |
| 07 | Live mode, `PollCard`, announcements | `events/{id}/live/ending`, `farewells`, a big-sign screen |
| 08 | Announcements, live mode | `neighbourNotes`, a static web page, `expo-print`, `expo-sharing`, a QR generator |

## Groundwork the features stand on

**Done in step 10:** storage, rules, functions, both backends and demo cases of all eight. `DATA.md` says how; where a brief differs, `DATA.md` wins. Step 11 builds the screens on `src/services/api/featureTypes.ts`.

These are fixes, not features. Steps 04 to 06 and 10 own them, and 02 is worthless without the first.

1. **The hidden address can be computed** from the public circle (`approximateLocation`, `src/utils/geo.ts`). Fix it for events that already exist too.
2. `eventMembers` is readable by every signed-in user. Limit it to members and the host.
3. Blocking a person works per event only. Make it per account, and let it cover requests, codes and rings.
4. Capacity, plus-ones and minimum age are checked nowhere on the server. Check them at approval, from a date of birth.
5. A guest can't leave after approval, a host can't remove one, and nobody can ask again after cancelling.
6. A blocked or declined guest sees "Request to join" again.
7. Live mode reads the full guest list on every phone. 150 guests cost about 22,500 reads. Share totals instead.
8. A host can't change date or place. Add both to `/event/[id]/edit`. `updateEvent` is the one place that then also updates every copy: `keyHour` (02), `invites` (05), jobs (06), `neighbourNotes` (08).
9. The host card should show true facts (parties held, guests checked in), not a rating nobody can give.

## Rules for every feature

- **Demo first.** The feature is finished only when the demo city shows every state in its brief's "Demo city" list, `npm run demo:check` covers them, and `DEMO.md` says where they are. The user asked for this explicitly.
- One person must be able to test both sides: sign in as the other person, or let the demo person answer by themselves after a few seconds. They answer only while the one who asked stays signed in; signing out cancels it, so there is time to play the other side.
- The demo lives on the phone, so airplane mode proves nothing there. The first feature that needs it adds a "No signal" switch to Settings, demo only, that makes demo writes fail and reads stop.
- No feature may need push, a web page or a second phone to be useful. Those only make it better.
- Private facts (answers, codes, names, notes) never go in the event document or in `eventMembers`.
- Asking again reuses the same request document, so for the rules it is an update. What a guest sends with a request (`knock`, `guests`, `job`) may be written whenever the request becomes `pending`.
- Never reward drinking (the party games have sips because the owner asked for drinking games: see step 14 in `PROGRESS.md` for the limits), show where someone is, count who left when, or make leaving harder.

## Left out, with the reason

**Good, for later**
- **Sealed Envelope** (a friend gets the address only if you don't check in): first in line after these eight. It hands the address to someone the host never approved, needs a web page, and would raise false alarms.
- **Leaving Now** (guests offer to bring ice on the way): could become one line in At the Door.
- **Quiet Word** (ask the host for help without speaking): it would fail silently on a locked phone without push, and here that is dangerous. Look again once 01 runs on real phones.
- **Never First** (shows when enough people are inside): needs push and many check-ins, and tells everyone when a home is nearly empty.
- **Room for Three** (a group is offered a place for a short time): the offer expires unseen without push.
- **Morning Table** (lost property the next day): photos of belongings are readable by everyone today, and "broken" puts pressure on guests.

**No**
- **Kiosk Walk** (meet other solo guests nearby first): shows strangers who is coming alone.
- **That Was Me** (say hi to someone you met): exposes the person who was approached.
- **Clink** (touch phones to connect): phones do this already, and it needs two of them.
- **Two Scouts, Late Places, First Yes, Good Word, Quiet Limits**: fit any app equally well, or need more parties than a new city has.
- **Freeze, Lantern, Blow It Out, Borrowed Phone**: fun for ten seconds, and they put a phone in the middle of the party.
- From the step's examples, **Quorum, Morning reveal, Moving party, Last call, Room temperature**: read as the level to beat, not adopted.
