# Confirmed problems

Written in step 04 (2026-12-30). Four reviewers searched, four checkers tried to disprove each finding, then duplicates were merged and the worst were run.

**P0**: data exposure, data loss, crash in a main flow. **P1**: a main flow gives a wrong result or gets stuck. **P2**: the rest.

**Backend**: *live* is Firebase, what real users get. *demo* is the demo city. *both* is both.

**Confirmed by**
- **run**: happened when executed. "App" means a scratch copy of this app on the Android emulator, with its Firebase code pointed at local emulators that used this repo's rules and functions. "Script" means a script in `audit/`, or a checker's offline run with the installed library.
- **read**: two agents followed it through the code. Nobody ran it.
- **unconfirmed**: depends on something named in the entry.

**After step 05:** code moved, so line numbers in `src/` and `app/` are off by a few to a few dozen lines. Search for the function instead. Entries with a **Step 05** line are partly or fully done; the rest are untouched.

**After step 06:** every entry has a **Step 06** mark with the commits. All P0 and P1 are fixed in the code, **none is live until the owner deploys** (`NEEDS-YOU.md`). The step 04 text and line numbers are kept as they were.

Nothing was run against the live project. Whether its deployed rules, functions and indexes match this repo is unknown; the owner can check in the console.

## P0

### P0-1 The hidden address can be calculated from public data
- **Step 06:** fixed (ef2df46, 7eaa49b). Old live parties need the repair once: `NEEDS-YOU.md`.
- **Where:** `src/utils/geo.ts:30`; used in `src/services/api/firebaseApi.ts:478`, `src/services/api/firebaseApi.ts:592`, `src/services/api/demoApi.ts:465`, `src/services/api/seed/city.ts:251`. Backend: both; only live exposes real homes.
- **User:** a host picks "Hidden address", yet anyone with an account can find the exact pin without asking to join.
- **Trigger:** read any public or private event. The point is moved a fixed 270 m in a direction hashed from the event id, and both are public, so the shift can be subtracted.
- **Fix:** use a cryptographically random direction and distance, made once and stored only in `private/location`, or snap to a coarse grid. Keep the stored offset while the exact point is unchanged, because averaging several would reveal it. Existing live events need `location.approx` rewritten once (owner).
- **Confirmed by:** run (script): 100,000 random parties, recovered to within a millionth of a millimetre.

### P0-2 Any account can open every private photo, including those in direct messages
- **Step 06:** fixed (df67646).
- **Where:** `firebase/storage.rules:64`, `firebase/storage.rules:43`. Backend: live.
- **User:** strangers can see photos sent in private chats and on members-only walls.
- **Trigger:** with a new account, list `chatMedia/dm_{low}_{high}/` or `media/{eventId}/` with the Storage SDK and download the files. User ids are readable by everyone.
- **Fix:** check membership from the storage rules (`firestore.exists` on `eventMembers/{eventId}_{uid}`, `firestore.get` on the chat). At most two Firestore reads per check, and the project must allow Storage rules to read Firestore. Allow `get`, never `list`. Links from `getDownloadURL` bypass the rules until the file is deleted.
- **Confirmed by:** run (script): an outsider listed and downloaded both kinds.

### P0-3 Any account can replace, then delete, other people's party and chat photos
- **Step 06:** fixed (df67646).
- **Where:** `firebase/storage.rules:44`, `firebase/storage.rules:65`. Backend: live.
- **User:** wall and chat photos break or show something else, and the originals are gone.
- **Trigger:** list the folder as in P0-2, then upload any image to the same path with `ownerId` set to your own id. In `media/` you can then delete it as its owner.
- **Fix:** split `write`. Create only if `resource == null` (this is the part that stops overwriting) and the uploader is a member. No update. Delete for the owner or the host.
- **Confirmed by:** run (script): both overwrites were accepted. The delete was read, not run.

### P0-4 One malformed document from any account crashes the app for everyone
- **Step 06:** fixed (df67646, d860007, ef2df46).
- **Where:** `firebase/firestore.rules:92`, `firebase/firestore.rules:152`, `firebase/firestore.rules:207`, `firebase/firestore.rules:283`; crashes at `src/components/events/EventCard.tsx:96`, `src/hooks/useChats.ts:18`, `src/hooks/useSocial.ts:142`, `app/event/[id]/requests.tsx:62`. Backend: live.
- **User:** Home crashes at every start. A user can do nothing about it.
- **Trigger:** with a modified client, create (a) a live public event without `entry`: Home crashes for everyone; (b) a story without `viewedBy`: Home crashes for everyone; (c) a DM with a victim, without `unread`: their tab bar crashes; (d) a request without `user`: the host's request screen crashes. (e) 80 valid parties that are "live" until 2100 fill the discovery limit, so no real party shows.
- **Fix:** validate every created document in the rules: required and allowed keys, types, lengths, fixed starting counts and status, `isFeatured == false`, sensible times. Check documents when they are read in the service layer (`zod` is already installed) and drop bad ones. Add an ErrorBoundary at the root and per route. In `onRequestCreated`, ignore malformed requests before counting.
- **Confirmed by:** run. (a) in the app: `TypeError: Cannot read property 'price' of undefined` in `EventCard`, on Home, in a development build. The rules accepted (a) to (d). The crashes of (b) to (d), and (e), were read.
- **Step 05:** the app half is done. Documents are checked when read (`src/services/firebase/converters.ts`), bad ones are skipped and reported, and every screen has an error boundary. **Left:** the rules, `onRequestCreated`, and (e).

### P0-5 A stranger can sit in the private chat between two other people
- **Step 06:** fixed (df67646, ef2df46). The repair lists old chats with the wrong people.
- **Where:** `firebase/firestore.rules:210`, `src/services/api/firebaseApi.ts:820`, `app/chat/[id].tsx:34`. Backend: live.
- **User:** Alex taps Message on Ben's profile, sees a chat titled "Ben", and writes to somebody else. Ben can never open a chat with Alex.
- **Trigger:** before Alex and Ben ever chat, create `chats/dm_{low}_{high}` with their ids in the name, but `participantIds: [Alex, me]` and my name set to "Ben".
- **Fix:** in the rules, require sorted `participantIds` and `chatId == 'dm_' + low + '_' + high`. In `ensureDmChat`, check that both people are in the chat. Take names and photos in a DM from `users`. Look through existing live chats for ids that don't match (owner).
- **Confirmed by:** run (app): Alex's message from Ben's real profile was read by the stranger, and Ben got `permission-denied`.

