# The demo city

Every state of the app, ready to open. It runs on the phone alone and never touches the live project.

**Start:** `$env:EXPO_PUBLIC_USE_DEMO = "1"; npx expo start --offline`, then "Look around first". You are Alex.
**Open a case:** `adb shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081/--/<route>" host.exp.exponent`
**Be someone else:** sign out, then sign in with `<handle>@tipsy.demo` and any password. What Alex did is still there, so you can test both sides on one phone.
**Start over:** Settings, "Reset demo data". The city also rebuilds itself about 10 hours after it was made, so "live" stays live. Then only what you created in the app is kept.
**Check it:** `npm run demo:check` (references, counters, and that every case below exists).

## The design gallery
`gallery`, or Settings, "Design gallery". Every component with its pressed, off, loading, error, empty and longest cases. Straight to a page, theme and look: `gallery?page=doors&theme=dark&look=neon` (or `pastel`, `material`). Pages: `color`, `type`, `buttons`, `fields`, `rows`, `states`, `icons`, `doors`, `parties`. Largest text: `adb shell settings put system font_scale 2.0`, and `delete` it afterwards.

## Parties where Alex is a guest
| Case | Id |
|---|---|
| Live and busy: chat, wall, polls, announcements | `e_rooftop_live` |
| Live and full, Alex isn't in | `e_live_full` |
| Starts in 50 min, 4 spots left, not asked | `e_soon_karaoke` |
| Starts in 95 min, Alex is in with +2 | `e_soon_in` |
| Request waiting, approved, declined, blocked, withdrawn | `e_pool_sat`, `e_techno_wh`, `e_boat_sat`, `e_blocked`, `e_withdrawn` |
| Not asked yet, public address | `e_open_air` |
| Full, and full while Alex still waits | `e_full`, `e_full_pending` |
| Invite only: on the list, and as an outsider | `e_afterparty`, `e_games_thu` |
| Almost nothing filled in, 2 spots, no cover | `e_first` |
| Longest title, text, rules, 3 days, 500 spots, €125 | `e_long` |
| In another city: tap the place on Home and name "Thessaloniki" | `e_far` |
| On another clock (times are Lisbon's), €10.50 | `e_lisbon` |
| Private, not asked yet: plan, rules and guest list are closed | `e_private_new` |
| Cancelled after Alex was in | `e_cancelled_in` |
| Kept simple, everything switched off: as a guest, and as the host | `e_simple_in`, `e_host_simple` |
| Only the bell left on | `e_simple_bell` |
| Over: 66 photos and 260 messages | `e_past_in` |
| Over, and the host never answered | `e_past_unanswered` |
| **Cover video**, and one that never loads (its photo stays) | `e_open_air`, `e_again_closed` |
| **Hosted again**: I'm in, so last time's album opens, to look at only | `e_again_in` |
| Hosted again, not on the list: the album is promised, not shown | `e_again_new` |
| Hosted again, and I was there last time | `e_again_out` |
| Hosted again, album kept closed | `e_again_closed` |
| The album of last time | `event/e_past_missed/album?via=e_again_in` |

## Parties Alex hosts
| Case | Id |
|---|---|
| **No requests, no guests** | `e_host_empty` |
| **One request**, by Kim | `e_host_one` |
| **46 requests waiting**, 14 in, 4 passed, 3 blocked, 1 withdrawn | `e_host_busy` |
| 2 waiting, with a co-host, follows `e_house_past` | `e_house_next` |
| Full with 5 still waiting | `e_host_full` |
| 3 places left: a group that fits, one that doesn't, one without an age | `e_host_tight` |
| Live, nothing posted yet, 2 at the door. Under way, and still to edit or call off | `e_host_live` |
| Cancelled | `e_host_cancelled` |
| Over with photos, and over with no guests and no photos: "Host it again" | `e_house_past`, `e_host_past_empty` |
| Cancelled: "Set a new date" | `e_host_cancelled` |
| **Let in after all**: 4 passed on. 3 blocked have no way back | `e_host_busy`, tab "Passed" |
| Alex is co-host, 3 waiting | `e_cohost` |

Routes: `event/<id>`, `event/<id>/requests`, `event/<id>/live`, `event/<id>/album`, `event/<id>/edit`, `event/new?from=<id>` (hosting it again).

## Pings
In Expo Go everything here works, because the demo sets its pings on the phone. Pings that come from the server need a real build.

| Case | Where |
|---|---|
| The host has seen my request, and hasn't | `e_pool_sat`, `e_full_pending`. Both also in `requests` |
| **Ask, and hear about it** | Ask to join any new party. "Tell me", allow, press Home: "You're in" arrives after 8 seconds. Stay instead, and watch the line change after 4. Without pings the answer takes 20 seconds, so there is time to read the offer |
| Nobody answers by itself | `e_open_air`. Ask as Alex, sign in as `maria.k`, open its requests for a second, come back as Alex: "Maria has seen it". Signing out also leaves any other request to you |
| Asked as a host | Publish a party that isn't invite only |
| Asked in Chats | `chats`, on a phone that was never asked. Gone for good after either answer |
| **Any ping, 5 seconds from now** | Settings, "Send me a test ping". One waiting (`e_host_one`) and 46 waiting (`e_host_busy`) are two kinds |
| A message | Write to somebody in a chat, turn pings on, press Home |
| Starts in 95 minutes: no reminder, it is too late for one | `e_soon_in` |
| The phone refuses | Tap "Tell me", then don't allow. Settings, "Your phone blocks our pings", asks once more |
| Never asked again | `adb shell pm clear host.exp.exponent` starts over |

## The key, the door and the end of the night
Key Hour (02) works: `event/<id>` as guest, `event/<id>/requests` as host (`?tab=approved` to count heads). Of the door, codes, jobs, the last songs and the lift note only the data is here; **their screens come with step 11**, feature by feature. Alex is a guest where it doesn't say "host".

| Case | Id |
|---|---|
| Opens in ten minutes. Leave the page open and the question comes | `e_key_ten` |
| I said yes, with two friends: the address is there | `e_key_two` |
| Over for an hour, the address is still there for one more | `e_key_after` |
| Over, and the key is back with the host. As `danae.l` it is still there | `e_key_locked` |
| Address right after the yes, no key hour | `e_soon_in` |
| Address waits for "Still coming?", asked twice, two friends (one has a code), first music is mine | `e_key_open` |
| I said yes, I look after the door, Faye rings | `e_key_yes` |
| Opens in some days. I offered to do the door | `e_key_later` |
| My place was taken back | `e_key_back` |
| **Host, counting heads:** coming, one friend fewer, silent, asked again, can't, taken back. A job given, one two people want, one free. Codes: open, used, closed. Friends too young, old enough, nobody said | `e_host_keys` |
| **Host, 12 coming with 4 friends, 9 silent, 5 can't.** With the tab "In" open, a silent guest answers every 6 seconds, mostly yes | `e_host_heads` |
| Host: nobody answered, everybody is coming, nobody has a key | `e_host_silent`, `e_host_all`, `e_host_empty` |
| **"Ask again"**, and that guest says yes 6 seconds later | Any of these, in the hour |
| **Host, the door:** waiting with +2, rang five times, taken by me, taken by Nikos, in. A stranger. Lift note with two signals, an old one | `e_host_live` |
| **Host, three songs left:** 8 votes, 2 from before "Not yet". Three on the door. Lift note muted | `e_host_ending` |
| Two songs left, I haven't voted, my thank-you waits | `e_ending` |
| All sung, a winner | `e_past_in` |
| Thank-yous: four, one answered, the longest. Twelve at once. None | `e_house_past`, `e_host_notes`, `e_host_past_empty` |
| **Someone rings at my door**, once for each press, three times | Settings, "Send someone to my door" (as Alex), then live mode or the door of `e_host_live` |
| **An ending as a guest**, from three songs to none in two minutes | Settings, "Start an ending in the rooftop party" (as Alex), then live mode of `e_rooftop_live` |
| A party tomorrow night, on any day and also after midnight | `e_tomorrow` |
| No pings at all | `ghost.mode` |

**Codes:** `DEMKEY` opens `e_secret`, `SPLASH` opens `e_pool_sat` (too young as `iris19`, no birthday as `newbie`), `PACKED` is for a full party, `INSIDE` for one I'm in, `USEDUP`, `CLOSED`, `PASTED` (over), `BANNED` (from Rea, who blocked Alex: reads like an unknown code; `newbie` can use it). `JQNA57` belongs to a friend I bring, `EVA777` to one of Ilias's.

## The yes
| Case | Id |
|---|---|
| Ask yourself: "Ask for a spot". The host answers after 8 seconds, and their yes opens the door | `e_soon_karaoke` |
| **A yes I haven't seen**: the door opens on the first visit, not on the second. "Start the demo city again" in Settings brings it back | `e_yes_new` |
| Waiting, declined, an old yes: no door | `e_pool_sat`, `e_boat_sat`, `e_techno_wh` |
| Both sides: ask, sign in as the host, let in, sign back in | `e_pool_sat`, host `sofia.laz` |
| Sending fails, the message stays | Open `e_open_air`, then "No signal" in Settings, go back, ask |
| Any time | Gallery, "The yes" |

## At the Door
| Open | To see |
|---|---|
| `event/e_door_live` | As guest on the street: ring Papadakis, Kwame comes down after 4 seconds |
| `event/e_door_silent` | No name on the bell, nobody watches, nobody comes. After 90 seconds you can ring again |
| `event/e_key_later` | Starts in some days: no button |
| `event/e_host_live/live` | As host: two waiting, one you took, one Nikos took who was somebody else |
| `event/e_key_yes/door` | Alex was chosen for the door |

## Named Keys
| Open | To see |
|---|---|
| `event/e_people` | Alex brings four people, one in each state |
| `invite`, type `K7F2QM` | As somebody else (`sofia.laz@tipsy.demo`): works, ten times |
| `SPLASH`, `DEMKEY` | Work for Alex |
| `USEDUP`, `CLOSED`, `PASTED`, `PACKED`, `INSIDE`, any other | Used, closed, over, full, already in, unknown |
| `event/e_host_keys/requests` | Named friends: none, one, five, Greek, the longest, not old enough |
| `event/e_host_keys/invites` | Codes in every state. `event/e_host_empty/invites` has none |

## Give Me a Job
| Open | To see |
|---|---|
| `event/e_host_busy/requests` | 9 of 46 offer a job: two the music, one the door |
| `event/e_host_keys/requests?tab=approved` | The door is given, two want the music, one offers to introduce |
| `event/e_key_later` | All three free, and Alex offered the door |
| `event/e_job_soon` | Alex has the music in ten minutes. One other job is left |
| `event/e_job_now/live` | Alex has the door right now, and Faye rings |

## Three Songs Left
| Open | To see |
|---|---|
| `event/e_host_late/live` | Ready to end. Once started, the guests vote, one a second |
| `event/e_host_ending/live` | Three songs left, with votes |
| `event/e_host_tie/live` | Two left, 14 votes, a tie: "Next song" gives Blue Monday |
| `event/e_host_last/live` | The last song |
| `event/e_host_live/live` | Too young: no button |
| `event/e_ending/live` | As guest: two left, no vote yet, and a note already written ("Slip out") |
| `event/e_house_past/notes` | Four notes, one answered, one long, one Greek. `event/e_host_past_empty/notes` has none |

## Posters and the top of Home
Parties without a photo, each with its own poster: `e_host_late`, `e_host_ending` and more in "Your nights" on Home. "Surprise me" on Home opens any party nearby; with no parties around it isn't there. The title changes at 6, 12 and 18 o'clock.

## Party games
The others sit down, answer and choose by themselves, one thing a second, and go on when one of them deals.

| Open | To see |
|---|---|
| `event/e_host_live/games` | Nothing on: the six games. Start one and two guests sit down |
| `event/e_rooftop_live/games` | As guest: "Most likely to", Maria deals, there is room. Sit down and vote |
| `event/e_ending/games` | Truth or dare, and it's my turn. A water round |
| `event/e_host_ending/games` | I deal: never have I ever, counted, four of nine |
| `event/e_host_late/games` | One person waits for players. Sit down and the others come |
| `event/e_host_tie/games` | Full, 14 players, the last card of the pack |
| `event/e_job_now/games` | Gone quiet 50 minutes ago: "Clear the table" |

## Meet people
In live mode, "Meet somebody new", or `event/<id>/meet`. The others answer by themselves after a few seconds.
| Case | Where |
|---|---|
| 14 people play, and I haven't joined | `e_rooftop_live` |
| Only two of us, and she has tapped my picture already | `e_ending`, Grace |
| Everything at once: asked for a square, asked for a duel, a duel that is on, waiting for somebody, a full house | `e_host_ending` |
| Somebody who always says he won, and has said it before me: we don't agree, nobody wins, no light | `e_host_ending`, the duel with Marcos |
| I have met everybody here | `e_host_late` |
| Everybody is talking, so I wait: "You're next" | `e_host_tie`, tap "Who should I talk to?" |
| I stopped playing | `e_job_now` |
| Nobody plays yet | `e_host_live` |
| The host switched it off | `e_simple_in` |
| The day after: who I met, with the longest name, a friend, and one I blocked | `event/e_past_in` |

## Reviews, and who shows up
| Case | Where |
|---|---|
| A party I can say something about | `event/e_past_in` |
| I said it already, and can change it | `event/e_past_said` |
| Too late, or a friend's party: nobody asks | `event/e_past_late`, `event/e_past_friend` |
| Hosts that many, few, or thousands would visit again | `user/u_maria`, `user/u_luna`, `user/u_long` |
| Just enough voices, and nothing that many agree on | `user/u_ryan_c` |
| A new host | `user/u_giannis` |
| What guests say about me | `dashboard` |
| Who asks: always shows up, sometimes, too few parties to say | `event/e_host_busy/requests`: Petros, Eleni, Kim, all near the top |

## Lift Note
| Open | To see |
|---|---|
| `event/e_host_empty/neighbours` | No note yet |
| `event/e_host_live/neighbours`, and `/live` | Two signals, one waiting for an answer. The note before it is closed |
| `event/e_host_keys/neighbours` | A note, and the party hasn't started |
| `event/e_host_ending/neighbours` | Answered and paused |
| `event/e_host_last/neighbours` | Six signals in an hour |
| `event/e_house_past/neighbours` | Over |

"See it as your neighbour" presses the other side.

## Finding and asking
- **Night and kind:** the chips in Explore. A night with nothing gives the empty state on the list and on the map.
- **No location:** refuse it when the place sheet asks. The city stays Athens, any other can be named.
- **Asking without a birthday:** as `newbie` for an 18+ party. **Too young:** as `iris19` for `e_pool_sat` or another 21+ party.
- **Nothing of my own yet:** Home as `newbie`.
- **A forgotten password:** sign in, "Forgot password?". The demo sends nothing.

## Photos (`media/<id>?eventId=<event>`)
In `e_past_in`, except where noted.

| Case | Id |
|---|---|
| **No likes, no comments** | `md_fresh` in `e_rooftop_live` |
| **12,480 likes, 75 comments** | `md_viral` |
| 11 comments, no likes (Alex's own, can be deleted) | `md_talked` |
| 1,284 likes, no comments | `md_liked` |
| Video | `md_video` in `e_rooftop_live`, `md_swim_2` in `e_past_missed` (look only) |
| Very tall, very wide | `md_tall`, `md_wide` |
| Dead link, on purpose | `md_broken` |

## Chats (`chat/<id>`)
| Case | Id |
|---|---|
| Short, one unread | `c_dm_maria` |
| Long: 74 messages, photos, every reaction | `c_dm_zoe` |
| 12 unread, and the longest name | `c_dm_long` |
| No messages yet | `c_dm_petros` |
| Always typing | `c_dm_katerina` |
| Sent, not read by her | `c_dm_sofia` |
| Emoji only, from both sides. In a party's chat: `c_event_e_house_next` | `c_dm_dimitris` |
| Party chats | `c_event_<event id>`. Busy: `c_event_e_rooftop_live`. 260 messages, 128 unread: `c_event_e_past_in`. Muted: `c_event_e_cancelled_in`. Silent: `c_event_e_host_empty` |

## Stories, friends, inbox, live mode
- `story/u_zoe`: 12 stories, half seen. Also a video that plays (`story/u_luna`), one that ends in 4 minutes, one that never loads (`story/u_ryan_c`), and two by Alex.
- `friends`: 18 friends, 7 asking, 3 asked. `notifications`: all 22 kinds, 16 unread.
- `event/e_rooftop_live/live`: 7 announcements (2 pinned) and 4 polls: open, already voted, empty with 6 options, closed.

## Settings, blocking, what I hear about
| Case | Where |
|---|---|
| Someone I blocked | `blocked`: Marios. `user/u_marios` shows "You blocked them" |
| Someone who blocked me | `user/u_rea`: looks like nobody is there, and I am not told |
| Block, unblock | The three dots on any profile, then Settings, "Blocked people" |
| Block a guest of mine: they come off the list | Block Nikos at `user/u_nikos`, then look at `e_host_keys`: one spot and the door job are free again |
| Nobody blocked | `blocked` as `newbie` |
| All news switched off | `ghost.mode`: only answers and called-off parties arrive |
| A muted chat | `c_event_e_cancelled_in`, or the three dots in any chat |
| **No signal** | Settings, "No signal". What you ask fails, what was loaded stays. Say yes in `e_key_open` like that (open it before you cut the signal), then switch it off or restart: "Your yes arrived". Or cut it in the middle of a game you deal: the rounds go on |
| Moving a party | `event/e_house_next/edit`, "When and where". Then `notifications` as `zoe.m` |
| A closed part: over or called off | `event/e_house_past/edit`, `event/e_host_cancelled/edit` |
| Deleting an account | Settings, as anyone. "Start the demo city again" brings everybody back |
| Reporting a story, photo, message, person or party | The three dots on each |

## People to be
| Handle | Who |
|---|---|
| `newbie` | Nothing at all: every list is empty. No birthday, so an 18+ party asks for it |
| `halfway` | Has an account but no profile: "Almost in" (`finish-profile`) |
| `kim.alone` | Knows nobody, no photo, asks for the first time |
| `thanos.first` | Hosts for the first time |
| `konstantinos.alexandros` | Longest name and bio |
| `iris19` | 19, too young for 21+ parties |
| `maria.k` | Hosts the live rooftop party, with 6 people waiting |
| `sofia.laz` | Can answer Alex's waiting request for `e_pool_sat` |
| `eleni_p` | Greek letters in the name and bio |
| `ghost.mode` | Hidden: not discoverable, no friend requests |
