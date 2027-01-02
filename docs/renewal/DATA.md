# Data

One design for everything that exists and the eight features of `FEATURES.md`. Built in step 10: rules, indexes, functions, both backends, demo cases, tests. **The screens of the features are step 11.** Where a brief and this file differ, this file wins.

Types: `src/types/models.ts`. Methods: `src/services/api/types.ts` and `featureTypes.ts`. Rules: `firebase/firestore.rules`. Server: `firebase/functions/src/`.

## Rules of the design
1. The event document is public. An answer, code, name, note or address never goes there or in `eventMembers`.
2. A count, a place on the list, a code or a job is decided by a function. A phone only writes what is its own.
3. One fact, one place. Copies (names, photos, titles) are kept fresh by `onUserUpdated` and `onEventUpdated`.
4. A trigger may run twice: counters are counted again, notifications have fixed ids, pings are noted in `pings`.
5. What is only for tonight is deleted by itself. See "How long".

## Collections
"In" is host, co-host or on the guest list. "Hosts" includes co-hosts. **F**: only functions write it.

### People
| Path | Fields | Read | Write |
|---|---|---|---|
| `users/{uid}` | name, handle, photos, bio, age, stats (**F**, `welcomed` is new), settings, `searchKeys` (**F**) | Anyone signed in, one at a time, but not whoever is hidden from them. Lists: discoverable only | Own |
| `users/{uid}/private/account` | birthDate | Own | Own, once |
| `users/{uid}/private/push` | tokens (10 at most), parties, requests, messages | Own | Own |
| `users/{uid}/private/hidden` | ids: who I blocked and who blocked me | Own | **F** |
| `handles/{handle}` | userId | Everyone | Create own |
| `blocks/{by_user}` | byId, userId, copy of the person | Whoever blocked | Whoever blocked |
| `friends/{low_high}`, `notifications/{id}` | as before; five new kinds of news | Own | As before |
| `reports/{id}` | targetType (now also `note`), targetId, reason | Nobody | Create |

### Parties
| Path | Fields | Read | Write |
|---|---|---|---|
| `events/{id}` | as before, plus `keyHour {opensBefore, locksAfter}` in minutes or null, `jobs {door, music, introducer}` in minutes after the start, `jobsTaken` (**F**), `counts.checkedIn` (**F**, once it is over) | Public and private: signed in. Invite only: in | Hosts |
| `…/private/location` | exact, address, postalCode | Hosts. Guests on the list; with a key hour only after "coming", between opening and locking | Hosts |
| `…/private/entry` | bell, floor, hint, exit | Like the address | Hosts |
| `…/private/details` | plan and rules of a private party | In | Hosts |
| `…/keys/{uid}` | answer `coming`/`cant`, plusOnes, answeredAt, askedAgainAt | Own, hosts | Guest: "coming" in the key hour. Host: ask again, once |
| `eventRequests/{event_user}` | as before, plus guests (names and their codes), guestsOldEnough, job, jobGiven, seenAt, byKey, invitedBy, takenBack, left | Guest, hosts | Guest asks. Hosts mark as seen. The rest **F** |
| `eventMembers/{event_user}` | as before, plus job with its times (**F**) | In | **F**, except checking in |
| `…/records/{uid}` | came, of: to how many parties somebody who asks really came | Hosts | **F** |
| `invites/{code}` | eventId, kind, fromId, label, maxUses, usedBy, closed | Whoever made it, hosts | **F**; closing: maker, hosts |
| `…/announcements`, `…/polls`, `…/reactions` | as before | In | As before |

