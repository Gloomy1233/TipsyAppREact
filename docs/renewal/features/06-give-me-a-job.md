# 06 Give Me a Job

**Moment.** Sofia, 24, new in Athens, is about to ask to join a party where she knows nobody. What would she even do there, stand by the fridge? Maria still has nobody to start the music.

**In one sentence.** When you ask to come you can take a small job, so you arrive with a reason to talk to people.

**Reuses.** The join sheet, `eventRequests`, `/event/[id]/requests`, the People list in `/event/[id]/live`, `Chip`, `Badge`, `scheduleLocal` (01). **Needs first:** 04 for the door job. Without it, leave that job out.

## Flow
1. **`/event/new`, Rules:** "Want a hand?" Three switches, all off: **The door** ("Get people in, 45 minutes"), **First music** ("Play the first 45 minutes"), **The introducer** ("Make sure nobody stands alone"). Each has a start time, by default the start of the party. Hidden for paid parties.
2. **The join sheet,** under the message: "Take a job? It's an easy way in when you know nobody. You don't need one to come." One chip per open job. Pick one or none.
3. **The host's card:** "Would start the music, 22:00". Approve becomes "Let in and give the job", with "Let in without it" below. If someone else got the job meanwhile, the card says "The music is taken" and Approve is normal.
4. **The door is different.** It lets someone see who rings, so the main button stays plain Approve, and the host gives the door with a second, separate tap.
5. **The guest** sees on `/event/[id]`: "You start the music, 22:00 to 22:45", and "I can't do it". That puts the job back, keeps the spot, and asks no reason.
6. Approved guests without a job see what is still open on `/event/[id]` and can offer. The host says yes or no.
7. Ten minutes before, a reminder on the phone: "You're on music at 22:00. Ask Maria for the speaker."
8. **Live mode, People:** a small tag, "Music until 22:45", gone when the time is over. Whoever has the door gets the rings from 04 for that time only. The introducer sees one line: "Three people here are new to Tipsy. Say hi?" It is the number of checked-in members whose `stats.attended` is 1 or less (it goes up at approval), and it never says who.

## Stored
- `events/{id}.jobs`: list of `{ kind, startsAt, open }`. Public, no names. The host writes it.
- `eventRequests.job`: the kind asked for, or `null`. `eventRequests.jobGiven`: true once the host gave it. Read by guest and host only.
- `eventMembers.job`: `{ kind, startsAt, endsAt }`. Readable by members. A function copies it whenever `jobGiven` changes, because the door job and later offers come after approval.
- Giving a job sets `open` to false in the same transaction, so two co-hosts can't give it twice. An approved guest may change only `job` on their request. Clearing it makes the same function remove the member's job and set `open` to true.
- Rings (04): the rule for `events/{id}/rings` also allows a member whose `job.kind` is `door` while `request.time` is between its `startsAt` and `endsAt`.
- Jobs are removed 7 days after the party. Nothing goes on a profile, and nothing is counted.

**Permissions.** None new. The reminder uses the notification permission if it was already given.

## Empty, error, offline
- No jobs offered: the sheet looks exactly like before.
- All taken: the section is hidden, not shown empty.
- Two guests want the same job: both can ask, and the first approval wins.
- Offline "I can't do it": saved and sent later, with "We'll tell Maria when you're online."
- Party moved: `updateEvent` moves the job by the same amount, and the reminder is set again.

## Abuse and privacy
- Not free staff: 3 fixed jobs, 45 minutes at most, one per person, none that starts after midnight, free parties only, no free text, and never required.
- A host can't give a job to someone who didn't ask.
- The card must not make people without a job look worse: same size, same order, no filter "only helpers".
- Dropping a job is not shown to other guests.

**Not in v1.** More jobs, custom jobs, thanks or ratings for doing one, ice and bins.

## Demo city
On `e_host_busy`: 9 of 46 requests offer a job, two want the music, one wants the door, one offers a job and has no photo and no message. A host event with all jobs given, one with none offered. As guest: a party with 3 open jobs, one with 1 left, one where Alex has the music in 10 minutes, one where Alex has the door right now.

## Checks
1. Publish with the music job, ask for it from another account, and let them in with the job: the tag shows in live mode at the right time and disappears after 45 minutes.
2. Two requests for one job: after the first yes, the second card says it is taken.
3. Approve on a door request does not give the door. The second tap does.
4. "I can't do it": the job is open again, and the guest is still on the list.
5. A paid party shows no switches, and a start time after midnight can't be chosen.
6. Unit tests for the time rules. Rules test: a guest can't set `jobGiven`.

## As built
- One card, one line: the job is text above the buttons, so cards without one look the same.
- A party that starts after midnight offers no jobs.
