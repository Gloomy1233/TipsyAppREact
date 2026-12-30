# Tipsy: what the app is and where everything lives

Updated in step 05. Written in step 02 (2026-12-29) from the code and from using the app in Expo Go on `Pixel_8_Pro_API_34` with the **demo** backend. The **live** (Firebase) backend was read, never run. Screenshots: `docs/renewal/before/`. The demo data was rebuilt in step 03, so counts and faces in the screenshots differ.

Marks: **[seen]** seen on the emulator. **[tested]** reproduced offline with the installed library. **[code]** read in the code only, so step 04 must confirm it.

## What it is

**The code proves:** a phone app for parties. Hosts publish an event with a hidden address. Guests find it in a list or on a map and send a join request with an optional message and up to 5 plus-ones. The host approves or passes. Approval unlocks the address and the group chat. On the night there is a live mode with check-in, announcements, polls, emoji reactions and a photo wall. Around that: stories, friends, direct messages and an in-app inbox.

**Inferred:** it is for people in their twenties in Athens (seed data, `EUR`, fixed `Europe/Athens` timezone, 18+ as the default age) who host or attend house parties. The problem: a host wants new guests without publishing their home address, and a guest wants to know what is on tonight.

**Most valuable moment (inferred):** the approval. The host taps Approve, the guest sees "You're in", and the address and chat open. Everything else supports that moment.

## Run and look around

- Start with `EXPO_PUBLIC_USE_DEMO=1` (see `CLAUDE.md`). Without it the app uses the live project.
- "Explore the demo city" signs in as `u_me` (Alex). On the login screen any email signs in as Alex, and `<handle>@tipsy.demo` signs in as that seed user, e.g. `maria.k@tipsy.demo` (`signIn` in `src/services/api/demoApi.ts`).
- Open any screen: `adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081/--/<route>" host.exp.exponent`
- The demo city has every state ready to open: ids, routes and people are in `DEMO.md`. The data is in `src/services/api/seed/`: `city.ts` (helpers), `people.ts`, `parties.ts`, `guests.ts`, `talk.ts`, `nights.ts`, `social.ts`, and `buildDemoCity()` in `index.ts`. `npm run demo:check` checks it.
- Live mode and event cards pulse forever, so `uiautomator dump` is slow or fails there. Tap by coordinates.

## Screens

State is for the demo backend unless it says live. "Data" names hooks from `src/hooks/` or `TipsyApi` methods.

