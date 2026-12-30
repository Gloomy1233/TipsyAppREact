# Tipsy 🥂

A social event platform for private and public parties — an Airbnb × Instagram × Eventbrite hybrid built with **React Native (Expo) + TypeScript + Firebase**.

Hosts throw parties; guests discover them nearby, request a spot, unlock the hidden address on approval, and live the night together — group chat, media wall, stories, polls and live reactions included.

---

## Quick start

```bash
npm ci --legacy-peer-deps
cp .env.example .env   # turns the demo backend on
npm start              # then press a (Android) / i (iOS) or scan with Expo Go
```

> Without `EXPO_PUBLIC_USE_DEMO=1` the app uses the **live** Firebase project written in `src/services/firebase/config.ts`.

No Firebase needed: with `EXPO_PUBLIC_USE_DEMO=1` the app boots a **bundled demo backend** — a fully seeded sample city (Athens) with users, live and upcoming events, chats, stories, notifications and auto-replying DMs. Tap **"Explore the demo city"** on the welcome screen.

> Local state persists between reloads. Reset it in **Settings → Reset demo data**.

## Connecting Firebase (production mode)

1. Create a Firebase project, enable **Auth (Email/Password)**, **Firestore**, **Storage**.
2. Put your web app config in `src/services/firebase/config.ts`.
3. Deploy the backend:

```bash
npm i -g firebase-tools && firebase login
firebase use <your-project-id>
npm run functions:install && npm run functions:build
npm run deploy:rules       # Firestore rules + indexes + Storage rules
npm run deploy:functions   # Cloud Functions (Node 22)
```

4. Restart Expo without `EXPO_PUBLIC_USE_DEMO`. The switch lives in `src/services/api/index.ts`; both backends implement the same `TipsyApi` contract (`src/services/api/types.ts`).

## Architecture

```
app/                      # Expo Router routes (screens only — no business logic)
  (auth)/                 # welcome, login, register, onboarding
  (tabs)/                 # home, explore (map+list), chats, profile
  event/                  # details, create wizard, live mode, requests, album, edit
  chat/[id], user/[id]    # conversation, public profiles
  story/, media/          # story viewer/composer, media viewer w/ comments
  notifications, friends, settings, search, requests, dashboard, edit-profile

src/
  components/
    ui/                   # design system: Button, Card, Sheet, Chip, Toast, …
    events|chat|social|media/   # feature components
  constants/              # categories, amenities, music genres, reactions
  hooks/                  # useEvents, useChats, useSocial, useSubscription, …
  services/
    api/                  # TipsyApi contract + demoApi + firebaseApi + seed
    firebase/             # SDK bootstrap (lazy), config, checked document reading
    errors.ts             # the one place errors are reported
    storage.ts            # sync local storage facade (AsyncStorage-backed)
  store/                  # zustand: auth, location, discovery filters
  theme/                  # palette tokens, ThemeProvider, NativeWind setup
  types/                  # fully-typed Firestore models
  utils/                  # geo (haversine/approximation), datetime, format

firebase/
  firestore.rules         # security rules — hidden addresses enforced here
  firestore.indexes.json  # composite indexes for every query the app makes
  storage.rules           # upload constraints (type, size, ownership)
  functions/              # Cloud Functions v2 (TypeScript)
  tests/                  # security rules tests on local emulators

tests/                    # flows through the real screens, and unit tests
```

### Key design decisions

- **Backend abstraction** — every screen talks to `TipsyApi`. The demo backend mirrors Firestore listener semantics (realtime pub/sub, optimistic-feeling latency), so swapping to Firebase changes zero UI code.
- **Hidden address system** — the public event document only ever stores an *approximate* location (offset deterministically ~500m). The exact address lives in `events/{id}/private/location`, readable only by the host and approved members (`firestore.rules`), and is merged client-side after approval.
- **Denormalized snapshots** — events, requests, chats and media embed small user snapshots (`displayName/handle/avatarUrl`) to keep feeds at 1 read per item.
- **Counters via Cloud Functions** — `counts.approved/pending/media` and chat `unread` are maintained server-side; clients can't tamper (rules freeze them).
- **State layering** — Zustand for session/device state (auth, location, filters), React Query for request/response data, raw listeners via `useSubscription` for realtime collections.
- **Event lifecycle** — a scheduled function flips `upcoming → live → ended` and sends "starting soon" reminders; clients also derive state locally (`deriveEventState`) so UI is correct even between ticks.

## Feature map

| Area | Highlights |
|---|---|
| Discovery | Map + list, distance steps (5km→∞), category/music/access/free/friends filters, search |
| Events | 4-step create wizard, hidden address, capacity, age gates, dress code, amenities, paid entry placeholder |
| Requests | Message the host, +1s, approve/reject/block, realtime host inbox |
| Live mode | Check-in, announcements, polls, floating emoji reactions, media wall, people-here list |
| Media | Event albums, staggered grid, likes + comments, stories with 24h expiry and progress viewer |
| Social | Friend requests, profiles with socials/interests, host ratings, verified badges |
| Chat | DMs + event group chats, typing indicators, read receipts, reactions, replies, image messages |
| Notifications | In-app inbox + FCM push with deep links, mark-all-read |
| Theming | Light/dark/system with a full token system, Sofia Sans + Commissioner type ramp |

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Expo dev server |
| `npm run setup` | Install the app, Cloud Functions and rules tests |
| `npm run check` | Types, lint, tests, demo city and security rules, all at once. Also runs on every push |
| `npm run typecheck` / `lint` / `test` / `test:rules` | One part of it. The rules tests need Java 11+ |
| `npm run functions:build` | Compile Cloud Functions |
| `npm run deploy:rules` | Deploy Firestore/Storage rules + indexes |
| `npm run deploy:functions` | Deploy Cloud Functions |

## Production checklist

- [ ] Add real FCM token registration (`expo-notifications` + `users/{id}.fcmTokens`)
- [ ] Media pipeline: thumbnails + compression (extension or sharp/ffmpeg function)
- [ ] Payments for paid entry (Stripe) — schema already carries `entry.price`
- [ ] Full-text search (Algolia/Typesense) behind `searchUsers`/event search
- [ ] Crashlytics + Analytics via a dev build (`expo-firebase-*` config plugins)
- [ ] Moderation dashboard over the `reports` collection
