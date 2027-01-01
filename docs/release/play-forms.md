# Answers for the Play Console forms, draft

**Review before you send them: you sign for these answers, not Claude.** Written on 2026-12-31 from the code (`docs/renewal/DATA.md`, `firebase/functions/src/`), and from Google's pages of that day. Everything here is under "App content" in Play Console.

## Data safety
First page: collects data, yes. Encrypted on the way, yes. Accounts are made with email and password. Deletion: in the app, and at `https://tipsyreact.web.app/delete-account/`.

"Shared" is **no** everywhere: Google Firebase and Expo work for you as service providers, and what people see of each other is their own doing. Purposes: "App functionality" everywhere, plus what is noted.

| Type in the form | Collected | Needed or optional | What it is |
|---|---|---|---|
| Location, approximate | Yes, **processed ephemerally** | Optional | To load parties, the phone sends a wide band of the map, never its position. The map service sees which area is looked at. Nothing is stored |
| Location, precise | **No** | | The Android app can't ask for it |
| Name | Yes | Needed | Shown name. Plus "Account management" |
| Email address | Yes | Needed | Signing in. Plus "Account management" |
| User IDs | Yes | Needed | Account id and handle. Plus "Account management" |
| Address | Yes | Optional | Where a host's party is, often their home |
| Other info | Yes | Needed | Birthday. Plus "Fraud prevention, security, and compliance" |
| Other in-app messages | Yes | Optional | Chats |
| Photos, Videos | Yes | Optional | Profile, parties, wall, stories, chats |
| Contacts | Yes | Optional | Friends inside Tipsy, and first names of people a guest brings. **The phone's address book is never read** |
| App interactions | Yes | Optional | Check-ins, likes, votes, what was seen |
| Other user-generated content | Yes | Optional | Bio, party texts, comments, thank-you notes, reports |
| Device or other IDs | Yes | Optional | The address for notifications |

Everything else: no. No payment, health, calendar, files, web history, crash logs, diagnostics or advertising id. No analytics is built in. If you ever add a crash service or App Check, come back to this form.

**One thing to decide:** addresses that hosts search go to OpenStreetMap's Nominatim, with nothing about who asks. We count that as done by the user, so not "shared". If your lawyer sees it otherwise, tick "shared" for Address.

## Target audience
- Only **18 and over**. The app refuses a younger birthday, and so does the server.
- Tick the box that keeps minors out ("Restrict Minor Access").
- "Could it appeal to children?" No.

## Content rating
Category: social or communication app. Expect a high rating. The questions change, so go by the facts:

| About | Fact |
|---|---|
| Violence, gambling, sex as content of the app | None |
| Alcohol | Parties can name cocktails or a bar as something they offer. **Party games can be played for sips**: off unless chosen, any drink counts, passing is free, every sixth round is water. Adults only. Nothing is sold. Answer **yes** to references to alcohol |
| People talk to each other, share photos and videos | Yes, with reporting and blocking |
| Shares where someone is with others | A host's address goes to the guests they choose. Nobody's live position |
| Buying things | No. A price on a party is only a label |

## Other forms
| Form | Answer |
|---|---|
| Ads | No ads |
| App access | Parts need an account. Give the reviewers a login (below) |
| Child safety standards | Page: `https://tipsyreact.web.app/child-safety/`. In-app reporting: yes. Contact: you |
| Precise location | No declaration needed: the permission isn't in the app |
| Photo and video permissions | No declaration needed: the app uses the phone's own picker |
| Government, financial, health, news | No |
| Dating | Not a dating app |

**A login for reviewers.** Make one real account on live, over 21, with a photo. Host a party with it that isn't at a home. Write in the form: "Or tap *Look around first* on the first screen: a made-up city with every feature, no account needed." The login must keep working, in every country, without a code by email.

## What reviewers may object to
| Risk | What there is | What you do |
|---|---|---|
| Posts by users need rules, reporting, blocking and somebody who acts | Terms at sign-up, reporting, blocking | **Look at `reports` in the Firebase console every day.** There is no screen for it, and Google asks for action, not only a button |
| The name "Tipsy" and alcohol | Games can be played for sips, never by default, and water rounds are built in. No other text urges anyone to drink | Don't show the sips setting in store pictures. If a store objects, remove that one choice in `GameShelf.tsx` |
| Strangers in homes | Hidden address, approval, 18+ | Say so if they ask |

## Where this comes from
[User-generated content](https://support.google.com/googleplay/android-developer/answer/9876937) ·
[Child safety standards](https://support.google.com/googleplay/android-developer/answer/14747720) ·
[Location](https://support.google.com/googleplay/android-developer/answer/17033915) ·
[Deleting accounts](https://support.google.com/googleplay/android-developer/answer/13327111) ·
[Data safety](https://support.google.com/googleplay/android-developer/answer/10787469) ·
[Alcohol](https://support.google.com/googleplay/android-developer/answer/9878810) ·
[Target audience](https://support.google.com/googleplay/android-developer/answer/9867159) ·
[Reviewers' login](https://support.google.com/googleplay/android-developer/answer/15748846) ·
[Pictures](https://support.google.com/googleplay/android-developer/answer/9866151) ·
[Names and texts](https://support.google.com/googleplay/android-developer/answer/9898842) ·
[Target Android version](https://support.google.com/googleplay/android-developer/answer/11926878) ·
[12 testers](https://support.google.com/googleplay/android-developer/answer/14151465) ·
[Apple's rules](https://developer.apple.com/app-store/review/guidelines/) ·
[Apple's age ratings](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)