### P0-6 Anyone can look up which parties a person goes to, and when they arrived
- **Step 06:** fixed (df67646, d860007, 8e15fb9).
- **Where:** `firebase/firestore.rules:181`. Backend: live.
- **User:** a stranger can follow someone's nights out, past, future and tonight, and find invite-only parties described as "Completely hidden from feeds".
- **Trigger:** query `eventMembers` where `userId == <anyone>`, or read the whole collection. Each row has the event, name, photo, role and check-in time.
- **Fix:** allow reading a row only to that person and to the host and members of the same event. The event page shows guests to outsiders (`app/event/[id]/index.tsx:477`), so give it a small preview and counts written by a function, without check-in times.
- **Confirmed by:** run (script): a stranger got the rows, including one of an invite-only party.

## P1

### Finding and joining a party

**P1-1 Finished parties never leave the lists, and the status job can't run** (live)
- **Step 06:** fixed (d860007, ef2df46).
- **Where:** `src/services/api/firebaseApi.ts:357`, `firebase/functions/src/index.ts:311`, `firebase/functions/src/index.ts:322`, `firebase/firestore.indexes.json:1`, `app/(tabs)/home.tsx:43`
- **User:** last night's party is still first under "Happening soon". No reminder or "is live" message arrives. After about 80 old parties, new ones appear for nobody.
- **Trigger:** let a party end and open Home. `eventStateTick` queries `status` with `startsAt` or `endsAt`, and neither index is in the repo.
- **Fix:** add indexes (status, startsAt) and (status, endsAt). Query discovery on `endsAt > now`, and drop ended parties in the client as `demoApi` does. **First clear the backlog:** otherwise the first working run tells every guest of every old party that it "is live". Set `reminderSent` only after sending.
- **Confirmed by:** read. The emulator doesn't enforce indexes. One made by hand in the console would hide this.

**P1-2 Explore finds nothing with its default 50 km filter** (live)
- **Step 06:** fixed (ef2df46, 8e15fb9).
- **Where:** `src/services/api/firebaseApi.ts:370`, `firebase/firestore.indexes.json:16`, `src/store/discoveryStore.ts:14`
- **User:** "Nothing matches", with parties around the corner. "Reset filters" goes back to 50 km, so it doesn't help.
- **Trigger:** open Explore, or choose any distance except the last step.
- **Fix:** add the index status, visibility, startsAt, `location.approx.latitude`, and remove the one in the wrong order. Later, query by geohash.
- **Confirmed by:** run (offline script) for the order the query needs; the server's refusal was read. Same caveat about console indexes.

**P1-3 Search and filters see only the 80 soonest parties of all cities** (live)
- **Step 06:** fixed (ef2df46, 8e15fb9). Up to 500 parties in the chosen area.
- **Where:** `src/services/api/firebaseApi.ts:355`, `src/services/api/firebaseApi.ts:381`, `app/(tabs)/home.tsx:32`, `app/search.tsx:24`
- **User:** searching a party's exact name finds nothing.
- **Trigger:** with more than 80 stored upcoming or live parties, search for the last one. Old parties count too until P1-1 is fixed.
- **Fix:** put place, category and date in the query, with paging, and use a stored keyword list for text. Give Home a real radius.
- **Confirmed by:** read.

**P1-4 After cancelling a request you can never ask again** (live)
- **Step 06:** fixed (df67646, ef2df46, 8e15fb9).
- **Where:** `src/services/api/firebaseApi.ts:659`, `firebase/firestore.rules:160`, `app/event/[id]/index.tsx:236`, `src/services/api/demoApi.ts:579`
- **User:** the button says "Request to join", but sending always fails with a technical message. Declined and blocked guests see the same button.
- **Trigger:** ask, tap "Request pending" to cancel, ask again.
- **Fix:** allow cancelled to pending in the rules, and handle that change in a function, because `onRequestCreated` doesn't run on updates. Show declined and blocked guests their state instead of the button. In the demo a new request overwrites a block; fix that too.
- **Confirmed by:** run (script).

**P1-5 Nothing holds the capacity** (both)
- **Step 06:** fixed (df67646, d860007, 8e15fb9).
- **Where:** `firebase/functions/src/index.ts:123`, `app/event/[id]/requests.tsx:103`, `src/utils/eventState.ts:16`, `src/services/api/demoApi.ts:633`
- **User:** a party for 2 shows "7/2", and everyone has the address. A full party offers "Request to join" again once it is live.
- **Trigger:** create a party for 2, approve one guest who brings 5.
- **Fix:** approve through a callable function that reads the event in the transaction and refuses when it would go over, with a clear answer for the host. Show the places left on the card. Make "full" separate from "live". Freeze `plusOnes` in the host's update rule.
- **Confirmed by:** run (app and script).

**P1-6 Age limits are only a label** (both)
- **Step 06:** fixed (df67646, 70559a5, 8e15fb9). The age comes from a birthday set once. Nobody can check that it is true, and the app says so.
- **Where:** `app/event/[id]/requests.tsx:70`, `app/(auth)/register.tsx:62`, `firebase/firestore.rules:152`, `firebase/functions/src/index.ts:123`
- **User:** a host sets 21+ and trusts it. Someone of 16, or with no age, can ask and be approved, without a warning. The profile field says "required for 18+/21+ parties", which is false.
- **Trigger:** register (age is never asked), ask to join a 21+ party, approve as host.
- **Fix:** ask for a date of birth at sign-up and store it privately. Check it before the request and again on the server. Show "Age not given" or "Under 21" on the host's card. Tell hosts to check at the door too.
- **Confirmed by:** run (script) for a request without an age; the screens were read.

**P1-7 "Private" parties show everything to everyone** (both)
- **Step 06:** fixed (df67646, ef2df46, 8e15fb9).
- **Where:** `app/event/new.tsx:617`, `firebase/firestore.rules:87`, `app/event/[id]/index.tsx:417`, `src/services/api/demoApi.ts:177`
- **User:** the host is told "details stay minimal until approved". Strangers can read the description, rules, times and area, and see the guests.
- **Trigger:** publish a Private party and open it from another account.
- **Fix:** move description, rules, dress code and playlist into a members-only document, and redact them in the demo. Live events need a migration. Until then, change the sentence so that it is true.
- **Confirmed by:** read.

**P1-8 A party that can't be read is a grey skeleton forever** (both)
- **Step 06:** fixed (8e15fb9).
- **Where:** `src/hooks/useSubscription.ts:8`, `src/services/api/firebaseApi.ts:210`, `app/event/[id]/index.tsx:109`, `app/event/[id]/live.tsx:87`, `app/user/[id].tsx:52`
- **User:** no message and no back button. If you enter live mode seconds after approval, its lists stay empty until you leave and return, because a refused listener stops for good.
- **Trigger:** open `event/does-not-exist`, or an invite-only party tagged in a story.
- **Fix:** give every subscribe method an error callback and `useSubscription` an error value. Add one shared "not available" screen with back and retry. Subscribe again when membership changes.
- **Confirmed by:** run (app) for the missing event.