| Route | File | Purpose | Data | State |
|---|---|---|---|---|
| `/` | `app/index.tsx` | Redirects to welcome, onboarding or home | `authStore`, `onboardingDone` key | Works |
| `/welcome` | `app/(auth)/welcome.tsx` | First screen, 3 buttons | `signInAsDemo` | Works |
| `/login` | `app/(auth)/login.tsx` | Email and password | `signIn` | Partial: no password reset |
| `/register` | `app/(auth)/register.tsx` | Name, handle, email, password | `isHandleAvailable`, `signUp` | Partial: no age, terms or email check |
| `/onboarding` | `app/(auth)/onboarding.tsx` | Role, up to 8 interests, location | `updateProfile`, `locationStore` | Partial: role and interests change nothing later |
| `/home` | `app/(tabs)/home.tsx` | Stories, pending strip, live, featured, soon | `useFeaturedEvents`, `useDiscoveryEvents`, `useMyRequests`, `useNotifications` | Works; Featured is empty on live |
| `/explore` | `app/(tabs)/explore.tsx` | List or map, search, chips, filter sheet | `useDiscoveryEvents`, `discoveryStore` | List works, **map broken** |
| `/chats` | `app/(tabs)/chats.tsx` | Chat list, 3 tabs | `useChats` | Works; live timestamps broken |
| `/profile` | `app/(tabs)/profile.tsx` | Me: stats, hosting, attending | `useMyProfile`, `useHostedEvents`, `useAttendingEvents`, `useFriendships` | Works |
| `/event/new` | `app/event/new.tsx` | 4-step wizard: Basics, Vibe, Where, Rules | `useCreateEvent`, `src/utils/geocoding.ts` | Works, map broken, no draft |
| `/event/[id]` | `app/event/[id]/index.tsx` | Details and one main action by state | `useEvent`, `useEventMembers`, `useMyRequestFor`, `useRequestToJoin` | Partial: map, chat button, playlist |
| `/event/[id]/edit` | `app/event/[id]/edit.tsx` | Title, text, capacity, dress code, rules, cancel | `useUpdateEvent`, `useCancelEvent` | Partial: no date, place, cover, price, access |
| `/event/[id]/requests` | `app/event/[id]/requests.tsx` | Host approves, passes, blocks, messages | `useEventRequests`, `useRespondToRequest` | Works; decisions can't be undone |
| `/event/[id]/live` | `app/event/[id]/live.tsx` | Feed, wall, people, reactions, camera | `useEventMedia`, `subscribeAnnouncements`, `subscribePolls`, `checkIn` | Works in dark, **unreadable in light** |
| `/event/[id]/album` | `app/event/[id]/album.tsx` | All event media, upload | `useEventMedia`, `uploadMedia` | Works; videos don't play |
| `/chat/[id]` | `app/chat/[id].tsx` | Messages, replies, reactions, photos | `useChat`, `useMessages`, `useSendMessage` | Partial: keyboard covers the input |
| `/media/[id]?eventId=` | `app/media/[id].tsx` | One photo, likes, comments, delete | `useEventMedia`, `useMediaComments` | Works; needs `eventId`; no video |
| `/story/[ownerId]` | `app/story/[ownerId].tsx` | Full-screen stories, 5 s each | `useStories`, `markStoryViewed` | Works for photos, video is a still |
| `/story/new` | `app/story/new.tsx` | Pick media, tag an event, post | `postStory` | Works; opens the picker by itself |
| `/user/[id]` | `app/user/[id].tsx` | Someone's profile, add friend, message, report | `useProfile`, `useFriendshipWith` | Partial: followers and rating never change |
| `/dashboard` | `app/dashboard.tsx` | Host numbers, live and upcoming events, tips | `useHostedEvents` | Works; only reachable from a gauge icon on Profile |
| `/edit-profile` | `app/edit-profile.tsx` | Photo, name, bio, age, socials, interests | `updateProfile` | **Broken**: photo, and saving on live |
| `/friends` | `app/friends.tsx` | Friends and requests | `useFriendships` | Works; Remove has no confirmation |
| `/notifications` | `app/notifications.tsx` | In-app inbox with deep links | `useNotifications` | Works; no error state |
| `/requests` | `app/requests.tsx` | My join requests | `useMyRequests`, `getEvent` | Works |
| `/search` | `app/search.tsx` | People and events | `useUserSearch`, `useDiscoveryEvents` | Works; on live, people match by handle only |
| `/settings` | `app/settings.tsx` | Theme, privacy switches, demo reset, sign out | `updateProfile`, `ThemeProvider` | Partial: the four privacy and push switches do nothing useful |

Layouts: `app/_layout.tsx` (fonts, storage, providers, root stack), `app/(auth)/_layout.tsx`, `app/(tabs)/_layout.tsx` (custom tab bar, center + opens `/event/new`).

## Flows

**1. Launch and sign-in**
1. `app/_layout.tsx` loads fonts and local storage, seeds the demo data, starts `authStore`. After 12 s it shows the app anyway.
2. `getApi()` in `src/services/api/index.ts` picks the backend: demo if `EXPO_PUBLIC_USE_DEMO=1`, if Firebase isn't configured (it always is, the values are hardcoded), or if the user chose the demo city.
3. `app/index.tsx` redirects. Onboarding is remembered per device, not per user.

**2. Guest joins a party (the core)**
1. Home or Explore: `listDiscoveryEvents(coords, filters)`. Most filtering is done on the phone.
2. `/event/[id]`: details, `src/components/events/LocationPrivacyCard.tsx`, a circle on the map, "Request to join".
3. The sheet calls `requestToJoin`, which writes `eventRequests/{eventId}_{userId}` as `pending`. On live, `onRequestCreated` counts it and notifies the host.
4. The host approves in `/event/[id]/requests`. On live, `onRequestDecided` adds `eventMembers`, chat membership, counters and a notification.
5. The guest's realtime listeners update: "You're in", exact address with Copy, chat button.

