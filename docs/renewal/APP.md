# Tipsy: what the app is and where everything lives

Updated in step 10. Written in step 02 (2026-12-29). The **live** code runs against local emulators since step 05; the live project got this backend on 2027-01-01 (`NEEDS-YOU.md`, part 3). Screenshots: `before/` as it was, `after/` rebuilt.

Marks: **[seen]** seen on the emulator. **[tested]** reproduced offline with the installed library. **[code]** read in the code only, so step 04 must confirm it.

## What it is

**The code proves:** a phone app for parties. Hosts publish an event with a hidden address. Guests find it in a list or on a map and send a join request with an optional message and up to 5 plus-ones. The host approves or passes. Approval unlocks the address and the group chat. On the night there is a live mode with check-in, announcements, polls, emoji reactions and a photo wall. Around that: stories, friends, direct messages and an in-app inbox.

**Inferred:** it is for people in their twenties in Athens (seed data, `EUR`, fixed `Europe/Athens` timezone, 18+ as the default age) who host or attend house parties. The problem: a host wants new guests without publishing their home address, and a guest wants to know what is on tonight.

**Most valuable moment (inferred):** the approval. The host taps Approve, the guest sees "You're in", and the address and chat open. Everything else supports that moment.

## Run and look around

- Start with `EXPO_PUBLIC_USE_DEMO=1` (see `CLAUDE.md`). Without it the app uses the live project.
- "Look around first" signs in as `u_me` (Alex). On the login screen any email signs in as Alex, and `<handle>@tipsy.demo` signs in as that seed user, e.g. `maria.k@tipsy.demo` (`signIn` in `src/services/api/demoApi.ts`).
- Open any screen: `adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081/--/<route>" host.exp.exponent`
- The demo city has every state ready to open: ids, routes and people are in `DEMO.md`. The data is in `src/services/api/seed/`: `city.ts` (helpers), `people.ts`, `parties.ts`, `guests.ts`, `talk.ts`, `nights.ts`, `social.ts`, and `buildDemoCity()` in `index.ts`. `npm run demo:check` checks it.
- Live mode and event cards pulse forever, so `uiautomator dump` is slow or fails there. Tap by coordinates.

## Screens

State is for the demo backend unless it says live. "Data" names hooks from `src/hooks/` or `TipsyApi` methods.