### The night
| Path | Fields | Read | Write |
|---|---|---|---|
| `…/private/door` | people (3 at most), watching | In | Hosts choose. Door people say "I'm watching" |
| `…/rings/{uid}` | plusOnes, knock (always null, the rules ask for the field), at, count, status, takenBy | Own, the door | Guest: from an hour before, once a minute, five times. Door: take, let in |
| `…/doorAlerts/{uid}` | by, at | Hosts | The door |
| `…/live/now` | checkedIn, newHere | In | **F** |
| `…/live/ending` | songsLeft, options, line, tally, winnerId, startedAt | In | Hosts, one step at a time |
| `…/live/game` | kind, sips, seed, round, phase, turnId, choice, tally, players (14 at most), dealerId, startedAt, roundAt | In | Anyone in opens one and sits down or gets up themselves. The dealer: next round, count. Whose turn it is: truth or dare. Ends: dealer, hosts, or anyone after 10 quiet minutes |
| `…/live/game/answers/{uid}` | round, choice, at | Own, and the dealer | Own, at the table, in this round |
| `…/live/ending/votes/{uid}` | optionId, at | Own, hosts | Own |
| `…/private/meet` | the whole room of "Meet people": who plays, who they'd like to meet, every pair | **Nobody**, not even hosts | **F** |
| `…/live/street` | lights, people who play (name, photo, lights) | In | **F** |
| `…/players/{uid}` | in, as, wish, clue, lights, lookingAt, nobody | Own | **F** |
| `…/meets/{id}` | the two, kind, text, pictures, answers, state, winner | The two | **F**; deleted when it ends early |
| `farewells/{event_user}` | note, deliverAt | Own. **Not the host:** its time says when somebody left | Own, until delivered |
| `…/notes/{uid}` | the delivered note, answeredAt | Hosts | **F**; hosts answer or delete |
| `neighbourNotes/{token}` | startsAt, endsAt, answer, mutedUntil, closed. No name, no address | Everyone with the token | Hosts |
| `…/private/owner`, `…/signals/{ten minutes}` | eventId; kind, at | Nobody; hosts | Neighbour: one signal in ten minutes, without an account |
| `…/private/neighbour`, `…/private/newcomers` | token of the note that hangs now; ids of new people | Hosts; nobody | Hosts; **F** |

Chats, messages, media, comments and stories are unchanged. Blocked people can't write to each other or see each other's profile, party or story in a list. Only functions see `pings`, `limits/{uid}` and `cleanups`.

## Which screen reads what
| Screen | Reads |
|---|---|
| Home, Explore | `events` by state and start, own requests, `private/hidden`, stories |
| Event page | the event, own request, own member row, own key, location and entry once open, members |
| Requests, "Still coming?" | requests, keys, invites of one party |
| Live, guest | `live/now`, `live/ending`, `live/game`, own vote, own ring, door, polls, announcements, wall |
| Live, door | also rings. Hosts also: doorAlerts, votes while counting, signals |
| Morning after | notes (host), own farewell (guest) |
| Lift page (web, step 11) | one `neighbourNotes` document, own signal |

## What runs on the server
| What | Where | Why there |
|---|---|---|
| Yes, no, back again, a job with the yes | `decideRequest`, `giveJob` | Places and jobs are counted in one transaction |
| Leaving, a friend who can't come | `leaveParty`, `setPlusOne` | Frees the place at once |
| Codes | `createInvite`, `lookUpInvite`, `takeKey` | Wrong tries count, places are limited |
| Meeting people | `meet` | Two phones can't be trusted with who meets whom, and nobody may see what others look for |
| Reviews | `reviewParty`, counted by the clean-up after 5 days | A host must not see a number move after one answer |
| Deleting an account | `deleteAccount` | Goes through everything the person made |
| Counters, copies, news, pings | triggers in `index.ts` | Two phones can't agree on a number |
| Party states, reminders, thank-yous at 11:00, clean-up | `eventStateTick`, every 5 minutes | Needs no phone |
| Hidden lists, search words, repeated addresses | `onBlockWritten`, `onUserUpdated`, `onAddressUpdated` | Others may not see them |

