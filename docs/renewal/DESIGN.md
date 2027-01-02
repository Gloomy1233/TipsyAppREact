# Tipsy's design

See it: `gallery` in the app (Settings, "Design gallery", development only) or `after/`.

## Where it is used
Dark rooms, bright streets, one hand, a glance of two seconds, 8% battery. So: large type, strong contrast in both themes, the main action at the bottom, nothing that moves for no reason, and no state told by color alone.

## Three directions
1. **Coat check.** Every party is a ticket stub with a number. Kraft and ink, perforated edges, wide numerals; tearing the stub is the way in; the map is a floor plan. *Strong object, but tickets mean buying, and Tipsy is about being let in.*
2. **Last light.** Paper-cut Athens at dusk: layered hills, one low sun that moves with the hour. Ochre and blue, soft serif, slow parallax; the map glows. *Beautiful, but it is a backdrop: it says nothing about what to do, and it costs battery.*
3. **The Door (chosen).** An Athens apartment house. Every party is a door in its own paint. You ask, it opens a crack, the host lets you in, the light falls on the floor. The map is a street of doors.

**Why the door:** it is the product's one promise, an address that opens for the right people. It answers "may I come in?" without words, it survives sunlight because it is a flat shape in a strong color, and later features (At the Door, Named Keys) already need it.

## Principles
1. **The paint stays, the light changes.** Three looks, each by day and by night. Inside a look the six paints and the ink on them never change; only walls and the ink on walls turn.
2. **Shape says what it is.** Arch: a door or a window of a party's house (its pin, its guests, its hours). Circle: a person. Rounded square: information, a photo or an action. Never mixed. (Dots, counts and knobs are round too, but too small to be taken for anyone.)
3. **One way in.** One coral button per screen.
4. **Facts are plain.** Date, price, age: icon and words, no box, no pill. A pill can be tapped or says how things stand.
5. **A photo is shown whole.** Never cut into a shape. It melts into the party's color at the bottom, and the words stand there.
6. **Boldness in one place.** The photo or the door is loud. Everything around it is quiet.

## Three looks
People choose at the first start (`app/look.tsx`) and in Settings. All three are warm: this is a party app. They share the layout, the bar, the posters and the movement. Material has its own icons, type, buttons and fields.

| | Pastel | Neon | Material |
|---|---|---|---|
| Idea | Soft paint on clean white cards | A few bright signs on black | Material 3 Expressive: heavy type, round shapes. **Not** Google's blues, the owner dislikes them |
| `action`, the main button and where I am | Coral | Hot pink `#FF4D8D` | Raspberry `#D13261`, by night `#FF7F9A` |
| `brand`, chosen and mine | Lilac | Violet `#A78BFF` | Apricot `#FFC08C` |
| Night walls | Aubergine | Black `#0A0A10` | Wine `#26121A` |
| Glow | None | Main button, chosen, live | None |
| Icons | Ink line and a patch of paint | The same | Material Symbols Rounded, filled when selected |
| Type | Sofia Sans, Commissioner | The same | Roboto Black and Roboto |
| A party's state | The door | The door | `StatusTile` |
| Map | Doors and houses | The same | Round pins and numbered circles |