| Route | File | Purpose | Data | State |
|---|---|---|---|---|
| `/` | `app/index.tsx` | Crossroads: look, welcome, finish sign-up or home | `authStore` | Works |
| `/welcome` | `app/(auth)/welcome.tsx` | First screen: moving photos, three steps, create, sign in, the demo city | `signInAsDemo` | Works |
| `/login` | `app/(auth)/login.tsx` | Email and password, reset by email | `signIn`, `resetPassword` | Works |
| `/register` | `app/(auth)/register.tsx` | Two steps: name, handle, birthday; then email and password | `isHandleAvailable`, `signUp` | Works: terms and privacy policy linked. No email check |
| `/finish-profile` | `app/(setup)/finish-profile.tsx` | Sign-up that was cut off halfway | `createProfile` | Works |
| `/home` | `app/(tabs)/home.tsx` | What can't wait (`NowCard`), my nights as doors, stories, parties night by night, further away if nothing is near. Who has no party yet: `FirstSteps` | `useMyNights`, `useDiscoveryEvents`, `useNotifications` | Works |
| `/explore` | `app/(tabs)/explore.tsx` | List or map; place, night and kind as chips, the rest in `FiltersSheet` | `useDiscoveryEvents`, `discoveryStore` | Works |
| `/chats` | `app/(tabs)/chats.tsx` | All, people, parties. Muted ones stay quiet | `useChats` | Works |
| `/profile` | `app/(tabs)/profile.tsx` | Me: numbers, ways into friends, requests and my parties, hosting, going | `useMyProfile`, `useHostedEvents`, `useAttendingEvents`, `useFriendships` | Works |
| `/event/new` | `app/event/new.tsx`, `src/components/create/` | 4 steps: The party, When and where, Guests, Extras (all optional, with a preview). With `?from=<id>` a past party again, filled in | `useEventDraft`, `src/utils/eventDraft.ts`, `CoverPicker` | Works, keeps a draft (one more per party hosted again) |
| `/event/[id]` | `app/event/[id]/index.tsx` | Where I stand and what to do now (`GuestJourney`, for a host `HostNext`), the address, details. The button at the bottom is that next step. A new yes opens the door over the page, once | `useEvent`, `useEventMembers`, `useMyRequestFor`, `useRequestToJoin`, `useNewYes` | Works |
| `/event/[id]/edit` | `app/event/[id]/edit.tsx` | The four hosting steps as tabs. Saves only what changed, says who will hear. Calls the party off | `useUpdateEvent`, `useCancelEvent`, `changesOf` | Works |
| `/event/[id]/requests` | `app/event/[id]/requests.tsx` | "Requests and guests": let in, pass, let in after all, block, remove, message. With a key hour the tab "In" counts heads: ask again, take the spot back. | `useEventRequests`, `useRespondToRequest`, `useEventKeys` | Works |
| `/event/[id]/live` | `app/event/[id]/live.tsx` | Tonight, wall, people, reactions, camera. Always dark (`ForceTheme`) | `useEventMembers`, `useEventMedia`, `subscribeAnnouncements`, `subscribePolls`, `checkIn` | Works |
| `/event/[id]/clips` | `app/event/[id]/clips.tsx` | The wall one by one, as large as the screen: like, comments | `useEventMedia`, `ClipPager` | Works |
| `/clips` | `app/clips.tsx` | Parties near me one by one, from Home and Explore | `useDiscoveryEvents`, `ClipPager` | Works |
| `/event/[id]/album` | `app/event/[id]/album.tsx` | All event media, upload. With `?via=<later party>` its guests may look | `useEventMedia`, `uploadMedia` | Works |
| `/event/[id]/door` | `app/event/[id]/door.tsx` | Guest: which bell, and who comes down. Host and door people: a screen that stays on and lights up | `useMyRing`, `useRings`, `useEntryInfo` | Works |
| `/event/[id]/invites` | `app/event/[id]/invites.tsx` | How codes work, friends with one tap (a code as a message), a code with its QR, and what became of them | `subscribeInvites`, `createInvite`, `closeInvite` | Works |
| `/invite`, `/invite/[code]` | `src/components/invite/InviteScreen.tsx` | "Got a code?": whose party it opens, and "Take my key" | `lookUpInvite`, `takeKey` | Works, also signed out |
| `/event/[id]/games` | `app/event/[id]/games.tsx` | Six party games, everybody on their own phone | `useGame`, `useMyAnswer`, `useCount` | Works |
| `/event/[id]/meet` | `app/event/[id]/meet.tsx` | "Meet people": sent to somebody, nine squares to find people for, duels, the house of the party, the board | `useMeet`, `useMeetMove` | Works; "comes with the next update" on a backend without it |
| `/guide` | `app/guide.tsx` | A party step by step for guests and hosts, then what every feature is for. From Settings and Home | `copy.explain` | Works |
| `/event/[id]/sign` | `app/event/[id]/sign.tsx` | "3 songs left" as large as it gets, stays on | `useEnding` | Works |
| `/event/[id]/slip-out` | `app/event/[id]/slip-out.tsx` | Guest: out without goodbyes, how to open the street door, a thank-you | `leaveFarewell`, `useEntryInfo` | Works |
| `/event/[id]/notes` | `app/event/[id]/notes.tsx` | Host: the thank-yous. Answer, report, block | `subscribeFarewellNotes` | Works |
| `/event/[id]/neighbours` | `app/event/[id]/neighbours.tsx` | Host: the note for the lift, print, PDF, pause, close | `useLiftNote` | Works; printing once the page is online |
| `/neighbour/[token]` | `app/neighbour/[token].tsx` | What the neighbour sees, for the host | `subscribeNeighbourNote`, `sendNeighbourSignal` | Works |
| `/chat/[id]` | `app/chat/[id].tsx` | Messages, replies, reactions, photos | `useChat`, `useMessages`, `useSendMessage` | Works |
| `/media/[id]` | `app/media/[id].tsx` | One photo, whole; likes, comments, report, remove (own, or on my wall) | `useEventMedia`, `useMediaComments`, `useClip` | Works; look only for guests of a later party |
| `/story/[ownerId]` | `app/story/[ownerId].tsx` | Full-screen stories, 5 s each, a video its own length. Waits for a screen reader | `useStories`, `markStoryViewed`, `useClip` | Works |
| `/story/new` | `app/story/new.tsx` | Gallery or camera, a party to go with it, post | `postStory` | Works |
| `/user/[id]` | `app/user/[id].tsx` | Someone's profile: be friends, message, report, block | `useProfile`, `useFriendshipWith`, `useBlock` | Works; blocking only where the backend has it (`backendHas`) |
| `/dashboard` | `app/dashboard.tsx` | "Your parties": who is at the door, on now, coming up, worth another round | `useHostedEvents` | Works |
| `/edit-profile` | `app/edit-profile.tsx` | Photo, name, bio, birthday (once), socials, interests | `updateProfile` | Works |
| `/friends` | `app/friends.tsx` | Friends and requests | `useFriendships` | Works |
| `/notifications` | `app/notifications.tsx` | "Notifications": today and earlier, likes together, friend requests answered on the spot | `useNotifications` (leaves out what `settings.quiet` holds) | Works |
| `/requests` | `app/requests.tsx` | "Parties you asked for": waiting, in, closed. Take back | `useMyRequests`, `getEvent` | Works |
| `/search` | `app/search.tsx` | People and events | `useUserSearch`, `useDiscoveryEvents` | Works; on live, people match by handle only |
| `/look` | `app/look.tsx` | Pastel or neon, day or night, at the first start | `ThemeProvider` | Works |
| `/settings` | `app/settings.tsx` | Look, who can find me, what I hear about, what pings my phone, where I am, blocked people, demo reset, sign out, delete account | `updateProfile`, `ThemeProvider`, `locationStore`, `authStore` | Works; deleting only where the backend has it. The push switch comes with push |
| `/blocked` | `app/blocked.tsx` | People I blocked | `useBlocked`, `useBlock` | |

Layouts: `app/_layout.tsx` (fonts, storage, providers, root stack **with a guard per group: list every new route there**), `app/(auth)/_layout.tsx`, `app/(setup)/_layout.tsx`, `app/(tabs)/_layout.tsx` (custom tab bar, center + opens `/event/new`).

## Flows

**1. Launch and sign-in**
1. `app/_layout.tsx` loads fonts and local storage, seeds the demo data, starts `authStore`. After 12 s it shows the app anyway.
2. `getApi()` in `src/services/api/index.ts` picks the backend: demo if `EXPO_PUBLIC_USE_DEMO=1`, if Firebase isn't configured (it always is, the values are hardcoded), or if the user chose the demo city.
3. `app/index.tsx` redirects. When an account or a guard changes, everything behind it closes. The location is asked for only on a tap in `PlaceSheet`, where a city can be named instead.

