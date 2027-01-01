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
| Door, for the host | All | The light for "someone is downstairs" only reached the title bar: the page covered it | The whole screen lights up |
| Door, for guest and host | All | A bare door, in Material a party popper | A bell |
| `StatusTile` | Material by night | Pale icon on pale paint | Dark ink, as on every paint |
| `SegmentedControl` | Material | What is chosen had the color of the main button, right above it in "Invites" | Apricot, like chips |
| Parties you asked for | Material | "Got a code?" cut the title | A key icon with that name |
| Chats | All | A small title, every row alike | `ChatsHero`: painted wall, two people talking, how many chats have something new. Those stand up as cards |
| A chat | All | Bare top, names in one color, announcement like a note | The party's photo or the person's own color on top, a color for each sender, announcements as posters, large emoji without a bubble |
| Profile | All | No cover photo was an empty box. Small name, grey numbers | A poster for what they're into, the name as large as a party's, a seal behind the face, numbers on paint, `PageTabs` |
| Profile, scrolled | All | Words ran into the clock | `ClockFade` |
| Parties without a photo, in lists | All | Another poster color than on their own page | `EventRow` and `ChatFace` pass the party's id |

Looked at in all three looks, nothing else found: hosting a party, stories (watching and new), what's new, invites, door, sign, asked for, friends, search. Each look by day or by night, not every screen in both.

## Open
- Party kinds on the map keep their small icons.