### Creating a party

**P1-9 Without location, everyone is silently in central Athens, and so is their party** (both)
- **Step 06:** fixed (582dc40, 8e15fb9).
- **Where:** `src/store/locationStore.ts:7`, `src/store/locationStore.ts:48`, `app/event/new.tsx:92`, `app/event/new.tsx:156`, `src/components/events/EventCard.tsx:36`
- **User:** in Thessaloniki, Explore shows Athens parties with invented distances. A new party starts with a central Athens address that the host never entered.
- **Trigger:** outside Athens, deny location (or switch it off on the phone), then open Explore and create a party.
- **Fix:** say "Showing Athens" with a way to change it, and hide distances. In the wizard, don't prefill from the fallback, and require a chosen address or pin. Check for `precise`, not only for "denied".
- **Confirmed by:** read.

**P1-10 The address text and the map pin can be two different places** (both)
- **Step 06:** fixed (582dc40).
- **Where:** `app/event/new.tsx:127`, `app/event/new.tsx:150`, `app/event/new.tsx:190`
- **User:** approved guests read one address and see the pin somewhere else, usually where the host was standing.
- **Trigger:** (1) type an address by hand and leave the map alone; (2) on a slow network, drag the pin and at once pick a search result: the late lookup overwrites it.
- **Fix:** cancel a running lookup at the top of `applyPin`. When the address was typed, look it up or make the host confirm the pin before publishing.
- **Confirmed by:** read.

**P1-11 Android's back button throws the whole wizard away** (both)
- **Step 06:** fixed (582dc40).
- **Where:** `app/event/new.tsx:218`, `app/_layout.tsx:64`, `src/services/storage.ts:18`
- **User:** on step 4, going back to fix step 3 lands on Home, and everything typed is gone.
- **Trigger:** tap +, type a title, press system back, tap + again.
- **Fix:** back goes to the previous step; step 1 asks "Keep draft or discard?". Save to the unused `draftEvent` key. Ask before discarding in both edit screens too.
- **Confirmed by:** run (app).