**3. Host creates a party**
1. The + button opens the wizard. Each step has its own `stepValid` check. At least one music genre is required.
2. Where: address search or dragging the pin fills in the fields through Nominatim.
3. `createEvent` writes, in one transaction, the public event (approximate location only), `private/location`, the host's member row and the group chat.

**4. The night**
1. An event is live when the time says so: `deriveEventState` in `src/utils/eventState.ts`. The stored status is meant to be changed by the `eventStateTick` function.
2. `/event/[id]/live`: check in, read announcements, vote (`src/components/events/PollCard.tsx`), send reactions (`src/components/events/LiveReactionOverlay.tsx`), add photos to the wall.
3. The host also gets Announce and New poll. Afterwards the album stays.

**5. Chat**
1. Event chats open on approval. A DM opens from a profile, the friends list or a request (`ensureDmChat`, id `dm_{low}_{high}`).
2. `src/components/chat/ChatComposer.tsx` sends, `src/components/chat/MessageBubble.tsx` renders, long press gives reactions and reply. In the demo, DMs answer by themselves.

## Data

Types: `src/types/models.ts`. Rules: `firebase/firestore.rules`. Client code: `src/services/api/firebaseApi.ts`. Functions: `firebase/functions/src/index.ts`. The demo keeps the same shapes in one object in local storage. It rebuilds itself about 10 hours after it was made, or when `SEED_VERSION` changes, and keeps what was created in the app.

| Collection | Main fields | Read | Client write | Used by |
|---|---|---|---|---|
| `users/{uid}` | handle, displayName, bio, avatar and cover, role, age, interests, socialLinks, isVerified, stats, settings, lastLocation, fcmTokens | Any signed-in user, all fields | Own, except handle, isVerified, stats | Profile, user, search |
| `handles/{handle}` | userId | Everyone | Create own | Register |
| `events/{id}` | host snapshot, title, description, category, coverUrl, startsAt, endsAt, capacity, counts, minAge, rules, amenities, music, dressCode, entry, visibility, status, location.approx, city, coHostIds, isFeatured | Signed in if public or private; otherwise host or member | Host, except counts and hostId | Home, explore, event |
| `events/{id}/private/location` | exact, address, postalCode | Host, member | Host | Event details |
| `events/{id}/announcements` | text, pinned | Host, member | Host | Live |
| `events/{id}/polls` | question, options with votes, votedBy | Host, member | Members may rewrite the whole poll | Live |
| `events/{id}/reactions` | emoji, userId | Host, member | Members create | Live |
| `eventRequests/{event_user}` | user snapshot, message, plusOnes, status | Guest, host | Guest creates or cancels, host decides | Requests |
| `eventMembers/{event_user}` | role, user snapshot, checkedInAt | Any signed-in user | Host's own row, own check-in | Event, live, profile |
| `chats/{id}` | type, participants, lastMessage, unread, typing, mutedBy | Participants | typing, unread, mutedBy, updatedAt | Chats |
| `chats/{id}/messages` | text, mediaUrl, replyTo, reactions, readBy | Participants | Create own, reactions, readBy | Chat |
| `media/{id}` and `/comments` | url, kind, caption, likedBy, counts | Members; comments by any signed-in user | Members create, like; owner edits caption | Wall, album, viewer |
| `stories/{id}` | url, kind, eventId, expiresAt, viewedBy | **Any signed-in user** | Own; anyone may change viewedBy | Story rail, viewer |
| `friends/{low_high}` | userIds, requestedBy, status, users | Both people | Request, accept, remove | Friends |
| `notifications/{id}` | type, title, body, data, read | Own | `read` only | Inbox |
| `reports/{id}` | targetType, targetId, reason | Nobody | Create | Flag buttons |

- **Storage** (`firebase/storage.rules`): `users/`, `eventCovers/`, `media/`, `stories/`, `chatMedia/`. Any signed-in user can read every file. Limits are 8 to 100 MB. Nothing is resized.
- **Functions:** `onRequestCreated`, `onRequestDecided`, `onMessageCreated`, `onEventUpdated`, `eventStateTick` (every 5 min), `purgeExpiredStories` (hourly), `onMediaCreated`, `onMediaLiked`, `onFriendRequestCreated`, `onFriendAccepted`, `onAnnouncementCreated`.
- **Copied fields:** events, requests, members, chats and media carry copies of names and photos. Nothing updates them on live.
- **On the device** (`src/services/storage.ts`, AsyncStorage): theme, onboarding done, demo session, last location, filters, demo data, backend choice.

