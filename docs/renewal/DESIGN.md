# Tipsy's design

See it: `gallery` in the app (Settings, "Design gallery", development only) or `after/`.

## Where it is used
Dark rooms, bright streets, one hand, a glance of two seconds, 8% battery. So: large type, strong contrast in both themes, the main action at the bottom, nothing that moves for no reason, and no state told by color alone.

## Three directions
1. **Coat check.** Every party is a ticket stub with a number. Kraft and ink, perforated edges, wide numerals; tearing the stub is the way in; the map is a floor plan. *Strong object, but tickets mean buying, and Tipsy is about being let in.*
2. **Last light.** Paper-cut Athens at dusk: layered hills, one low sun that moves with the hour. Ochre and blue, soft serif, slow parallax; the map glows. *Beautiful, but it is a backdrop: it says nothing about what to do, and it costs battery.*
3. **The Door (chosen).** An Athens apartment house. Every party is a door in its own paint. You knock, it opens a crack, the host lets you in, the light falls on the floor. The map is a street of doors.

**Why the door:** it is the product's one promise, an address that opens for the right people. It answers "may I come in?" without words, it survives sunlight because it is a flat shape in a strong color, and later features (The Knock, At the Door, Named Keys) already need it.

## Principles
1. **The paint stays, the light changes.** One design. Six paints and the ink on them are the same day and night; only walls and the ink on walls turn. By day painted doors, by night lit windows.
2. **Shape says what it is.** Arch: a party. Circle: a person. Rounded square: information or an action. Never mixed. (Dots, counts and knobs are round too, but too small to be taken for anyone.)
3. **One way in.** One coral button per screen.
4. **Facts are plain.** Date, price, age: icon and words, no box, no pill. A pill can be tapped or says how things stand.
5. **Boldness in one place.** The door is loud. Everything around it is quiet.

## Color
Values only in `src/theme/palette.ts`; class names in `tailwind.config.js`.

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

## Type
**Sofia Sans Extra Condensed** 800 for titles: a street poster, so long party names fit at a size you can read while walking. **Commissioner** 400, 500, 600 for text. Both by Greek and Bulgarian type designers, both with Greek letters, both under the SIL Open Font License, which allows use in apps.

| `AppText` variant | Size/line | Grows up to |
|---|---|---|
| `hero` | 46/46 | 1.3× |
| `title` | 36/38 | 1.4× |
| `heading` | 26/29 | 1.6× |
| `subheading` | 17/23 semibold | no limit |
| `body`, `bodyMedium`, `bodySemibold` | 16/23 | no limit |
| `caption`, `captionMedium`, `label` | 14/19 | no limit |
| `micro` | 12/16 | no limit |

Heights are minimums and rows wrap, so nothing is cut at 200%.

## Space, corners, depth
- Tailwind's 4-point scale. Screen edge 16 to 20, inside a card 16, between sections 28 to 32.
- Corners: `sm` 10 (a sill: badges, thumbs), `lg` 18 (a room: cards, fields, buttons), `xl` 36 (a door: sheets, big photos). `xs` 8 and `inner` 14 are what is left inside a rim. Circles are people. Doors use `arch()`.
- Depth is a lighter wall and a hairline. One shadow (`useShadow`), only for what floats: a sheet, a message, a card on the map.
- Touch targets at least 48 dp, with `hitSlop` where the drawing is smaller.

## Icons
95 icons in one style: **an ink line and one patch of paint.** Lines from Lucide (ISC license); the patch and the movement are ours. `<Icon name="bell" />`.

- Named by meaning (`knock`, `place`, `addPerson`), not by drawing.
- The patch has the icon's usual paint. `paint={null}` gives the line alone, `onPaint` is for painted surfaces, `active` paints what is on.
- `play={value}` makes it move once when the value changes. Six movements for everything: `swing`, `turn`, `knock`, `light`, `travel`, `draw`.
- A new one: add it to `scripts/make-icons.cjs`, run `npm run icons`.

## Motion
**Doors swing on a hinge, lights come on, what needs you knocks. Nothing else moves by itself.** Values in `src/theme/motion.ts`.

| `duration` | ms | For |
|---|---|---|
| `press` | 120 | A finger goes down |
| `quick` | 200 | A chip, a tab, a message |
| `room` | 280 | A dialog, a sheet closing |
| `door` | 520 | A door |

- `ease.out` for coming and going, `ease.inOut` for moving, `ease.hinge` for doors. `spring.settle` after a finger, `spring.firm` where it must stop dead.
- Only transform and opacity, on the UI thread. Tabs don't slide.
- **Reduced motion:** doors and pills are simply where they belong, icons stand still, sheets fade.

## Haptics
One per action, in the same moment as the picture, never the only sign.

| Moment | Feel |
|---|---|
| Button, chip, tab | Light, or a selection tick |
| Start a party, go live | Medium |
| Let a guest in, check in, accept a friend, the address opens | Success |
| **Asking to come in** | **Knock-knock:** medium, 200 ms, light (`src/utils/haptics.ts`) |

## The signature
1. **The door that answers** (`src/components/door/Door.tsx`). Closed: not asked. Ajar, with light in the gap: you knocked. Open, light on the floor: you're in. Dark: over. The same door is the map pin, the frame of the cover photo, the address card, the empty state and the plus in the tab bar.
2. **Knocking.** "Request spot" opens a sheet with the party's door. Sending knocks twice, in the hand and on the wood, and the door opens a crack.

On the map: a door is a party, honey around it means live, a small house with a number is several. Tap a door and its card slides in; tap again and you are inside.

## Map
OpenFreeMap streets repainted from `palette.map`: walls of the app, pale roads, green parks, the sea in pool. No shop names or road numbers. Only doors have paint. A private address is a dashed circle, never a door.

## Words
- A friend who knows the host. Short, warm, never cute when something went wrong.
- Buttons say what happens: "Request spot", "Call it off", not "Submit". The same word from button to message.
- Errors say what happened and what to do, and don't apologize or blame.
- Sentence case. Commas, not dots or dashes between facts: "Fri 1 Jan, 19:00, Koukaki".
- A question that can't be undone names the thing and the harm: "Cancel Neon Nights? 24 guests will hear about it."

## States of every component
| State | Look |
|---|---|
| Pressed | 0.97 smaller; full rows get darker instead |
| Off | The paint goes out, the words stay readable |
| Loading | Three small doors light up in turn (`Loader`); lists show their own shapes (`Skeleton`) |
| Empty | A dark door, one line, the next thing to do |
| Error | Icon and words under the field, or `Problem` with "Try again" |

## Never
- Gradients on buttons, blurred glass, glow, floating blobs.
- Emoji as icons. In people's own words they are welcome.
- Cartoon people.
- CAPITALS for labels, pills around plain facts, dots between facts.
- A circle that isn't a person, an arch that isn't a party.
- Paint as text on a day wall, white on a paint, words on a photo without shade.
- A color value outside `palette.ts`.
- Movement nobody asked for.