- **Posters** (`PartyPoster`): what hangs where a party has no photo. A drawing for each kind, in `palette.posters`, the same by day and night. The party's id picks the colors. **Never a door or an icon on a flat color.** A new kind of party needs a drawing.
- **Home** opens with `HomeHero`: a painted wall, the largest words on the page, and "Surprise me".
- **Chats** open with `ChatsHero`, always on the second poster wall. A chat with something new is a card, the others are plain rows. Inside, `PartyWall` or `PersonWall` is behind the top.
- **A person has one paint** (`paintOf(name)`): their circle, the seal behind it, their name in a group and the wall of our chat.
- **Profile**: `ProfileCover` and `StatRow`. Without a cover photo `interestArt` picks the poster.
- **The bar** (`TabBar`) is one for all looks: the mark jumps to where you are. **Host** is a large circle that stands out of it, with a shadow (`HostButton`, also in the side menu). Nothing else floats over the content.
- **`PageTabs`** for the parts of one page, `SegmentedControl` for a choice.
- **`SegmentedControl`** is one shape in every look: a fully round track, and a round mark in `brand` that slides to what is chosen. All parts are the same shape, so none looks like a different button.
- **Wide windows:** text keeps a column of 720, pictures get more columns, and two things stand side by side from 860. Never stretch a phone page. The numbers are in `WEB.md`.
- **Shapes** (`src/utils/shapes.ts`): cookie, burst, beams, waves. For posters, the plus, empty pages and big moments.
- `palettes[look][theme]` in `palette.ts`. Corners and fonts are CSS variables (`--r-*`, `--font-*`), so `rounded-lg` and `font-display` follow the look by themselves.
- A component that is different in Material asks `useMaterial()` and lives in the same file (`Button`, `Chip`, `Input`, `SegmentedControl`, ...). Screens never ask, except `welcome.tsx`.
- `jobs.brand` and `jobs.action` in the palette: `action` is the one main button, `brand` is what is chosen.
- A card is white (or one step lighter by night) with the hairline `border-edge`, and `palette.lift` under it by day. The photo is on top of the card and the words are below it, never on it.

## Color
The hex values here are pastel. Values only in `src/theme/palette.ts`; class names in `tailwind.config.js`.

| Paint | Hex | Role | Means |
|---|---|---|---|
| Coral | `#E8827C` | `action` | The way in, and what waits for you: main button, counts |
| Lilac | `#EDCEFF` | `brand` | Chosen, and mine: selected tabs, my messages |
| Honey | `#E8BD7C` | `live`, `warning` | The lights are on: live, starting soon, waiting |
| Pistachio | `#BCD79A` | `success` | You're in, open, done |
| Pool | `#A3D3E6` | `info` | Where, and good to know |
| Rose | `#F6B4CB` | `accent` | People: likes, friends, news |

On doors a paint is the kind of party (`src/constants/events.ts`). `danger` is a cold crimson, only for what can't be undone.

Every hue has three uses:

| Use | Class | Text on it |
|---|---|---|
| Fill: the paint | `bg-brand` | `text-on-paint`, always |
| Mark: the hue as text or icon on a wall | `text-brand` | |
| Wash: a tinted wall | `bg-brand-soft` | `text-ink`, `text-ink-dim` or its own mark, never `text-ink-faint` |

| Walls and ink | Day | Night |
|---|---|---|
| `app`, behind everything | `#FBF5FE` | `#1E1026` |
| `surface`, cards and fields | `#FFFFFF` | `#2A1834` |
| `elevated`, sheets | `#FFFFFF` | `#372243` |
| `sunken`, tracks and wells | `#F3E6FA` | `#150A1B` |
| `ink`, `ink-dim`, `ink-faint` | `#2B1430` `#634A6B` `#78607F` | `#FBF1FF` `#CDB8D6` `#A992B3` |

**Contrast, measured** by `tests/unit/contrast.test.ts` (over 70 pairs per theme; text needs 4.5):

| Pair | Day | Night |
|---|---|---|
| Ink on walls | 14.1 to 16.9 | 13 to 17.5 |
| Ink-dim | 6.4 to 7.7 | 7.8 to 10.5 |
| Ink-faint | 4.6 to 5.6 | 5.1 to 6.8 |
| Marks on walls | 5.3 to 7.1 | 5.4 to 13.6 |
| Marks on their wash | 5.0 to 6.0 | 4.7 to 8.7 |
| Danger | 5.6 to 7.1 | 5.5 to 9.6 |
| Ink on a paint, both | coral 6.4, honey 9.6, rose 9.9, pool 10.5, pistachio 10.7, lilac 11.9 | the same |

New pair: add it to the test first. On photos: white on `bg-black/55`, or `photoShade` under the words.

Neon and every `stage` are in the same test, with the same limits.

## Type
**Sofia Sans Extra Condensed** 800 for titles: a street poster, so long party names fit at a size you can read while walking. **Commissioner** 400, 500, 600 for text. Both by Greek and Bulgarian type designers, both with Greek letters, both under the SIL Open Font License, which allows use in apps.

