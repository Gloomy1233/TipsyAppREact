# 05 Named Keys

**Moment.** Saturday, 19:30. Nikos is approved with "+4". He pastes a stranger's home address into a chat of nine people, two of whom aren't coming. At 23:50 Eleni comes straight from work and rings alone. The host has no idea who she is.

**In one sentence.** Invite with a code, and give each plus-one a name and a key of their own.

**Reuses.** The plus-ones `Stepper` in the join sheet, `/event/[id]/requests`, `/requests`, `expo-clipboard`, React Native's own `Share`. **Needs first:** account-level blocking and age checked at approval (groundwork). Works without 01 to 04.

## Flow
**The host invites**
1. `/event/[id]` for the host: "Invite". A first name (optional) and "One person" or "Up to 10 people". Tipsy makes a code such as **K7F-2QM** and opens the share sheet: "Maria invites you to Balcony Aperitivo, Saturday 21:00, Koukaki. Open Tipsy and type K7F-2QM."
2. "Invites" on the same page lists each code: not used, used by Eleni, closed. Tap to share again or close it.
3. After publishing an invite-only party, the last screen is "Who's coming?" with this button, not "Guests nearby can now find it".

**A guest brings friends**
4. In the join sheet each step of the stepper adds a field "First name". With a minimum age, one switch: "Everyone is 21 or older."
5. The host sees "Nikos, with Eleni, Petros and Danae" on the card before deciding.
6. Once approved, `/event/[id]` shows "Your people". Each name is "Comes with me" (default). Tapping offers "Send a key" (makes a code, share sheet) or "Can't come" (frees one spot).

**The person with a code**
7. "Got a code?" is on `/requests`, on Home when nothing is planned, and `/search` recognises a code. `tipsy://invite/K7F2QM` opens the same screen.
8. `/invite/[code]` shows title, day, area, host and "Nikos put you on the list". Buttons: "Take my key", "Not for me". After "Take my key" you are a guest like any other, marked "with Nikos". A signed-out person signs up first and comes back here.

## Stored
- `invites/{code}`: 6 characters without 0, O, 1, I and L, `eventId`, `kind` (`host` or `plusOne`), `fromId`, `label`, `maxUses`, `usedBy[]`, `closed`, `expiresAt` (the start of the party), and a copy of title, day, area, host name and cover, because a guest can't read an invite-only event yet. Only the hosts and the person who made it can read it, and the maker can close it.
- `eventRequests.guests`: up to 5 of `{ id, name, status: with | keySent | keyUsed | cant }`. `eventRequests.inviteCode` on the new guest's request.
- Three functions the app calls, because a phone can't be trusted with this:
  - `lookUpInvite(code)` returns title, day, area, host name, cover and "from", or which text to show. It counts wrong tries.
  - `takeKey(code)` checks code, uses, block, age and room in one transaction, then writes the approved request and the member, or writes nothing and returns which text to show. For a plus-one, the friend's `plusOnes` drops by one and the total stays the same.
  - `setPlusOne(eventId, id, status)` for "Can't come" and "Send a key", which changes the name's status, `plusOnes` and the guest count together.
- Names are deleted 30 days after the party.

**Permissions.** None. No access to contacts. Functions need the Blaze plan. The demo does all three on the phone.

## Empty, error, offline
- Clear texts for: unknown code, used, closed, party over, party full ("Maria has to make room first" and it becomes a normal request), too young, already on the list.
- Codes ignore case, spaces and the dash.
- Offline: making and taking a code need signal, and the screen says so. Codes you made stay readable.
- Old requests with only a number show "+4".

## Abuse and privacy
- The shared text has day and area, never the address.
- A code reaches someone the host blocked: refused with "This code doesn't work", not the reason. The host isn't told either.
- Guessing: 887 million codes, and 10 wrong tries an hour per account.
- A plus-one's name is typed by someone else, so it is a first name only, max 24 characters, seen by the host and the friend.

**Not in v1.** Links that work without the app (they need a web page, see `NEEDS-YOU.md`), QR codes, swapping a name, ticking off names at the door.

## Demo city
Requests with 0, 1 and 5 named friends, one age switch off, one old "+4", one very long and one Greek name. Alex approved with four people, one in each status. An invite-only party of Alex with no invites, and one with 12 in every state. Codes to type: `K7F2QM` works. `USEDUP`, `SHUTXX`, `AGE23X`, `PACKED`, `BANNED`, `PARTED` (over) each fail their own way.

## Checks
1. Make a code for `e_host_empty` (18+), sign in as `iris19@tipsy.demo`, type it in lower case: she is on the guest list, and the code shows as used. `newbie@tipsy.demo` has no age, so she is asked for it first.
2. The same code from a third account is refused.
3. Every failing demo code shows its own text.
4. "Can't come" lowers the guest count by one. "Send a key" and using it leaves the count unchanged.
5. The shared text has no address (unit test).
6. Rules: reading an invite with only its code refused, listing refused, changing `usedBy` from a phone refused. Function test: two people take a one-person code at once, and one gets it.

## As built
- Invites have their own screen instead of a part of the party's page, which is long enough.
- Every friend needs a first name now. Old requests with only a number still show "Brings 4 friends".
