# Store listing, draft

Written on 2026-12-31 for Google Play. Limits read that day on Google's and Apple's own pages. Copy each block as it is. `node scripts/check-listing.cjs` counts the letters.

## Google Play

**App name** (30)
```text name max=30
Tipsy: House Parties Nearby
```

**Short description** (80)
```text short max=80
Find a party near you, ask for a spot, get the address once the host says yes.
```

**Full description** (4,000)
```text full max=4000
Tipsy is for house parties, rooftops and small nights out: the ones that aren't on a poster. Find a party near you, tell the host who you are, and get the address when they let you in.

For guests
• See what's on tonight, tomorrow or this weekend, as a list or on a map.
• Ask for a spot, say hello, and bring friends by name.
• Tap "I'm downstairs" when you're at the street door, and the host comes down.
• Once you're in, the address opens, with directions and which bell to ring.
• Got a code? Type it in and take your key.

For hosts
• Your street stays hidden. Only the guests you let in see it, and it closes again after the party.
• Decide who comes: see who is asking and who they bring, then let them in or pass.
• Count heads before the night, and ask again if someone is silent.
• See who is downstairs, and let friends look after the door.
• End the night kindly: three last songs, and the room picks the final one.
• Hang a note in the lift, so a neighbour can tell you it's too loud before anyone gets angry.

On the night
• Group chat, stories, polls and a shared photo wall for everyone on the list.
• Check in at the door and see who is already here.
• The album stays when the party is over.

Your privacy
• Your position stays on your phone. No host, guest or friend sees it.
• No ads and no trackers.
• Block or report anyone, and delete your account in the app whenever you like.

Not sure yet? Look around a made-up Athens full of parties first. No account needed.

Tipsy is for people of 18 and over. Hosts run their own parties and take no payments through the app. Look after yourself and each other, and get home safe.
```

**What's new** (500)
```text new max=500
The first Tipsy in the store.
• Find parties near you and ask for a spot
• Host your own, with an address that stays hidden until you let someone in
• Chat, stories, polls and a photo wall for the night
• Codes for friends, a door that rings, and three last songs
Tell us what's missing: the address is on this page.
```

| Field | Answer | Why |
|---|---|---|
| Category | Social | Profiles, chat and friends are the core. "Events" is for tickets. Social asks for child safety standards: `web/child-safety/` |
| Tags | Pick from Play's own list, closest to social networking and events | |
| Contact email | yours | Shown publicly |
| Website | `https://tipsyreact.web.app/` | |
| Privacy policy | `https://tipsyreact.web.app/privacy/` | |
| Price | Free, no in-app purchases, no ads | |

**Pictures**
| File | For | Size asked for |
|---|---|---|
| `graphics/play-icon-512.png` | App icon | 512 × 512, up to 1 MB |
| `graphics/feature-graphic-1024x500.png` | Feature graphic | 1024 × 500 |
| `screenshots/*.png` | Phone screenshots, in the order of their numbers | 2 to 8, 9:16, each side 320 to 3,840 px, up to 8 MB |

They show the release build in the demo city: made-up people, stock photos.

## App Store (iPhone), for later
The iPhone version was never built or tried. Screenshots must come from an iPhone: 1260 × 2736, 1290 × 2796 or 1320 × 2868.

**Name** (30)
```text ios-name max=30
Tipsy: House Parties Nearby
```
**Subtitle** (30)
```text ios-subtitle max=30
Ask for a spot, get let in
```
**Keywords** (100, no spaces)
```text ios-keywords max=100
event,nightlife,host,guest,list,friends,invite,rooftop,tonight,meet,people,city,athens,night,out
```
**Promotional text** (170)
```text ios-promo max=170
Behind one of these doors is your night. Find a party near you, ask for a spot, and get the address when the host lets you in.
```
The full description above fits here too.

## Words to keep out
No "best", "top", "number one", "free" or "download now" in name, icon or short text, no emoji there, no other apps' names. Nothing about getting drunk: both stores refuse apps that encourage too much alcohol, and with this name a reviewer will look twice.