**P1-12 Every map says "API KEY REQUIRED"** (both)
- **Step 06:** fixed (582dc40). OpenFreeMap, no key needed.
- **Where:** `src/components/maps/OsmMap.tsx:151`
- **User:** no streets on Explore, the event page or the wizard. Pins and circles still show.
- **Trigger:** open any map.
- **Fix:** read a CARTO key and the tile address from configuration (owner's key, in `NEEDS-YOU.md`), or use another provider whose terms allow an app like this. Not `tile.openstreetmap.org`: it promises no uptime and can cut off apps. The bad tile answers 200, so an error handler won't notice it.
- **Confirmed by:** run (app).

### Chat

**P1-13 A chat stops at its 200th message** (live)
- **Step 06:** fixed (ef2df46, d757123).
- **Where:** `src/services/api/firebaseApi.ts:749`
- **User:** in a busy party chat, new messages stop appearing, your own included.
- **Trigger:** send 201 messages in one chat.
- **Fix:** order by newest first with a limit, reverse for display, and load older ones on scroll.
- **Confirmed by:** run (script): with 206 messages, the newest was missing.

**P1-14 Chats show "Invalid Date", and typing never shows** (live)
- **Step 06:** fixed (ef2df46, d757123).
- **Where:** `src/services/api/firebaseApi.ts:193`, `app/(tabs)/chats.tsx:57`, `src/hooks/useChats.ts:91`, `src/components/chat/MessageBubble.tsx:148`
- **User:** every row in the chat list says "Invalid Date". A message you just sent sits under an "Invalid Date" divider, then jumps.
- **Trigger:** open Chats when any chat has a message; send a message.
- **Fix:** one converter per model that also converts `lastMessage.at` and the values in `typing`. Read with `data({ serverTimestamps: 'estimate' })`. Then make typing refresh itself: it is sent once, and the reader drops it after 6 seconds.
- **Confirmed by:** run (app) for the dates; typing was read.
- **Step 05:** the times are converted (tested). **Left:** typing is still sent once and dropped after 6 seconds.

**P1-15 A message you have read is counted as unread** (live)
- **Step 06:** fixed (ef2df46, d860007, d757123).
- **Where:** `src/hooks/useChats.ts:41`, `firebase/functions/src/index.ts:216`
- **User:** you read it, go back, and the badge shows 1.
- **Trigger:** receive a message with the chat open. The phone writes 0, then the function adds 1.
- **Fix:** store `lastReadAt` per person and work out unread from it. Smaller fix: also reset when `unread[me]` rises while the chat is open.
- **Confirmed by:** run (script).

**P1-16 The keyboard covers the message box and the photo comment box** (both, Android)
- **Step 06:** fixed (000afde, d757123).
- **Where:** `app/chat/[id].tsx:121`, `app/media/[id].tsx:87`, `app/(auth)/login.tsx:54`, `app/(auth)/register.tsx:76`
- **User:** in a chat the lower part of the box is hidden, with three-button navigation nearly all of it. In the photo viewer the comment box is completely hidden.
- **Trigger:** on Android, tap the message box, then "Add a comment" on a photo.
- **Fix:** one shared keyboard wrapper for screens. In the chat, the missing height is `insets.bottom`.
- **Confirmed by:** run (app) for chat and comments. **Bottom sheets are fine:** the reviewers said they are covered too, but the join sheet moved above the keyboard on Android 14. Low fields on small phones were read, not run.

### The night

**P1-17 In the light theme, live mode is white on white** (both)
- **Step 06:** fixed (8e15fb9, d757123).
- **Where:** `app/event/[id]/live.tsx:259`, `app/event/[id]/live.tsx:287`, `src/components/ui/EmptyState.tsx:33`, `app/_layout.tsx:51`
- **User:** "Use the back door" is a blank white card. Empty-state titles and the clock are dark on black.
- **Trigger:** light theme, open a live party that has an announcement.
- **Fix:** use the dark tokens for this whole screen, with a light status bar, and remove the hard-coded `text-white`.
- **Confirmed by:** run (app).

**P1-18 Photo uploads fail silently, or block the buttons for ten minutes** (live)
- **Step 06:** fixed (ef2df46, d757123).
- **Where:** `app/event/[id]/live.tsx:96`, `app/event/[id]/album.tsx:31`, `src/services/api/firebaseApi.ts:143`, `src/services/api/firebaseApi.ts:888`, `src/services/firebase/app.ts:64`
- **User:** Camera and Add to wall spin for minutes and then stop. No photo, no message.
- **Trigger:** add a photo with a weak network, or a video over 100 MB. Covers, stories and chat photos can take 20 minutes, because `uploadLocalImage` retries every failure a second time as base64.
- **Fix:** set `maxUploadRetryTime` to 30 to 60 s, show progress and Cancel, keep failed files with "tap to retry", and use base64 only when reading the file failed.
- **Confirmed by:** read.

**P1-19 A photo comment is saved but looks failed, so people send it twice** (live)
- **Step 06:** fixed (ef2df46, d757123).
- **Where:** `src/services/api/firebaseApi.ts:965`, `firebase/firestore.rules:251`, `app/media/[id].tsx:173`
- **User:** the text stays in the box and nothing happens. Later the comment is there several times.
- **Trigger:** comment on any photo. The rules refuse the `commentCount` write that follows.
- **Fix:** remove the client's counter write, and count in a function on create and delete. Add an error message, and block sending while a send is running.
- **Confirmed by:** run (app and script).

**P1-20 People outside a party can read and write comments on its photos** (live)
- **Step 06:** fixed (df67646).
- **Where:** `firebase/firestore.rules:268`
- **User:** strangers read what guests wrote, and can answer under any name.
- **Trigger:** with a photo's id (P0-2 lists them), read or create `media/{id}/comments`.
- **Fix:** in the rule, get the parent photo and require membership of its event. Validate text and name. Let the photo's owner and the host delete comments.
- **Confirmed by:** run (script). It exposes data, but it needs an id that P0-2 gives away, so fix both together.

### Accounts and connection

**P1-21 On a slow connection you look signed out** (live)
- **Step 06:** fixed (ef2df46, 70559a5).
- **Where:** `app/index.tsx:13`, `src/store/authStore.ts:27`
- **User:** the Welcome screen appears after 4 seconds and stays, even once the session has loaded.
- **Trigger:** signed in, app closed, network slow enough that a request takes over 4 s (not airplane mode), open the app.
- **Fix:** treat only `null` as signed out. Remember the last user id and go Home, or keep a loading screen. Make the auth screens react when a user arrives.
- **Confirmed by:** read.

**P1-22 If the connection drops during sign-up, the account is broken for good** (live)
- **Step 06:** fixed (ef2df46, 70559a5).
- **Where:** `src/services/api/firebaseApi.ts:230`, `src/services/api/firebaseApi.ts:277`, `app/(auth)/onboarding.tsx:43`
- **User:** "email already in use" on a second try. Signing in leads to onboarding, where both buttons do nothing. On a phone already onboarded, it leads to a blank profile where nothing works.
- **Trigger:** cut the network just after Create account made the login and before the profile was written.
- **Fix:** after sign-in, if `users/{uid}` is missing, show a "finish your profile" step before onboarding and before the tabs. It also repairs broken accounts. Add error handling and a sign-out to onboarding.
- **Confirmed by:** read.

**P1-23 With no signal, taps wait forever, look done, and are lost** (live)
- **Step 06:** fixed (ef2df46).
- **Where:** `src/services/api/firebaseApi.ts:659`, `src/services/api/firebaseApi.ts:690`, `src/services/api/firebaseApi.ts:778`, `app/chat/[id].tsx:200`
- **User:** the join sheet spins while the page behind already says "Request pending". Close the app and it was never sent. In a chat, the box stays locked.
- **Trigger:** airplane mode, then ask to join, approve someone, or send a message.
- **Fix:** an offline banner (`@react-native-community/netinfo` is installed, unused). Mark unsent things "Sending" with `hasPendingWrites`. Never lock the chat box. Don't call a timed-out write failed: Firestore still sends it later, so a retry would duplicate it.
- **Confirmed by:** run (offline script) for the write that never settles; the screens were read.

**P1-24 Offline, the city looks empty** (live)
- **Step 06:** fixed (ef2df46, 8e15fb9).
- **Where:** `src/services/api/firebaseApi.ts:375`, `src/services/api/firebaseApi.ts:413`, `app/(tabs)/home.tsx:165`, `app/(tabs)/explore.tsx:166`, `app/(tabs)/profile.tsx:219`
- **User:** "Quiet night... for now" replaces a list that was there a moment ago. A host reads "Nothing hosted yet". Server errors look the same.
- **Trigger:** airplane mode, then pull to refresh on Home.
- **Fix:** use `getDocsFromServer`, or throw on any `fromCache` result, so the old list stays. Show one shared error state with Retry before any empty state.
- **Confirmed by:** read.

**P1-25 Saving your profile fails for almost everyone, and the photo is never uploaded** (live)
- **Step 06:** fixed (ef2df46, 70559a5).
- **Where:** `app/edit-profile.tsx:78`, `app/edit-profile.tsx:76`, `src/services/api/firebaseApi.ts:317`
- **User:** "Couldn't save" with a technical message, and nothing is saved. When it does save, the photo still shows as initials. The photo part also happens in the demo.
- **Trigger:** save with any of Instagram, TikTok or Spotify empty: `undefined` is refused.
- **Fix:** leave out empty keys, and strip `undefined` once in the service layer. Upload `avatarUrl` and `coverUrl` when they aren't https, as `createEvent` does for covers.
- **Confirmed by:** run (script) for saving; the photo was read. A checker rated it P2. It is P1 here because it is the only place to set an age (P1-6).

### Trust

**P1-26 Names, badges, ratings and ages are whatever the sender wrote** (live)
- **Step 06:** fixed (df67646, ef2df46).
- **Where:** `firebase/firestore.rules:57`, `firebase/firestore.rules:69`, `firebase/firestore.rules:92`, `firebase/firestore.rules:152`, `firebase/firestore.rules:228`
- **User:** a party can look hosted by a known, verified host. A request can carry someone else's face and age. A guest can post a "Host announcement" in the group chat.
- **Trigger:** with a modified client, write a false `host`, `user` or `sender` map, a message of type `announcement`, a profile with someone else's handle or a 5.0 rating, `isFeatured: true`, or any number of handles.
- **Fix:** compare the copies with `users/{uid}` in the rules, or let functions fill them. Freeze `host` and `isFeatured`. Allow clients only text, image and video messages. On sign-up, require all stats at 0 and `getAfter(handles/{handle}).userId == uid`. Profiles older than `handles` need care.
- **Confirmed by:** run (script): the rules accepted false names, ages, badges, ratings, counts and handles. The announcement was read.

**P1-27 A party can carry code that runs in the map of everyone who opens it** (live)
- **Step 06:** fixed (df67646, 582dc40).
- **Where:** `src/components/maps/OsmMap.tsx:150`, `src/components/maps/OsmMap.tsx:194`, `src/components/maps/OsmMap.tsx:204`, `firebase/firestore.rules:92`
- **User:** the map box can show a fake Tipsy login or load another site.
- **Trigger:** with a modified client, create an event whose approximate latitude is a string such as `(document.body.innerHTML='x',37.9)`, and open it. On Explore, use `</script><script>` in the longitude; it runs for people whose distance is "Anywhere".
- **Fix:** require numbers in range in the rules, convert with `Number()` in `OsmMap` and drop bad markers. Pass data as JSON with `<` escaped. Limit `originWhitelist` and block navigation.
- **Confirmed by:** run (offline script, on the page the app builds). Not run inside the app.
- **Step 05:** a party whose coordinates aren't numbers in range is dropped when read (tested). **Left:** the rules, and hardening `OsmMap` itself.

**P1-28 Deleted photos and expired stories stay online** (live)
- **Step 06:** fixed (d860007, ef2df46). Files orphaned before this stay until someone deletes them in the console.
- **Where:** `src/services/api/firebaseApi.ts:925`, `src/services/api/firebaseApi.ts:1019`, `firebase/functions/src/index.ts:365`
- **User:** the app says a story "disappears for everyone", but its link works for good.
- **Trigger:** note a photo's address, delete the photo, open the address.
- **Fix:** functions on delete of `media` and `stories` that remove the file and the comments. The path follows from the ids, so old documents need no new field. Clear old orphans once (owner).
- **Confirmed by:** read.

**P1-29 Camera photos are uploaded with their location data** (live)
- **Step 06:** fixed (ef2df46). Every photo is made again before upload. Checked with a gallery photo that carried a location, not with a real camera.
- **Where:** `src/hooks/useMediaPicker.ts:36`, `src/services/api/firebaseApi.ts:888`
- **User:** a story from a hidden-address party can contain the exact coordinates.
- **Trigger:** on Android with location tags on in the camera app, take a photo inside Tipsy, then read the uploaded file's metadata from another account. Gallery pictures are normally cleaned by Android.
- **Fix:** re-encode every photo without metadata before upload, for example with `expo-image-manipulator`, together with resizing (P2-31). Check the result for GPS tags.
- **Confirmed by:** **unconfirmed.** The picker keeps GPS tags (read in its source), but whether the camera app writes them depends on the phone.

## P2

Each entry: what the user notices. *Trigger.* Fix. Confirmed by.

### Accounts and navigation
- **P2-1 Signed-in screens survive sign-out** (both). `app/settings.tsx:214`, `src/store/authStore.ts:30`, `app/index.tsx:20`, `app/event/[id]/index.tsx:276`. Back on Welcome returns to an empty Home; an ended session leaves a broken app; a second account skips onboarding; links open without a sign-in, and then the back arrow does nothing. *Sign out from Settings and press back.* Guard routes on `userId` in the root layout, reset the stack, keep onboarding per user, and reuse the `canGoBack` fallback from `Header`. Run (app) for the skipped onboarding, the rest read. **Step 06:** fixed (70559a5).
- **P2-2 Demo parties appear in the live app** (both). `src/services/api/index.ts:19`. *Open the demo, sign out, sign in for real within a minute.* Clear the query client on sign-out and backend change. Read. **Step 06:** fixed (ef2df46).
- **P2-3 The demo session, saved location and filters are forgotten at every start** (demo; location and filters both). `src/services/api/demoApi.ts:134`, `src/store/locationStore.ts:18`, `src/store/discoveryStore.ts:21`. *Close and reopen the app.* They are read before storage has loaded; read them after. Read. **Step 06:** fixed (ef2df46).
- **P2-4 Raw technical errors, half hidden behind the sheet** (live). `app/(auth)/login.tsx:47`, `app/event/[id]/index.tsx:136`. *Sign in with a wrong password.* One function that turns codes into plain sentences; show errors inside the sheet. Read. **Step 06:** fixed (ef2df46, 70559a5).
- **P2-5 "Maybe later" for location is ignored** (both). `app/(tabs)/home.tsx:34`. The system asks at once, and a second refusal is final on Android. *Tap Maybe later in onboarding.* On Home only read the permission; ask when the user taps something about distance. Read; also seen in step 02. **Step 06:** fixed (70559a5, 8e15fb9).

### Creating and running a party
- **P2-6 A party can be published already over** (both). `app/event/new.tsx:349`, `app/event/[id]/edit.tsx:50`. *At 20:00 choose today and 01:00.* Require a future start and offer tomorrow. Run (offline). **Step 06:** fixed (582dc40, df67646).
- **P2-7 "10,50" becomes "€NaN"** (both). `app/event/new.tsx:186`. An empty price publishes a paid party as "Free". *Choose Paid, type a comma.* Accept a comma, require more than 0. Run (offline). **Step 06:** fixed (582dc40).
- **P2-8 Address search breaks Nominatim's terms and reopens after a choice** (both). `src/components/events/AddressSearchField.tsx:30`, `src/utils/geocoding.ts:87`. Search while typing is forbidden, so the app can be blocked for everyone. *Type a street, pick a result, wait half a second.* Search on a button, drop `near` from the dependencies, skip the search after a choice, show the credit and "No match". Ideally go through a function that caches and limits to 1 per second. Read. **Step 06:** fixed (582dc40).
- **P2-9 The map is rebuilt while you place the pin, and the exact pin doesn't appear on approval** (both). `src/components/maps/OsmMap.tsx:43`, `src/components/maps/OsmMap.tsx:63`. *Tap the map after zooming; keep the event page open while the host approves you.* Build the page once and send changes with `injectJavaScript`, for read-only maps too. Read. **Step 06:** fixed (582dc40).
- **P2-10 A public address is never shown, and a failed read says "Address unlocked"** (live). `src/services/api/firebaseApi.ts:462`, `src/components/events/LocationPrivacyCard.tsx:24`, `firebase/firestore.rules:112`. *Open a "Public address" party you aren't in.* Allow the read when `hiddenUntilApproved` is false; retry errors other than permission-denied; draw the pin there too. Read. **Step 06:** fixed (df67646, 582dc40).
- **P2-11 An approved guest can't be removed and keeps the address forever** (live). `firebase/functions/src/index.ts:114`, `firebase/firestore.rules:166`. A host with two phones can also turn an approval into "Declined" while the guest stays in. *Set an approved request to blocked.* Decide in a transaction, handle approved to blocked (member row, chat, counts), add Remove guest, and close the address some time after the end. Run (script). **Step 06:** fixed (d860007, df67646, 8e15fb9).
- **P2-12 Requests for ended or cancelled parties stay pending** (both). `app/(tabs)/home.tsx:48`, `firebase/functions/src/index.ts:256`. *Host cancels while you wait.* Close and notify them. Read. **Step 06:** fixed (d860007, 8e15fb9).
- **P2-13 A finished party can be cancelled, and everyone is told** (both). `app/event/[id]/edit.tsx:126`. *Past party, pencil, Cancel event.* Hide and refuse it. Read. **Step 06:** fixed (582dc40, df67646).
- **P2-14 Live mode opens hours early** (both). `app/event/[id]/live.tsx:154`, `app/event/[id]/live.tsx:186`. It says "LIVE NOW" and offers check-in for a party that hasn't started. *Open `event/<id>/live` for an upcoming party you are in.* Check the state on the screen and in the check-in rule. Run (app). **Step 06:** fixed (df67646, d757123, 8e15fb9).
- **P2-15 Times are in the phone's time zone** (both). `src/utils/datetime.ts:22`. *View an Athens party on a phone set to London.* Use `event.timezone`, and name the zone when it differs. Read. **Step 06:** fixed (ef2df46).
- **P2-16 Time stands still on an open page** (both). `src/hooks/useCountdown.ts:8`, `app/event/[id]/index.tsx:98`. Seconds jump by 30, and at zero nothing turns live. *Open a party that starts in 61 minutes.* Hide seconds above an hour, reschedule each tick, and update the state at start and end. Run (app) for the jumps. **Step 06:** fixed (ef2df46, 8e15fb9).
- **P2-17 Featured is always empty** (live). `src/services/api/firebaseApi.ts:413`. Nothing sets `isFeatured`, so Home shows a heading with nothing under it. *Open Home.* Hide the section when empty, and decide who features. Run (app). **Step 06:** fixed (8e15fb9). Hidden while empty. Who features parties is still open.
- **P2-18 An invented number in the wizard** (both). `app/event/new.tsx:280`. "Parties with covers get 3× more requests" has no source. *Open the wizard.* Remove the claim. Run (app). **Step 06:** fixed (582dc40).

### Chat and notifications
- **P2-19 The keyboard closes after each message, and a refused message is erased** (live). `src/components/chat/ChatComposer.tsx:60`, `src/components/chat/ChatComposer.tsx:118`. Text over 2000 characters is cut silently. *Send two messages in a row.* Don't disable the box, don't wait for the typing update, restore the text on failure, set `maxLength`. Run (app) for the keyboard. **Step 06:** fixed (d757123).
- **P2-20 Every chat message fills the inbox** (live). `firebase/functions/src/index.ts:221`. "You're in" is pushed out of the 60 shown, and reading the chat doesn't clear the bell. *Get 60 messages.* Send only the push for messages. Run (script). **Step 06:** fixed (d860007).
- **P2-21 Read ticks never turn blue** (live). `src/services/api/firebaseApi.ts:801`. *Have a DM read and answered.* Use `lastReadAt` from P1-15. Read. **Step 06:** fixed (ef2df46, d757123).
- **P2-22 Many actions fail without a word, and Report always says "sent"** (both). `app/event/[id]/live.tsx:89`, `app/event/[id]/requests.tsx:36`, `app/event/[id]/index.tsx:284`. A quick double tap posts an announcement or poll twice. *Airplane mode, vote in a poll, tap the flag.* Mutations with a shared error toast, buttons disabled while running, success only after success. Offline approve and check-in hang instead (P1-23). Read. **Step 06:** fixed (ef2df46, 8e15fb9, d757123).
- **P2-23 Functions count twice if an event is delivered twice** (live). `firebase/functions/src/index.ts:89`, `firebase/functions/src/index.ts:125`. *Deliver one trigger again in the functions emulator.* Build ids from `event.id`, and stop when the member row exists. Rare. Read. **Step 06:** fixed (d860007).

### Wrong or stale information
- **P2-24 A host's parties never show on their profile** (live). `src/services/api/firebaseApi.ts:618`. *Open another host's profile.* Add a `visibility` filter and its index. Run (script). Your own Attending list was suspected too, and loaded correctly. **Step 06:** fixed (ef2df46). The new indexes must be deployed.
- **P2-25 Lists don't refresh after an approval, on return to the app, or when the network is back** (both). `src/hooks/useEvents.ts:65`, `app/_layout.tsx:32`. *Open Profile, get approved from another phone, look at Attending.* Invalidate when a request changes; connect `focusManager` and `onlineManager`, together with P1-23. Read. **Step 06:** fixed (ef2df46, 8e15fb9).
- **P2-26 Counters are wrong** (live). `firebase/functions/src/index.ts:151`, `firebase/functions/src/index.ts:385`. Hosted stays 0, Attended grows on approval, the album count never drops, "going" differs between screens. *Host a party and look at your profile.* Functions for created and deleted, count attendance at check-in, copy `plusOnes` to the member. Read. **Step 06:** fixed (d860007).
- **P2-27 Old names and titles stay in chats, events and friends lists** (both). `src/services/api/firebaseApi.ts:571`, `src/services/api/firebaseApi.ts:317`. *Rename a party and open its chat.* Copy changes in `onEventUpdated` and a new `onUserUpdated`. Read. **Step 06:** fixed (d860007).
- **P2-28 "Friends attending" does nothing, and area names can't be searched** (live; area both). `src/services/api/firebaseApi.ts:393`. *Turn the filter on.* Implement or hide it; share one filter function between backends. Read. **Step 06:** area names fixed (ef2df46, 8e15fb9). The friends filter is removed and deferred to step 10: it needs who-goes-where data that P0-6 made private. **Step 10:** dropped for good. Showing which friends go somewhere gives away who is where; the guest list stays for guests.
- **P2-29 Several screens say "nothing" while still loading** (live). `app/requests.tsx:90`, `app/notifications.tsx:118`, `app/event/[id]/requests.tsx:188`, `app/dashboard.tsx:68`. *Open them on a slow network.* Skeletons first. Read. **Step 06:** fixed (8e15fb9).
- **P2-30 In the demo, a party you cancel stays under active** (demo). `src/services/api/demoApi.ts:552`. *Cancel your own party, return to Profile.* Return copies. Run (offline). **Step 06:** fixed (8163707).

### Speed and cost (numbers are estimates)
- **P2-31 Photos are uploaded and shown at full size** (live). `src/hooks/useMediaPicker.ts:20`, `src/services/api/firebaseApi.ts:914`. A 100-photo wall can use hundreds of MB. *Open a full wall on mobile data.* Resize to about 1600 px, avatars 512 px, add a 400 px thumbnail. Read. **Step 06:** fixed (ef2df46).
- **P2-32 A group message costs reads and writes that grow with the square of the guests** (live). `src/hooks/useChats.ts:40`, `firebase/functions/src/index.ts:213`. *100 guests, 50 in the chat, one message.* Small per-member documents for unread, read and typing. Read. **Step 06:** deferred to step 10. It needs a document per member, a change of the chat's shape, and costs little while parties are small. **Step 10:** still open. No new feature needs it, and changing every chat needs a migration. Do it before parties of 100 are common.
- **P2-33 Live reactions have no limit and are never deleted** (live). `src/services/api/firebaseApi.ts:1136`. *200 guests tapping all night.* Newest 15 only, combine taps, expire them. Read. **Step 06:** fixed (ef2df46, d860007).
- **P2-34 Home, wall, album and guest lists draw everything at once** (both). `app/(tabs)/home.tsx:178`, `src/components/media/MediaGrid.tsx:32`, `app/event/[id]/live.tsx:326`. *Home with 80 parties.* FlashList, memoized cards. Read. **Step 06:** fixed (8e15fb9, d757123).
- **P2-35 Lists reload for every letter, small move or approval** (live). `app/search.tsx:24`, `src/hooks/useEvents.ts:29`, `src/hooks/useEvents.ts:163`. *Type "techno"; approve 40 guests.* Filter the cached list, debounce people search, round the location, invalidate only what changed. Read. **Step 06:** fixed (ef2df46, 8e15fb9).
- **P2-36 Every screen downloads its data again when reopened** (live). `src/services/firebase/app.ts:52`. *Reopen a chat.* `memoryLocalCache` with the LRU collector. Read. **Step 06:** fixed (ef2df46).
- **P2-37 Every visitor downloads the whole guest list** (live). `src/services/api/firebaseApi.ts:719`, `app/event/[id]/index.tsx:89`. *Open a party with 200 guests.* A preview and counters; goes with P0-6. Read. **Step 06:** fixed (d860007, ef2df46, 8e15fb9).
- **P2-38 Stories are the newest 50 of everybody** (live). `src/services/api/firebaseApi.ts:969`. Your friends' stories vanish early. *Have 50 newer ones posted.* Query by friends and own parties, views in their own documents. Read. **Step 06:** deferred to step 10. Choosing stories by friends needs a new query and rules; with few users 50 is enough. **Step 10:** still open: 50 is enough for the number of users. People you blocked are left out now.
- **P2-39 The album stops at 100 photos** (live). `src/services/api/firebaseApi.ts:876`, `app/media/[id].tsx:49`. *Upload 101.* Paging, and a method to load one photo. Read. **Step 06:** fixed (ef2df46, d757123).
- **P2-40 My requests loads parties one by one, two reads each** (live). `app/requests.tsx:21`. *Open it with 50 requests.* Copy title, cover, time and area onto the request. Read. **Step 06:** deferred to step 10. Slow only with many requests, and copies of the title and time would need a function to keep them fresh. **Step 10:** still open. It is slow only from about 50 requests, and copies would have to be kept fresh.
- **P2-41 The demo city is built twice at every start, on live too** (both). `src/services/api/demoApi.ts:48`, `app/_layout.tsx:109`. *Cold start.* Load it only for the demo. Run (offline): about 0.1 s in Node, not measured on a phone. **Step 06:** fixed (ef2df46, 8163707).
- **P2-42 Each toast redraws every open screen that uses toasts** (both). `src/components/ui/Toast.tsx:73`. *Check in.* `useMemo` on the value. Read. **Step 06:** fixed (000afde).

### Privacy and abuse
- **P2-43 Every profile can be listed by any account** (live). `firebase/firestore.rules:68`. Ages, bios, socials and settings. *Read `users` without a filter.* The rule would also expose push tokens and last location, but nothing writes them today: move them, settings and birth date to an owner-only document **before** push is built, and change `notify()` with it. Limit lists. Run (script). **Step 06:** fixed (df67646).
- **P2-44 The privacy switches do nothing** (both). `app/settings.tsx:119`, `src/services/api/firebaseApi.ts:324`. *Turn both off, search for yourself from another account.* Enforce them in the query and rules; remove "Show my distance" until distance exists. Read. **Step 06:** fixed (df67646, 70559a5).
- **P2-45 Friendships can be forged or blocked** (live). `firebase/firestore.rules:300`, `firebase/firestore.rules:306`. *Accept a request while changing who is in it.* Tie the id to the sorted pair, allow only `status` and `acceptedAt` to change. Run (script). **Step 06:** fixed (df67646).
- **P2-46 Members can change other people's votes, reactions, unread counts, mutes and views** (live). `firebase/firestore.rules:131`, `firebase/firestore.rules:222`, `firebase/firestore.rules:259`, `firebase/firestore.rules:287`. *Rewrite a poll with a modified client.* One document per person, or limit changes to your own key. Run (script) for polls, unread, mutes, reactions and views. **Step 06:** fixed (df67646).
- **P2-47 Unverified accounts can flood strangers** (live). `src/services/api/firebaseApi.ts:228`, `firebase/firestore.rules:207`. *Register with a made-up address, create many friend requests.* Email check with a transition for existing accounts, App Check, one notification per chat, a restricted API key. Read. **Step 06:** deferred to step 10. Email check, App Check and key limits need the owner's console. People can already refuse friend requests (df67646). **Step 10:** limits per hour are in (`DATA.md`, "Against spam"). App Check and the email check are in `NEEDS-YOU.md`.
- **P2-48 The session token and last location are stored unencrypted** (live). `src/services/firebase/app.ts:38`, `src/store/locationStore.ts:39`. Needs a rooted or debug phone. *Sign out and look at the app's storage.* Round the location and delete it on sign-out; consider a key in `expo-secure-store`. Read. The suspected Android backup leak was disproved. **Step 06:** half fixed (ef2df46): the location is rounded and forgotten on sign-out. The session token is deferred to step 10: it needs a rooted phone to read. **Step 10:** still open. `expo-secure-store` warns above 2 KB, and a session can be longer; it needs a key plus encrypted storage.
- **P2-49 The map loads its code from a public server** (both). `src/components/maps/OsmMap.tsx:128`. No integrity check, on a page that holds the exact address; without a network a phone that never loaded a map shows a black box. *Airplane mode, open an event.* Bundle Leaflet, show "Map needs a connection". Read. **Step 06:** fixed (582dc40). The code is still loaded from the net, but a changed file is refused, and the app says when a map needs a connection.

### On the phone
- **P2-50 The phone's clock decides** (live). `src/services/api/firebaseApi.ts:1007`, `firebase/firestore.rules:286`. A slightly fast clock makes every story fail and hides reactions. *Set the clock 1 minute ahead, post a story.* A margin under 24 h; don't compare clocks for reactions. Read. **Step 06:** fixed (df67646, ef2df46).
- **P2-51 Your own reaction floats up twice** (both). `src/components/events/LiveReactionOverlay.tsx:94`. *Tap one.* Ignore your own in the listener. Run (offline). **Step 06:** fixed (8e15fb9).
- **P2-52 Camera does nothing after a refusal** (both). `src/hooks/useMediaPicker.ts:34`. *Deny twice, tap Camera.* Explain, and offer settings or gallery. Read. **Step 06:** fixed (ef2df46).
- **P2-53 A camera photo is lost if Android closes the app meanwhile** (both). `src/hooks/useMediaPicker.ts:36`. *Developer option "Don't keep activities", take a photo.* `getPendingResultAsync` at start. Read. **Step 06:** fixed (ef2df46).
- **P2-54 Stories move on before the photo has loaded, and can freeze** (both). `app/story/[ownerId].tsx:60`, `app/story/[ownerId].tsx:67`. *Slow network; tap the left side on the first story.* Start on load, pause for dialogs, resume on focus. Read. **Step 06:** fixed (d757123).
- **P2-55 Dragging a sheet down doesn't close it on Android** (both). `src/components/ui/Sheet.tsx:117`. *Pull the filter sheet's handle.* `GestureHandlerRootView` inside the Modal, gesture on the handle only. Read. **Step 06:** fixed (000afde).
- **P2-56 The map credit is hidden** (both). `app/(tabs)/explore.tsx:184`, `app/event/new.tsx:490`. It is required by the map's terms. *Explore, Map, bottom right.* Draw it as app text above the tab bar. Read. **Step 06:** fixed (582dc40).

### Looks and accessibility (mostly for steps 07 to 09)
- **P2-57 Icon buttons have no names, and some targets are 20 dp** (both). `src/components/ui/AnimatedPressable.tsx:76`, `src/components/ui/Header.tsx:22`. *TalkBack on an event page.* Roles, required labels, selected states, 44 dp. Read. **Step 06:** partly fixed (000afde): icon buttons have names. **Step 07:** fixed: 48 dp targets, selected states on tabs, chips and segments.
- **P2-58 Text too faint** (both). `src/theme/palette.ts:95`, `src/components/ui/AppText.tsx:28`, `app/notifications.tsx:62`. Small grey is 2.3 to 2.7 to 1, "Approve" in dark 1.9 to 1; 4.5 is needed. *Look at any date or hint.* Darker faint ink, dark text on green in both themes, solid badges on photos. Run (computed). **Step 07:** fixed: every pair of roles is measured by `tests/unit/contrast.test.ts`, 4.5 or more.
- **P2-59 Disabled buttons look active** (both). `src/components/ui/AnimatedPressable.tsx:55`. *Three-letter title, tap Continue.* Handle `disabled` in the animation, and say what is missing. Read; seen in step 02. **Step 06:** fixed (000afde).
- **P2-60 Fixed heights cut off large text** (both). `src/components/ui/Button.tsx:25`, `src/components/ui/Input.tsx:50`, `src/components/ui/Chip.tsx:30`, `src/components/ui/SegmentedControl.tsx:49`. *Largest system font.* Minimum heights, wrapping rows, a font scale limit for badges. Run (computed). **Step 07:** fixed in the kit; seen at 200% on the emulator.
- **P2-61 Fields keep their active border** (both). `src/components/ui/Input.tsx:74`. *Fill in the register form.* Spread `...rest` before the component's own handlers. Read; seen in step 02. **Step 06:** fixed (000afde).

## Leads that were not problems
- **Poll closing time ignored**, **co-hosted parties missing from Profile**, **no video in chat messages**: true in the code, but no screen can create these. Handle them with the feature that does.
- **The event page's chat button**: works on live.
- **`event.timezone` is always Athens**: never read, so harmless by itself. The real fault is P2-15.
- **"Reset demo data" on live**: only resets the local demo.
- **Badges that pulse forever**: small, on the UI thread, and stopped when they leave the screen.
- **CARTO's 30 November date** in `APP.md`: the key is needed, but the date may mean something else on CARTO's pages.

## Not looked at
iOS, a release build, the live project and its console settings, dependency vulnerabilities, photo metadata from a real camera, and real speed on a phone.

### Final review (step 12)
- **P1-30 A loaded live screen was read out only as "Loading the party"** (both, Android). `app/event/[id]/live.tsx`, `app/user/[id].tsx`. Android kept the label of the loading view it reused. Seen in the emulator's accessibility tree. **Step 12:** fixed, the loading views have their own `key`.
- **P1-31 A blocked person could read a public party's street** (live). `firebase/firestore.rules`, `private/location`. The party itself was refused, its address wasn't. **Step 12:** fixed, with a rules test.
- **P1-32 A guest who was sent home could rewrite their thank-you, and the host got it in the morning** (live). `firestore.rules` (farewells), `functions/src/night.ts`. **Step 12:** fixed on both sides, with tests.
- **P2-66 A guest who left stayed on the door list** (live). The door still buzzed for them, and the host couldn't change the list. `functions/src/guests.ts`. **Step 12:** fixed, with a test.
- **P2-67 A job given back just before leaving stayed taken** (live). `functions/src/guests.ts`. **Step 12:** fixed. The exact timing has no test.
- **P2-68 Many wrong codes sent at the same moment pass the limit of ten an hour** (live). `functions/src/invites.ts`. Left: there are 31^6 codes, so guessing stays hopeless.
- **P2-69 A ring can claim up to five friends, whatever the guest said before** (live). `firestore.rules`, rings. Not confirmed, left: the host sees who stands there.
- **P2-62 A code opened before signing out was still on screen afterwards** (both). `app/_layout.tsx`. The next person saw the last one's code and not Welcome. **Step 12:** fixed, with a test.
- **P2-63 The demo city had no party "Tomorrow"** on some weekdays, and none after midnight (demo). It also broke a test at night. **Step 12:** fixed (`e_tomorrow`).
- **P2-64 A live party says "Yesterday, 21:12" after midnight** (both). `src/utils/datetime.ts`. Correct, but it reads oddly next to "Live now". Left: only wording.
- **P2-65 First names are the first word**, so "DJ Luna" becomes "DJ" ("DJ invites you") (both). Left: a real fix needs a separate first-name field.

## Run the proofs again
The scripts in `audit/` use only local emulators and a project id starting with `demo-`, which can't reach a real project. Copy them, both rules files and `firebase/functions` to a folder outside the repo, install `firebase-tools@13`, `firebase@12` and `@firebase/rules-unit-testing@5` there, and start `auth,firestore,storage,functions` with the ports in `audit/firebase.json`.

- `rules-attacks.mjs`: what a stranger or guest can do. The five "control" lines must say refused.
- `seed.mjs`, then `live-flows.mjs`: the flows with the functions. `hijack.mjs dm|read|crash`: P0-5 and P0-4. `address-leak.mjs`: P0-1, needs nothing.

On this machine (2026-12-30): use JDK 11 (`~/.jdks/corretto-11.0.25`), because `Android Studio\jbr` is incomplete and Java 21 fails here. Under Node 20.11, replace `universal-analytics/node_modules/uuid` with `uuid@8.3.2`. Set `FUNCTIONS_DISCOVERY_TIMEOUT=90`. Point `APPDATA` and `CLOUDSDK_CONFIG` at an empty folder, so the functions can't use saved Google credentials. The emulators don't enforce indexes.