## Structure

- **Backend contract:** `src/services/api/types.ts` (`TipsyApi`), implemented by `demoApi.ts` and `firebaseApi.ts`. Firebase starts in `src/services/firebase/app.ts`, with keys in `src/services/firebase/config.ts`. Lint refuses Firebase imports outside `src/services/`.
- **Reading documents:** `src/services/firebase/converters.ts` has one zod model per type in `models.ts`. `readDoc` and `readDocs` check a document, convert all times to epoch ms and fill in decorative fields. A document without its essentials is reported and skipped. Add new fields there too, or they are dropped.
- **Errors:** `reportError(error, where)` in `src/services/errors.ts` is the only place. It writes to the device log and sends nothing anywhere. It gets uncaught errors, failed queries and mutations, refused listeners and malformed documents. `src/components/ErrorBoundary.tsx` shows a crashed screen as "Well, that killed the vibe" with Try again and Go back; every navigator uses it through `screenLayout`, and `AppErrorScreen` is the last resort in `app/_layout.tsx`.
- **State:** zustand in `src/store/` (`authStore`, `locationStore`, `discoveryStore`). React Query for one-off reads. `src/hooks/useSubscription.ts` for listeners; it has no error value, so a refused read looks like endless loading.
- **Hooks:** `useEvents.ts`, `useChats.ts`, `useSocial.ts` (profiles, friends, inbox, stories, media), `useMediaPicker.ts`, `useCountdown.ts`.
- **Navigation:** Expo Router with typed routes, scheme `tipsy`. Screens don't check who may see them; only the rules and the demo's address redaction do.
- **Styling:** NativeWind classes on CSS variables. Colors in `src/theme/palette.ts` (light and dark), names in `tailwind.config.js`, switching in `src/theme/ThemeProvider.tsx`. Fonts: Unbounded for titles, Inter for text.
- **Shared components** (`src/components/ui/`): AnimatedPressable (base of every tap), AppText, Avatar, Badge, Button, Card, Chip, DistanceSlider, EmptyState, Header and IconButton, Input, ListRow, Screen, SegmentedControl, Sheet, Skeleton, Stepper, Toast.
- **Feature components:** `events/` (EventCard, EventRow, AddressSearchField, LocationPrivacyCard, PollCard, LiveReactionOverlay), `chat/`, `media/MediaGrid.tsx`, `social/` (StoryRail, UserRow), `maps/OsmMap.tsx`.
- **Fixed lists:** `src/constants/events.ts` (12 categories, 15 amenities, 12 genres, reactions, distances, dress codes).
- **Helpers:** `src/utils/` (`geo.ts`, `geocoding.ts`, `datetime.ts`, `eventState.ts`, `format.ts`, `mediaUrl.ts`).
- **Native modules in use:** WebView, location, image picker, date picker, haptics, clipboard, blur, gradient, reanimated, FlashList, expo-image. All run in Expo Go.
- **Builds:** `app.json`, `eas.json` (development, preview, production). Id `app.tipsy.mobile`.

## Checks

`npm run check` runs all of these at once, in about a minute. GitHub runs it on every push (`.github/workflows/check.yml`).

| Part | Where | Covers |
|---|---|---|
| Types | `tsconfig.json`, `firebase/functions/tsconfig.json` | App, tests and Cloud Functions |
| Lint | `eslint.config.js` | Expo's rules, no `any`, no Firebase outside `src/services/`. Warnings fail |
| Flows | `tests/flows/` | The real screens on the demo backend: sign-in, asking and approving, creating a party, the night, chat, crashes |
| Units | `tests/unit/` | Party states, distances, dates, prices, document converters |
| Demo city | `scripts/check-demo.cjs` | Every state exists |
| Rules | `firebase/tests/rules.test.mjs` | Firestore and Storage rules on local emulators. Needs Java 11 or newer; the runner finds it |