| `AppText` variant | Size/line | Grows up to |
|---|---|---|
| `hero` | 46/46 | 1.3× |
| `title` | 36/38 | 1.4× |
| `heading` | 20/26 semibold | 1.6× |
| `subheading` | 17/23 semibold | no limit |
| `body`, `bodyMedium`, `bodySemibold` | 16/23 | no limit |
| `caption`, `captionMedium`, `label` | 14/19 | no limit |
| `micro` | 12/16 | no limit |

Heights are minimums and rows wrap, so nothing is cut at 200%.

## Space, corners, depth
- Tailwind's 4-point scale. Screen edge 16 to 20, inside a card 16, between sections 28 to 32.
- Corners: `sm` 10 (a sill: badges, thumbs), `lg` 18 (a room: cards, fields, buttons), `xl` 36 (a door: sheets, big photos). `xs` 8 and `inner` 14 are what is left inside a rim. Circles are people. Doors use `arch()`.
- Depth is a lighter wall and a hairline. One shadow (`useShadow`), only for what floats: a sheet, a message, a card on the map, the door in the tab bar.
- Borders are thin: 1 on cards, also when live (then in honey).
- Touch targets at least 48 dp, with `hitSlop` where the drawing is smaller.

## Icons
114 icons in one style: **an ink line and one patch of paint.** Lines from Lucide (ISC license); the patch and the movement are ours. `<Icon name="bell" />`.

- Named by meaning (`place`, `bell`, `addPerson`), not by drawing.
- The patch has the icon's usual paint. `paint={null}` gives the line alone, `onPaint` is for painted surfaces, `active` paints what is on.
- `play={value}` makes it move once when the value changes. Six movements for everything: `swing`, `turn`, `bump`, `light`, `travel`, `draw`.
- A new one: add it to `scripts/make-icons.cjs`, run `npm run icons`. Then give it a Material Symbol in `scripts/make-material-icons.cjs` and run that with the folder of `@material-symbols/svg-400` (not a dependency: unpack it anywhere). Apache License 2.0.

## The app's own icon
The door, ajar, with light in it, on the lilac wash. Drawn by `scripts/make-brand.cjs` (`npm run brand`): app icon, Android's adaptive and one-color versions, splash, notification icon, store graphics. Never edit the PNG files. The splash has the wall of the day or the night.

## Motion
- **Things arrive, they don't fade in**: `arrive.pop` for small things, `rise` for cards, `next` for the next step, `drop` for messages, `side` for bars. `spring.pop` overshoots a little: selections, presses, badges. Large surfaces use `firm`.
**Doors swing on a hinge, lights come on, what needs you taps twice. Nothing else moves by itself**, except a party that is on right now and mine: `Beat` (three bars) dances on its card on Home and in live mode, and `PartyLights` swing behind its name until the last songs. Both move for a while when you come to the page, then rest: **nothing moves without an end**, because every frame redraws the whole page and that is battery. Use `useSway` for anything like it. Values in `src/theme/motion.ts`.
- **`Burst`, paper in the air, is for what people did**, never for opening a page: let in, arrived, met somebody, a row of three, a whole house. `useGrew` tells what happened while you look from what was there before.
- No sound: a party is loud already, and a phone that plays by itself is rude.

| `duration` | ms | For |
|---|---|---|
| `press` | 120 | A finger goes down |
| `quick` | 200 | A chip, a tab, a message |
| `room` | 280 | A dialog, a sheet closing |
| `door` | 520 | A door |

- `ease.out` for coming and going, `ease.inOut` for moving, `ease.hinge` for doors. `spring.settle` after a finger, `spring.firm` where it must stop dead.
- Only transform and opacity, on the UI thread. Tabs don't slide.
- What moves and why: your check-in strip closes up, a poll's bars go where the votes went, a door in "Parties you asked for" stands as the answer does. Rows in long lists don't animate.
- **Reduced motion:** doors and pills are simply where they belong, icons stand still, sheets fade.

## Haptics
One per action, in the same moment as the picture, never the only sign.

| Moment | Feel |
|---|---|
| Button, chip, tab | Light, or a selection tick |
| Start a party, go live | Medium |
| Let a guest in, check in, accept a friend, the address opens | Success |
| **Asking to come in** | **Two taps:** medium, 200 ms, light (`twoTaps` in `src/utils/haptics.ts`). Downstairs rings feel the same, twice |