**On the phone, on purpose:** counting the song votes (the host's phone reads them once), when the address opens (rules compare the clock).

**What costs money.** Functions need the Blaze plan: it asks for a card and has a free allowance that a few hundred people should not exceed. Without functions nobody gets in, so there is no free way around that. Free beside it: rules, Firestore up to its daily allowance, Expo's push service, Hosting for the lift page. Firestore's own expiry (TTL) also needs billing and is late by up to a day, so clean-up is a list that the 5-minute job works through. Without push everything also arrives in "What's new".

## Where people are
- Nobody's position is stored on the server or shown to anybody. The phone sorts by distance itself; it sends only a band of latitudes to search in.
- A public party shows a circle, random and not computed from the address. The address opens as above. It closes for guests who leave or are taken off, and for all guests 48 hours after the end.
- A ring says "downstairs", not where. A ping has a weekday and an area, never a title or an address.
- There is no checking out, so nobody sees who went home when.

## Against spam
20 requests and 20 friend requests an hour, 20 reports a day, 10 wrong codes an hour, 10 parties a day, 50 codes a party and 20 for the friends of one guest, one message a day when somebody asks, takes it back and asks again, 10 phones a person, 5 rings a night, 1 neighbour signal in 10 minutes. Rules check the size of every text and list. App Check and checked emails need the owner: `NEEDS-YOU.md`.

## How long
Counted from the end of the party, or from calling it off. `KEPT` in `cleanup.ts`.
| After | Gone |
|---|---|
| 12 hours | Rings, alerts, door, which pings were sent |
| 24 hours | Everything in `live`, with the votes and the answers in games. The room and the players of "Meet people" |
| 48 hours | The lift note and its signals |
| 5 days | Reviews: counted, then deleted. What stays is one voice for each guest and host (`hostVoices`, nobody can read it) |
| 7 days | Jobs, who met whom |
| 30 days | Names of friends, knocks from older apps, keys, notes, codes, bell and floor, thank-yous that never arrived |
| At once | Stories after a day; everything of a deleted account, whose parties are called off |

Parties, guest lists, chats and photos stay until somebody deletes them. The hosts' address stays with the party.

## Reads
Estimated from the queries, not measured. Firestore gives 50,000 reads a day for free.
| Doing | Reads |
|---|---|
| Opening the app: profile, hidden, requests (50), chats (50), news (60), stories (50), parties (100 a page) | about 50 in a small city, 310 at most |
| A party's page | 6, and one for each guest on the list |
| A guest's evening in live mode | about 60, and one for each photo seen. Before, each guest read the list again at every check-in |
| A host's evening, 60 guests | about 400: list, answers, rings, votes |
| 100 people opening the app five times a day | 25,000 to 150,000. Above the free part: about $0.06 for 100,000 (check the price for your region) |

Dearest: a group message is read by everybody in the chat and counted for everyone (P2-32).

## Indexes
In `firebase/firestore.indexes.json`. New: `events (hostId, createdAt)`, `events (hostId, counts.checkedIn)`, `eventMembers (eventId, checkedInAt)` and `(eventId, role, checkedInAt)`, `users (settings.discoverable, searchKeys)`, `friends (requestedBy, createdAt)`, `reports (reporterId, createdAt)`. Queries inside one party sort by one field and need none. The emulators don't check indexes, so a missing one shows only on the live project.

## Decisions the briefs left open
- A guest who brings fewer friends tells the host; the places stay counted until a friend is marked "can't come".
- Codes work until the party ends, also after it began. A full party puts the guest on the waiting list.
- Votes from before "Not yet" don't count: they are older than `startedAt`.
- `keyHour: null` is a party as before: the address opens with the yes. All existing parties are like that.
- With a key hour, a guest who doesn't answer keeps the place. Only the host takes it back.
- Somebody with a changed app could read the ids of who blocked them, because their own phone has to leave those people out.

## Changing it
A new field goes into the model, `converters.ts`, the rules, both backends and the seed. `npm run test:rules` for the rules, `npm run emulators:check` for the live code. Publishing a party is near the limit of 1000 rule expressions; the fullest one is in `rules.test.mjs`. Old data: `firebase/repair.mjs`. New fields are optional when read, so nothing has to be migrated for them; only search words and profiles with an old push token or position are repaired.