**2. Guest joins a party (the core)**
1. Home or Explore: `listDiscoveryEvents(coords, filters)`. The server chooses by distance and time, the rest is `src/utils/eventFilters.ts`, shared by both backends.
2. `/event/[id]`: details, `src/components/events/LocationPrivacyCard.tsx`, a circle on the map, "Request to join". `LocationPrivacyCard` moves to the top once asked.
3. The sheet calls `requestToJoin`, which writes `eventRequests/{eventId}_{userId}` as `pending`. On live, `onRequestWritten` counts it and notifies the host. An age limit needs a birthday on the profile. The first time, the sheet then asks "Want to know when Maria answers?". Until the answer, the party says whether the host has seen the request (`seenAt`, written after a card was on the host's screen for a second).
4. The host approves in `/event/[id]/requests`. On live this is the callable `decideRequest`: one transaction that knows the places left, and also undoes an approval (Remove) or a no ("Let in after all").
5. The guest's realtime listeners update: "You're in", exact address with Directions and Copy, chat button.

**3. Host creates a party**
1. The + button opens the wizard. `stepProblem` says what is missing. Everything in Extras can stay empty.
2. Where: address search or dragging the pin fills in the fields through Nominatim.
3. `createEvent` writes, in one batch, the public event (random approximate location only), `private/location`, for a private party `private/details`, the host's member row and the group chat.

**4. The night**
1. An event is live when the time says so: `deriveEventState` in `src/utils/eventState.ts`. The stored status is meant to be changed by the `eventStateTick` function.
2. `/event/[id]/live`: check in, read announcements, vote (`src/components/live/PollCard.tsx`), send reactions (`src/components/live/LiveReactions.tsx`), add photos to the wall.
3. The host also gets Announce and New poll. Afterwards the album stays.

**5. Chat**
1. Event chats open on approval. A DM opens from a profile, the friends list or a request (`ensureDmChat`, id `dm_{low}_{high}`).
2. `src/components/chat/ChatComposer.tsx` sends, `src/components/chat/MessageBubble.tsx` renders, long press gives reactions and reply. In the demo, DMs answer by themselves.

**6. Pings**
1. `src/services/notifications.ts` is the only file that touches `expo-notifications`, and only its inner modules: importing the package itself logs an error in Expo Go on Android.
2. `src/store/pingStore.ts` knows whether this phone may ping and registers its token (`addPushToken`). It asks once as a guest (`JoinSheet`), once as a host (`HostPingOffer`, after publishing), once in Chats (`ChatPingOffer`), and in Settings. When registering fails, `trouble` holds the reason and Settings shows it with a way to try again. Android can't tell "never asked" from "refused once", so a refusal is stored on the phone.
3. `usePings()`, once in `app/_layout.tsx`: sets and removes the 2-hour reminders (`start:<eventId>`, chosen by `plannedReminders`) and the ones for a key that opens (`key:<eventId>`, `plannedKeys`), opens the screen of a tapped ping (`routeOf`, from ids only), and keeps quiet about the screen that is already open.
4. Signing out removes the token first. Without a signal it is refused, or the next person on the phone would get the pings.

### Where somebody stands
What a guest does next is decided in one place, `stageOf` in `src/utils/journey.ts`: ask, waiting, early, confirm, loading, ready, near, told, fetched, here. `useJourney` keeps it moving with the clock and the bell. The card (`src/components/journey/`), the bottom button and the address card all follow it.
- `mostUrgent` in `NowCard.tsx` does the same across all my parties, for Home.
- `src/components/shell/HeadsUp.tsx`: `DoorBar` is the line above every page when somebody is downstairs at a party of mine. `HeadsUp` drops in what is new while the app is open. A browser gets no pings, so this is all it has.
- `firstTimeFelt` in `useDoor.ts` lets a ring buzz once in the whole app.

### What a party does without
`event.off` lists what the host switched off: `meet`, `wall`, `games`, `bell` (`src/utils/extras.ts`, ask with `hasExtra(event, "bell")`). Nothing off: the field isn't there on Firestore. The rules refuse photos where the wall is off.

### Long lists
`useFolds(first)` shows the first few of each part and a button for the rest; `ShowMore` does it for a plain list. One more than the limit is simply shown.

### Key Hour
`event.keyHour` null: the address opens with the host's yes. Otherwise it opens on the day, after "I'm coming", and closes after the party (`src/utils/night.ts`).
1. `useGuestKey(event, membership)` in `src/hooks/useKeys.ts` gives the `stage` of a guest's key. `LocationPrivacyCard` turns it into door and words, `GuestKeyPanel` into the question and "I can't make it". Every guest has that way out, also without a key hour.
2. A yes: `confirmComing`, the server agrees, the key turns (`TURN_MS`), then the address shows. The phone's clock only ever takes the address away. Said offline, the yes waits on the phone (`src/store/answerStore.ts`), also when the app is closed. The open page sends it, or else `useWaitingYes` in `app/_layout.tsx`.
3. The host: `countHeads(requests, keys)` makes the groups. Home says "Still coming?" through `useUnanswered`.
4. The wizard: `AddressChoice`, `addressOpens` and `openAddress` in `eventDraft.ts`. `demoSignal.ts` is "No signal" for the demo.

### The yes
`useNewYes(request, ready)` (`src/hooks/useNewYes.ts`) decides, `YesDoor` lies over the event page, once. `src/services/yesSeen.ts` remembers which yes was seen, on the phone.

The knock, a rhythm with a request, is gone from the app since 2027-01-02. **The rules still know it:** a ring must carry the field, so `ringDoor` writes `knock: null`. `converters.ts` reads past old ones, and the functions still delete them after 30 days.

### At the Door
`src/hooks/useDoor.ts` holds all of it.
1. The host writes bell, floor, hint and exit in the wizard (`EntryFields`), later with `EntrySheet`, which saves on its own.
2. The guest: `Doorstep` in the address card says which bell. "I'm downstairs" is the page's main button and opens `/event/[id]/door?ring=1`, which rings once. `useEntryInfo` keeps the bell on the phone until the address locks.
3. The door: `DoorBar` on every page, `RingCards` in live mode and on the door screen, `Arrivals` for who has come. `useRings` also says "I'm watching" every two minutes while it is on the screen.
4. Up to 3 guests get the door on `/event/[id]/requests`, tab "In".

### Named Keys
On the screen they are "codes". "Key" is only the name in the code.
1. The host: `/event/[id]/invites` makes, shares and closes codes. `CodeCard` shows one with its QR (`qrPath`), `FriendInvites` sends one as a message. `shareText` copies where a browser can't share. An invite-only party opens it right after publishing.
2. The guest who asks: `JoinSheet` has a first name for each friend, and a switch where there is an age limit. Once in, `YourPeople` on the party's page sends one of them a key or says they can't come.
3. Whoever has a code: `InviteScreen`, typed at `/invite` or linked as `/invite/[code]`. **These two routes have no guard**: without an account the code is kept (`waitingCode`) and `useWaitingCode` opens it after signing up.
4. `src/utils/invite.ts` writes the shared text. It must never hold the street: there is a test.

### Give Me a Job
1. The host offers up to three jobs: `JobsQuestion` in the Guests step. `latestJob` in `eventDraft.ts` keeps them before midnight and inside the party, `jobsOf` drops them for paid ones.
2. The guest picks one in `JoinSheet` (`JobPicker`), or later on the party's page (`MyJob`).
3. The host's card in `/event/[id]/requests` has a switch for the job. The door is off until the host switches it on.
4. On the night: a tag in `WhoIsHere`, the rings for whoever has the door (`useIsOnDoor`), one line for the introducer, and `plannedJobs` reminds ten minutes before.
5. `src/store/laterStore.ts` and `useSendLater` keep what was said without a signal, here "I can't do it".

### Three Songs Left
1. The ending is `EndingPanel`, on top of "Tonight" in live mode, for everyone. The host starts it with `HoldButton` and `EndingSheet`, an hour into the party at the earliest.
2. The host's phone counts: `useSongVotes`, `tallyOf`, and `winnerOf` when the last song begins. Guests only see their own vote.
3. `/event/[id]/sign` fills the host's phone. "End the party" ends it, also without the three songs, and live mode turns into the album.
4. `/event/[id]/slip-out`: the way out, and a note. Without a signal it waits in `laterStore`.
5. `/event/[id]/notes`: the host reads them the morning after. Only "Glad you came" opens a chat.

### Party games
1. `GameBanner` in live mode, "Tonight", opens `/event/[id]/games`. Nothing on: `GameShelf`, six games. Something on: the table.
2. One document, `events/{id}/live/game`: kind, sips or points, seed, round, phase, whose turn, players, dealer. Cards are decks in `src/copy/decks.en.ts`; every phone works out the same card from seed and round (`src/utils/games.ts`), so no text travels.
3. Whoever opens the table deals. Only the dealer's phone goes on and counts. If the dealer gets up, the next player deals. After ten quiet minutes anyone may clear the table.
4. Truth or dare: the bottle picks, and they choose. Never have I ever, most likely to, would you rather: everybody answers in secret, then the count. Kings: a pack of 52, one rule per rank. Hot phone: one phone goes round and goes off after 10 to 28 seconds.
5. "Take one" is a point or a sip. Passing is free. With sips every sixth round is water first.

### Meet people
Why it is there: `WHY-TIPSY.md`. One page, `/event/[id]/meet`, for everybody checked in and over 18 who says yes to it. `MeetBanner` in live mode leads there.
1. **One engine**, `src/utils/meetRoom.ts`: a room, an action, a new room. It knows no time, no network and no chance of its own. The demo runs it, and the server runs a copy, `firebase/functions/src/meetRoom.ts`. **Change one, copy it over the other:** `tests/unit/meet-room.test.ts` compares them word by word.
2. Joining (`JoinMeet`): who I am, who I'd like to meet, a clue to find me. The first two are never shown to anybody, not even the host.
3. **Meet**: "Go and talk to Zoe" and a small thing to do. Each phone shows a picture, and both tap the one on the other phone. Never the same two twice, friends last, blocked people never.
4. **Find** (`Squares`): nine "somebody who …". They say "That's me" or "Not me". **Duel** (`Duels`): one minute, both say who won.
5. Each of the three lights one window for the same two people, once. Twelve windows are a house (`House`). The board shows the top five of tonight.
6. Skipped, stopped, blocked, left the party: the card is gone for both, and nobody is told. `PersonMenu` has report, block and the host.
7. Afterwards `WhoIMet` on the party's page: the people I met, for a week.

Words for it are in `src/copy/meet.en.ts`, part of `copy`, like the decks. **Nothing in a deck may push people to drink, touch or embarrass somebody.**

### Reviews
1. After a party `ReviewCard` asks once: "Would you go to another party of Maria's?", and what was good. Who may is in `canReview` (`src/utils/reviews.ts`): checked in, no host, not a friend from before, for five days.
2. The server counts all of a party's answers at once, five days after the end, and only from five on, so no host can tell who said what (`firebase/functions/src/reviews.ts`). One voice for each guest and host, for ever, the newest one. Accounts younger than three days don't count.
3. `users.hostScore` shows as "79 of 87 would come again" (`HostScoreCard`, `hostLine`). Before five voices: "New host", or how many parties.
4. Guests have no score. A host sees "Came to 6 of 7 parties" beside a request, from three parties on, and only from parties where people really checked in.
5. `stats.rating` and `isVerified` are still in the data, because the rules ask for them. Nothing shows them.

### Lift Note
1. The host: `/event/[id]/neighbours` makes the note (`LiftPaper`), prints it or shares it as a PDF. `src/utils/liftNote.ts` writes the page, the QR code and the address behind it.
2. The neighbour: `web/neighbour/index.html`, one plain page that talks to Firestore over REST. `/neighbour/[token]` shows the same to the host inside the app, and `neighbourView` decides for it. **Change one, change the other.**
3. The host's answer: `NeighbourCard` in live mode.
4. `EXPO_PUBLIC_NEIGHBOUR_URL` empty: nothing is printed. `firebase/tests/page.test.mjs` runs the page's own script against the rules.

## Data

**The whole design, with the eight new features, is in `DATA.md`.** The table below is what the screens of today use.

Types: `src/types/models.ts`. Rules: `firebase/firestore.rules`. Client code: `src/services/api/firebaseApi.ts`. Functions: `firebase/functions/src/index.ts`. The demo keeps the same shapes in one object in local storage. It rebuilds itself about 10 hours after it was made, or when `SEED_VERSION` changes, and keeps what was created in the app.

| Collection | Main fields | Read | Client write | Used by |
|---|---|---|---|---|
| `users/{uid}` | handle, displayName, bio, avatar and cover, role, age, interests, socialLinks, isVerified, stats, settings | One at a time: any signed-in user. Lists: only the discoverable, 30 at most | Own, except handle, isVerified, stats | Profile, user, search |
| `users/{uid}/private/account` | birthDate | Own | Own, once | Age limits |
| `handles/{handle}` | userId | Everyone | Create own | Register |
| `events/{id}` | host snapshot, title, description, category, coverUrl, coverVideoUrl, startsAt, endsAt, capacity, counts, minAge, rules, amenities, music, dressCode, entry, visibility, status, location.approx, city, coHostIds, isFeatured, `previous` (the party it follows), `albumOpenTo` (later parties whose guests may see the album) | Signed in if public or private; otherwise host or member | Host, except counts, hostId, previous and albumOpenTo | Home, explore, event |
| `events/{id}/private/location` | exact, address, postalCode | Host, member | Host | Event details |
| `events/{id}/private/details` | description, rules, playlistUrl, dressCode of a **private** party | Host, member | Host | Event details |
| `events/{id}/announcements` | text, pinned | Host, member | Host | Live |
| `events/{id}/polls` | question, options with votes, votedBy | Host, member | Only your own vote | Live |
| `events/{id}/reactions` | emoji, userId | Host, member | Members create | Live |
| `eventRequests/{event_user}` | user snapshot, message, plusOnes, status | Guest, host | Guest creates or cancels. Deciding: only `decideRequest` | Requests |
| `eventMembers/{event_user}` | role, user snapshot, checkedInAt | Own rows; those of a party you are in. Outsiders get `guestPreview` on the event | Host's own row, own check-in while live | Event, live, profile |
| `chats/{id}` | type, participants, lastMessage, unread, typing, mutedBy | Participants | typing, unread, mutedBy, updatedAt | Chats |
| `chats/{id}/messages` | text, mediaUrl, replyTo, reactions, readBy | Participants | Create own, reactions, readBy | Chat |
| `media/{id}` and `/comments` | url, kind, caption, likedBy, counts | Members, comments too | Members create, like; owner edits caption | Wall, album, viewer |
| `stories/{id}` | url, kind, eventId, expiresAt, viewedBy | **Any signed-in user** | Own; others only add themselves to viewedBy | Story rail, viewer |
| `friends/{low_high}` | userIds, requestedBy, status, users | Both people | Request, accept, remove | Friends |
| `notifications/{id}` | type, title, body, data, read | Own | `read` only | Inbox |
| `reports/{id}` | targetType, targetId, reason | Nobody | Create | Flag buttons |

- **Storage** (`firebase/storage.rules`): `users/`, `eventCovers/`, `media/`, `stories/`, `chatMedia/`. Only the people a photo is for can read it, nobody can list or replace. `src/services/firebase/upload.ts` makes every photo again at 1600 px at most (avatars 512, thumbnails 400), which also drops its location. Videos keep their size; `src/utils/videoPlace.ts` blanks the place in a copy before it is sent, and a file it can't check is refused. Cover videos: 20 s and 50 MB at most.
- **Hosting again:** `createEvent` writes `previous`. `onEventCreated` then opens the old album (`albumOpenTo`, by the server only) and tells last time's guests (`hostedAgain`), except for invite-only.
- **Rules have a budget:** 1000 expressions for one write, and publishing is five documents in one write. Look things up once with `let`. The fullest party is in `rules.test.mjs`: keep it full when you add a field.
- **Functions:** triggers in `index.ts`, what they do in `logic.ts`, `guests.ts`, `night.ts`, `invites.ts`, `pings.ts`, `safety.ts`, `cleanup.ts` (tested). The new ones: `DATA.md`. `decideRequest`, `onRequestWritten`, `onMemberWritten`, `onMessageCreated`, `onEventCreated`, `onEventUpdated`, `eventStateTick` (every 5 min), `onAnnouncementCreated`, `onMediaCreated`, `onMediaDeleted`, `onMediaLiked`, `onCommentWritten`, `onStoryDeleted`, `purgeExpiredStories` (hourly), `onUserUpdated`, `onFriendRequestCreated`, `onFriendAccepted`. A trigger can run twice, so counters are counted again and notifications have fixed ids.
- **Old data:** `firebase/repair.mjs` (`functions/src/repair.ts`), run by hand once. See `NEEDS-YOU.md`.
- **Copied fields:** events, requests, members, chats and friends carry copies of names and photos. `onUserUpdated` and `onEventUpdated` keep them current.
- **On the device** (`src/services/storage.ts`, AsyncStorage): theme, look, demo session, last location or chosen place, filters (not the night), the yeses whose door has opened, demo data, backend choice.

## Structure

- **Backend contract:** `src/services/api/types.ts` (`TipsyApi`), implemented by `demoApi.ts` and `firebaseApi.ts`. Firebase starts in `src/services/firebase/app.ts`, with keys in `src/services/firebase/config.ts`. Lint refuses Firebase imports outside `src/services/`.
- **Reading documents:** `src/services/firebase/converters.ts` has one zod model per type in `models.ts`. `readDoc` and `readDocs` check a document, convert all times to epoch ms and fill in decorative fields. A document without its essentials is reported and skipped. Add new fields there too, or they are dropped.
- **Errors:** `reportError(error, where)` in `src/services/errors.ts` is the only place. It writes to the device log and sends nothing anywhere. It gets uncaught errors, failed queries and mutations, refused listeners and malformed documents. `src/components/ErrorBoundary.tsx` shows a crashed screen as "Well, that killed the vibe" with Try again and Go back; every navigator uses it through `screenLayout`, and `AppErrorScreen` is the last resort in `app/_layout.tsx`.
- **State:** zustand in `src/store/` (`authStore`, `locationStore`, `discoveryStore`, `pingStore`). React Query for one-off reads. `src/hooks/useSubscription.ts` for listeners; it gives `error` and `retry`. On live a first "nothing" counts only from the server (`src/services/firebase/firstAnswer.ts`); without a signal it says "No signal" after 1.5 seconds, with "Try again" (`Waiting` does the same for a part of a page). `OfflineBanner` stands above the pages and pushes them down.
- **Hooks:** `useEvents.ts`, `useChats.ts`, `useSocial.ts` (profiles, friends, inbox, stories, media), `useAction.ts` (**every button that calls the backend**: one at a time, says when it fails; `until` frees it as soon as the change shows, for a button that is needed again at once), `useUploads.ts` (photos in the background, retry), `useEventDraft.ts`, `useOpenChat.ts`, `useMediaPicker.ts`, `useNow.ts`, `useCountdown.ts`, `useOnline.ts`, `useKeyboardHeight.ts`, `useMyNights.ts`, `usePings.ts` (settings, offers, `useMarkSeen`), `usePull.ts` (pull to refresh).
- **Between screens and backend:** `guard.ts` refuses writes without a signal instead of letting them hang, `checks.ts` holds what both backends refuse (full, too young, over), `queryClient.ts` connects React Query to the network and the app's state.
- **Navigation:** Expo Router with typed routes, scheme `tipsy`. `goBack()` (`src/utils/goBack.ts`) instead of `router.back()`: a screen opened from a link has nothing behind it.
- **Styling:** NativeWind classes on CSS variables. **Read `DESIGN.md` before drawing anything.** Colors in `src/theme/palette.ts` (pastel and neon, each day and night), names in `tailwind.config.js`, movement in `src/theme/motion.ts`, switching in `src/theme/ThemeProvider.tsx`. Fonts: Sofia Sans Extra Condensed for titles, Commissioner for text.
- **Doors and icons:** `src/components/door/` (`Door` with its four states, `NameKey`, the key with a name on it, `PartyDoor` with a photo in it, only on the welcome screen, and `YesDoor`, the door that opens once). `<Icon name>` in `src/components/icons/`; `glyphs.ts` is written by `scripts/make-icons.cjs` (`npm run icons`), the only place that uses Lucide.
- **Words:** everything people read is in `src/copy/en.ts`, by screen or component; `common` is for what several share. `copy.party.guestList`, or a function where a name or number goes in. The lint refuses text written into a screen. Not in there: demo content, the dress codes (stored with a party) and the texts of notifications, which the Cloud Functions write and `demoApi.ts` and `demoPings.ts` repeat.
- **In a browser:** the same code, with `.web.ts(x)` files beside what only phones have. Widths, menus, how to run it and what is open: `WEB.md`. `src/components/shell/` (`Page`, `SideNav`), `src/hooks/useFrame.tsx`.
- **Gallery:** route `gallery` (`src/dev/Gallery.tsx`), every component by day and night. Development only: `__DEV__` keeps it and its route out of a release bundle.
- **Shared components** (`src/components/ui/`): AnimatedPressable (base of every tap), AppText, Avatar and AvatarGroup, Badge, Button, Card, Chip, Dialog (one question), Menu (the three dots), RowGroup (rows in one box), DistanceSlider, EmptyState, Fact and Trait (plain facts), FieldNote, Header, IconButton, Input, ListRow, Loader, Screen, SegmentedControl, Sheet, Skeleton, Stepper, TabBar, Toast, BirthDateField, PickField (opens a picker), LongText (cut, with "Read more"), StepBar, BottomBar, SectionHeading, Problem (error with retry), KeyboardSpace (**frame of every screen with a text field**). `isStatus` keeps a disabled button readable when it says how things are.
- **Feature components:** `events/` (EventCard, EventRow, EventStateBadge, PartyMap, JoinSheet, AddressSearchField, FiltersSheet, MyNights, LocationPrivacyCard with GuestKeyPanel, HeadCount), `live/` (TonightFeed, WhoIsHere, PollCard, HostSheets, LiveReactions), `chat/` (MessageBubble, MessageMenu, ChatComposer, ChatFace), `media/MediaGrid.tsx`, `social/` (StoryRail, UserRow, ProfileParts, ReportSheet), `create/` (the hosting steps), `places/` (PlaceSheet, LocationNotice), `pings/` (SeenLine, HostPingOffer, PingRows, TestPing), `auth/ResetSheet.tsx`, `maps/OsmMap.tsx` with its page in `maps/mapPage.ts`, which draws and clusters everything.
- **Fixed lists:** `src/constants/events.ts` (12 categories, 15 amenities, 12 genres, reactions, distances, dress codes).
- **Helpers:** `src/utils/` (`geo.ts`, `geocoding.ts`, `datetime.ts` (a party's times are on the party's clock; don't use dayjs' timezone plugin, it is wrong on Android), `eventDraft.ts`, `eventFilters.ts`, `when.ts` (tonight, tomorrow, weekend), `directions.ts`, `age.ts`, `eventState.ts`, `format.ts`, `mediaUrl.ts`).
- **Native modules in use:** WebView, location, image picker, date picker, haptics, clipboard, gradient, SVG, reanimated, FlashList, expo-image. All run in Expo Go.
- **Builds:** `app.json`, `app.config.js` (adds `google-services.json` if it is there), `eas.json` (development, preview, production, all on the live backend). Id `app.tipsy.mobile`. `android/` is generated by `expo prebuild` and not kept: change it through `app.json` or `plugins/`.
- **A release here:** `npm run release:build`, then `npm run release:check` looks for development code, emulator settings, keys and permissions that don't belong. Every new permission needs a line in `docs/release/play-forms.md`.
- **Where the phone is, roughly:** the Android app may only ask for the approximate location (Google wants a declaration for more). So `locationStore.atTheDoor` says whether a position is good enough for a pin. If not, "It's where I am now" moves the map and asks for a tap.
- **Web pages:** `web/`, published by Firebase Hosting. `src/constants/links.ts` has their addresses. Whatever the app starts to collect goes into `web/privacy/` and `docs/release/play-forms.md` too.

## Checks

`npm run check` runs all of these at once, in about a minute. GitHub runs it on every push (`.github/workflows/check.yml`).

| Part | Where | Covers |
|---|---|---|
| Types | `tsconfig.json`, `firebase/functions/tsconfig.json` | App, tests and Cloud Functions |
| Lint | `eslint.config.js` | Expo's rules, no `any`, no Firebase outside `src/services/`. Warnings fail |
| Flows | `tests/flows/` | The real screens on the demo backend: sign-in, asking and approving, creating a party, the night, chat, looking around, crashes |
| Units | `tests/unit/` | Party states, limits, distances, dates, prices, errors, document converters, color contrast in both looks and themes, the place in videos |
| Demo city | `scripts/check-demo.cjs` | Every state exists |
| Seeds | `tests/unit/emulator-seed.test.ts` | The demo city as Firestore documents: the live backend can read each one, and no address is public |
| Rules | `firebase/tests/rules.test.mjs`, `features.test.mjs` | Firestore and Storage rules on local emulators, allowed and refused. Needs Java 11 or newer; the runner finds it |
| Server | `firebase/tests/functions.test.mjs`, `features.test.mjs` | What the functions and the repair do. Runs with the rules |

- In flow tests, `openApp(route, handle)` from `tests/app.tsx` opens the app as someone from `DEMO.md`. Time is faked: use `findBy…` to wait.
- A known hole in the rules is written `hole("P0-1", …)`. The run fails once it is fixed, until you turn it into a normal test.
- **Live code on local emulators:** `npm run emulators` fills them with the demo city and starts them (a minute or two). Then start the app with `EXPO_PUBLIC_EMULATOR_HOST=127.0.0.1` and without `EXPO_PUBLIC_USE_DEMO`, and on an Android emulator run `adb reverse` for 9099, 8080, 9199 and 5001. Sign in as `<handle>@tipsy.demo`, password `tipsy-demo`. The project id `demo-tipsy` can't reach the live one, and the script refuses anything but this computer.
- **`npm run emulators:check`** (stop the emulators first) runs `firebaseApi` itself as different people, with rules and functions: lists, key, codes, door, songs, thank-yous, neighbours, meeting people, reviews, blocking, deleting an account. Several minutes, so it isn't part of `npm run check`. Run it after changing `src/services/api/firebase*.ts`, the rules or the functions.
- Not covered: uploads, the scheduled job in the emulators, iOS, and how anything looks. The emulators don't enforce indexes.

## Outside services

| Service | Where | Limits and terms (checked 2026-12-29) |
|---|---|---|
| OpenFreeMap tiles and dark style | `src/components/maps/mapPage.ts` | Free, no key, no promised uptime. The credit must stay visible; `OsmMap` draws it as text |
| MapLibre GL | Same file, loaded from a public server | With integrity hashes, so a changed file is refused. Needs the network |
| Nominatim (addresses) | `src/utils/geocoding.ts` | At most 1 request a second for the whole app, and search-as-you-type is forbidden. So the app searches on a button |
| Firebase Auth, Firestore, Storage, Functions | `src/services/firebase/`, `firebase/` | Email and password only. Functions need the paid Blaze plan |
| Expo push | `firebase/functions/src/pings.ts` sends, `src/services/notifications.ts` registers | Free. Not in Expo Go on Android: there only reminders set on the phone work. Needs a development build and Firebase credentials (`NEEDS-YOU.md`) |
| Unsplash | Welcome photo, seed images | Hotlinked, so the first screen needs the network |

No analytics, crash reporting, payments, or Google or Apple sign-in.

## Promised but missing

**The interface offers it, but it does nothing**
- Invite-only: no longer offered when hosting, until invites exist. Old drafts and parties keep it.
- "Discoverable" and "Allow friend requests" work since step 06. Push has its own three switches since feature 01.
- (Fixed in step 09: social links, photos in a chat, muted chats, report reasons, changing date, place, price and access of a party.)
- Followers and rating stay at zero on live: no rating or following exists.
- (Fixed in step 06: private details, public addresses, age limits, the friends filter was removed.)
- Paid entry: a price label only. The form says so.
- Report asks for a reason. Nobody reviews reports.
- Interests and the host/guest role: never used.

**In the code, but no screen uses it**
- Fields and types: drafts, co-hosts (no way to add one), maxAge, gallery, interested, pinning an announcement (only shown if already pinned), text on wall photos, following, video messages.
- Installed but not imported, kept for planned work: `expo-secure-store` (P2-48).

## What the app will need

Ordered by how much it hurts a real user.

1. **Trust and safety:** someone to read the reports, email check.
2. (Done in step 06: the map and address search.)
3. (Done in feature 01: pings. They need a real build to arrive from the server.)
4. **Invites and sharing.** The server has codes (step 10), the screens are feature 05.
5. **Account basics:** email check, terms and privacy policy, Google and Apple sign-in.
6. (Done in step 06: profile saving, photos, comments, long chats, event status.)
7. **Host tools:** change date and place, guest list, waitlist, capacity that holds, entry check at the door, co-hosts, drafts, repeat an event.
8. **Guest tools:** add to calendar, saved events.
9. **Interface:** readable light theme in live mode, error and offline states, visible disabled buttons, accessibility labels (there are none in the app), video playback.
10. **Backend health:** server-side search and distance, smaller images, copied names kept fresh, storage cleanup, crash reporting.

## First-time user notes [seen]

Before step 06. The map, location, live mode and keyboard notes are fixed.

- Every map (Explore, event, create) shows "API KEY REQUIRED" tiles. `before/explore-map.jpg`
- "Maybe later" on location is followed at once by the system location prompt, because Home asks again each time it opens.
- Live mode in the light theme: announcements and "Party group chat" are white on white. `before/live-feed.jpg`
- Disabled buttons look enabled, so "Continue" in the wizard and "Share story" seem broken. No message says what is missing.
- In a chat, the keyboard covers half of the input. `before/chat-typing.jpg`
- Unread notifications sit on solid purple with faint grey dates. `before/notifications.jpg`
- The category tag on covers is purple on a dark photo and hard to read. `before/explore-list.jpg`
- An event that doesn't exist shows an empty loading screen forever, with no back button. `before/event-missing.jpg`
- Input borders stay highlighted after leaving a field.
- The new-story screen opens the photo picker before it is visible.
- The Android back button leaves the create wizard and loses everything typed.
- The wizard fills the public area label with an official district name in Greek ("1η Κοινότητα Αθηνών"), whatever the app language.
- "46 going" counts plus-ones, but the People list shows fewer names, with no hint why.
- Home shows the same events under Featured and Happening soon.
- Speed was not judged: the emulator itself was slow.

## Problems noticed

**Checked in step 04. `ISSUES.md` replaces this list;** it is kept only as a record.

*Privacy and safety*
- **[tested]** The hidden address can be computed exactly from public event data: `approximateLocation` in `src/utils/geo.ts` shifts it by a fixed distance in a direction derived from the event id. Existing events are affected too.
- Any signed-in user can read all of `users` (age, push tokens, last location), all stories, all media comments and all stored files.
- Participants can change each other's `unread`; members can rewrite poll votes and `viewedBy`.
- Nothing on the server checks capacity, plus-ones or age at approval.

*Fails on the live backend only*
- **[tested]** Saving a profile throws unless Instagram, TikTok and Spotify are all filled in: `app/edit-profile.tsx` sends `undefined`, which Firestore refuses.
- The profile photo is saved as a path on the phone and never uploaded (`updateProfile` in `firebaseApi.ts`). `Avatar` ignores such paths, so even the owner sees initials.
- **[tested]** `lastMessage.at` and `typing.*` stay Firestore timestamps, so chat list times read "Invalid Date" and "is typing" never shows (`snapToModel` converts top-level fields only).
- Messages load oldest first with a limit of 200, so message 201 never appears.
- A photo comment is saved, but the `commentCount` update is refused by the rules, so the app reports failure and a retry duplicates it.
- After cancelling or being declined, a guest can't ask again: the rules refuse the overwrite.
- `eventStateTick` queries status with `startsAt` or `endsAt`, and `firebase/firestore.indexes.json` has neither index. If it fails, nothing goes live or ends, there are no reminders, and ended parties stay in discovery and use up its limit of 80.
- Nothing sets `isFeatured`, so Home shows an empty Featured heading.
- `stats.hosted` never grows. `attended` grows at approval, not at check-in. `counts.media` never drops. Deleting media leaves the file.

*Found in step 03 with the new demo data*
- A blocked or declined guest sees "Request to join" again **[seen]**. In the demo a new request overwrites the block.
- A party that is live and full still offers "Request to join"; an upcoming full one says "Event is full" **[seen]**.
- `plusOnes` is not copied from the request to `eventMembers` on live **[code]**.
- Parties where you are co-host appear nowhere on Profile **[code]**.
- `PollCard` ignores `closesAt`, so a closed poll still takes votes **[code]**.
- Video messages in a chat show no video **[code]**. A chat without messages is a blank screen **[seen]**.
- Home renders every upcoming party without a virtualized list **[code]**.
- `onRequestDecided` acts only when the status was `pending`, so removing or blocking an approved guest changes nothing for them **[code]**.
- `private/location` stays readable for every member forever, also after the party **[code]**.

*Other*
- **[seen]** `AnimatedPressable` sets opacity itself and overrides the disabled style. `Input` spreads `...rest` after its own `onBlur`, so the focus border stays.
- Uploads in live mode and the album have no error handling.
- Onboarding is remembered per device, so a second account skips it. "Reset demo data" also shows on the live backend.
- `createEvent` accepts a start time earlier today.
- The timezone is always `Europe/Athens`, and price is always in euros.