## Photos and video
- `PartyPhoto`: the photo over a painted wall with the party's sign, so there is never an empty box. `WallFade` melts it into what is under it. Tap the event page's photo: `PhotoViewer` shows all of it.
- `useClip`, `ClipView`, `ClipButtons`: a video plays by itself without sound, over and over, only while it is seen, always with stop and sound. With reduced motion it waits for a tap. Its still lies under it.

## How full, how long
- `Windows`, `GuestMeter`, `GuestHouse`: the house from the street. A window lights up as people come, coral when full. Always with the number: "19 of 35 going".
- `Countdown`: days, hours, minutes, seconds in four arches, until the doors open.

## The signature
In Pastel and Neon. Doors stand only where somebody asks, waits or is let in; lists and cards show photos.
1. **The door that answers** (`src/components/door/Door.tsx`). Closed: not asked. Ajar, with light in the gap: you asked. Open, the leaf swung out and light on the floor: you're in. Dark: over. The same door is the map pin, the address card, the empty state and the raised plus in the tab bar.
2. **Asking.** "Ask for a spot" opens a sheet with the party, a message and friends. Sending taps twice in the hand, and the door opens a crack.
3. **The yes.** Once, the door fills the screen: two taps from inside, and it swings open into "You're in". About 2 seconds, and a tap skips it. A no has no door and no sound.

On the map: a door is a party, honey around it means live, a small house with a number is several. Tap a door and its card slides in; tap again and you are inside.

## Map
OpenFreeMap streets repainted from `palette.map`: walls of the app, pale roads, green parks, the sea in pool. No shop names or road numbers. Only doors have paint. A private address is a dashed circle, never a door.

## Words
- **Nobody knocks.** You *ask for a spot*, and downstairs you *ring*. The knock, a rhythm for fun, was taken out on 2027-01-02: even explained, people took it for the way to say "I'm here".
- Every feature is explained in `copy.explain`: what it is, whether you need it, how it goes, why. `<InfoButton topic="ask" />` opens it, and `/guide` lists them all. A new feature gets a topic.
All in `src/copy/en.ts`. One word for each thing:

| We say | Never |
|---|---|
| Party | Event |
| Ask for a spot | Request to join |
| Let in, pass | Approve, decline |
| Take back (a request), call off (a party) | Cancel |
| Be friends | Add friend, connect |
| What's new | Notifications |

- A friend who knows the host. Short, warm, never cute when something went wrong.
- Buttons say what happens: "Ask for a spot", "Call it off", not "Submit". The same word from button to message.
- Errors say what happened and what to do, and don't apologize or blame.
- Sentence case. Commas, not dots or dashes between facts: "Fri 1 Jan, 19:00, Koukaki".
- A question that can't be undone names the thing and the harm: "Call off Neon Nights? 24 guests will hear about it."

## States of every component
| State | Look |
|---|---|
| Pressed | 0.97 smaller; full rows get darker instead |
| Off | The paint goes out, the words stay readable |
| Loading | Three small doors light up in turn (`Loader`); lists show their own shapes (`Skeleton`) |
| Empty | A dark door, one line, the next thing to do |
| Error | Icon and words under the field, or `Problem` with "Try again" |

## Never
- Gradients on buttons, blurred glass, floating blobs. Glow in pastel, or on plain information in neon.
- A party's photo cut into an arch or a strip.
- Emoji as icons. In people's own words they are welcome.
- Cartoon people.
- CAPITALS for labels, pills around plain facts, dots between facts.
- A circle that isn't a person, an arch that isn't a party.
- Paint as text on a day wall, white on a paint, words on a photo without shade.
- A color value outside `palette.ts`.
- Movement nobody asked for.

## For everyone
- Every tap target has a name and a role: `tests/flows/spoken.test.tsx` opens all screens and checks. At least 48 high, with `hitSlop` where it looks smaller.
- Contrast is computed for all looks in `tests/unit/contrast.test.ts`.
- Text may grow to 200%: heights are minimums, rows wrap, nothing important is cut.
- A button beside a row, never in it: a button inside a button can't be reached by a screen reader.
- Nothing runs away: with a screen reader on, stories wait (`useScreenReader`).