- In flow tests, `openApp(route, handle)` from `tests/app.tsx` opens the app as someone from `DEMO.md`. Time is faked: use `findBy…` to wait.
- A known hole in the rules is written `hole("P0-1", …)`. The run fails once it is fixed, until you turn it into a normal test.
- **Live code on local emulators:** start auth, firestore and storage from `firebase.json`, then the app with `EXPO_PUBLIC_EMULATOR_HOST=127.0.0.1` and without `EXPO_PUBLIC_USE_DEMO`. On an Android emulator also run `adb reverse` for 9099, 8080 and 9199. It uses the project id `demo-tipsy`, which can't reach the live one.
- Not covered: `firebaseApi` itself, the Cloud Functions' behavior, iOS, and how anything looks.

## Outside services

| Service | Where | Limits and terms (checked 2026-12-29) |
|---|---|---|
| CARTO dark tiles | `src/components/maps/OsmMap.tsx` | **An API key is now required.** Keyless use ended 30 November 2026. Free to 1M requests a month for commercial use, 5M for non-commercial. Attribution must stay visible |
| Leaflet 1.9.4 | Same file, loaded from unpkg.com | No version check, needs the network, one WebView per map |
| Nominatim (addresses) | `src/utils/geocoding.ts` | At most 1 request a second for the whole app, and **search-as-you-type is forbidden**. `AddressSearchField` does exactly that (450 ms delay) |
| Firebase Auth, Firestore, Storage, Functions | `src/services/firebase/`, `firebase/` | Email and password only. Functions need the paid Blaze plan |
| FCM push | `notify()` in `firebase/functions/src/index.ts` | The sending half only; the app never registers a token |
| Unsplash | Welcome photo, seed images | Hotlinked, so the first screen needs the network |

No analytics, crash reporting, payments, or Google or Apple sign-in.

## Promised but missing

**The interface offers it, but it does nothing**
- Invite-only events: "you send the invites", but there is no invite or share anywhere. After publishing, the toast says "Guests nearby can now find it" **[seen]**.
- Switches for Discoverable, Show my distance, Allow friend requests: saved, never read. Push notifications: read by the functions, but no push can arrive.
- Playlist chip, social chips on profiles, photos inside a chat: not tappable.
- "Rate & follow your favorite guests" (dashboard tip): no rating or following exists. Followers and rating stay at zero on live.
- "Private: details stay minimal until approved" and "Public address: everyone can see the exact address": neither happens on live **[code]**.
- "Friends attending" filter: works in the demo, ignored by `firebaseApi`.
- Paid entry: a price label only. The form says so.
- Report: one tap, no reason, no confirmation. A host can report their own event. Nobody reviews reports.
- "Tune your feed" (interests) and the host/guest role: never used.
- Age limit: shown, never enforced. An account with no age requested a 21+ party **[seen]**.

**In the code, but no screen uses it**
- Fields and types: drafts, co-hosts (no way to add one), maxAge, gallery, interested, muted chats, pinning an announcement (only shown if already pinned), report reasons, text on wall photos, following, video messages.
- The `draftEvent` storage key, kept for P1-11.
- Packages installed but not imported, kept for planned work: `@react-native-community/netinfo` (P1-23), `expo-notifications` (feature 01), `expo-secure-store` (P2-48), `expo-video` (video playback).

## What the app will need

Ordered by how much it hurts a real user.

1. **Trust and safety:** a hidden address that can't be worked out, enforced age limits, blocking a person (today only per event), real reports and someone to read them, a way to remove an approved guest.
2. **A working map**, and address search that follows the provider's terms.
3. **Push notifications.** Approval is the key moment, and today a guest learns of it only by opening the app.
4. **Invites and sharing.** An invite-only party can't have guests, and there is no link to send a friend.
5. **Account basics:** password reset, email check, account deletion (both stores require it), terms and privacy policy, Google and Apple sign-in.
6. **Working on the live backend:** profile saving, photos, comments, long chats, event status. Several fail there while the demo looks fine.
7. **Host tools:** change date and place, guest list, waitlist, capacity that holds, entry check at the door, co-hosts, drafts, repeat an event.
8. **Guest tools:** directions to the address, add to calendar, date filter (tonight, weekend), saved events, re-request after cancelling.
9. **Interface:** readable light theme in live mode, error and offline states, visible disabled buttons, accessibility labels (there are none in the app), video playback.
10. **Backend health:** server-side search and distance, smaller images, copied names kept fresh, storage cleanup, crash reporting.

## First-time user notes [seen]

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
