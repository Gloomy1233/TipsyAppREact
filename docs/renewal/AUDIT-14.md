# UI and UX audit, 2027-01-01

Every main screen looked at on the emulator. Material in full; pastel and neon on Home, live mode, party, chats, settings. Fixed unless it says open.

| Where | Look | What was wrong | Now |
|---|---|---|---|
| Parties without a photo | All, worst in Material | A door icon on a flat color | `PartyPoster`: a drawing for each of the 12 kinds, in three color sets |
| Home, top | All | A thin greeting, no focus | `HomeHero`: painted wall, large title by the hour, "Surprise me" opens a random party |
| Bottom bar | Material | Pale mark, a floating plus over the content | One bar in all looks: a strong mark that jumps, the plus in the middle |
| Live mode | All | Look-alike boxes, tabs like buttons, "Start the ending" first | Photo, `PageTabs`, game card, colored tiles, feed. The ending last until it starts |
| Live mode, games | All | Black although "Day" was chosen | Follows "Day". Dark with "Auto" and "Night" |
| Live mode, lower bar | All | Two wide buttons | A small one for the gallery, a wide one for the camera |
| Colors | Material | Periwinkle and grey-blue | Raspberry, apricot, plum. Nights are wine, not black |
| Requests, friends, search | All | The half that isn't chosen was as loud as the chosen one | `PageTabs` |
| Headings | Material | Thin Roboto | Roboto Black |
| Notice about the place | All | Blue | The look's own soft color |
| Party page, my own, live | All | Two main buttons | Guest list is quiet, live mode leads |
| "Three songs left" | All | Muddy brown panel | A card with an amber rim |
| Empty pages | All | A dark door | A round sign that pops in |
| The yes | All | Only a swing | Light bursts out behind it |
| Pressing | Material | Only a ripple | Gives and springs back, as elsewhere |
| Coming and going | All | Plain fades | `arrive` in `motion.ts`: pop, rise, drop, next, side |
| Clock and battery | All | White on white after live mode: the page below kept them | `ClockBar`, only for the page in front |

## Open
- `event/new`, `story`, `notifications`, `invites`, `door`, `sign`: only the colors, type and motion changed. Not looked at again.
- `requests`, `friends`, `search`: seen in Material by day only.
- The chat and the profile are tidy but plain.
- Party kinds on the map keep their small icons.
