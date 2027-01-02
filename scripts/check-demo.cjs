/**
 * Checks the demo city: `npm run demo:check`.
 *
 * 1. Rows point at rows that exist, ids are unique, counters match.
 * 2. Every state the app can show is present at least once.
 *
 * Runs the real seed in Node by compiling TypeScript on the fly, so it needs
 * no test runner. When you add a feature, add its cases to `cover` below.
 */
require("./load-ts.cjs");
const { buildDemoCity, DEMO_USER_ID: ME, HALFWAY_USER_ID } = require("../src/services/api/seed");
const { deriveEventState } = require("../src/utils/eventState");
const { countHeads, inKeyHour, keyLocksAt, keyOpensAt, tallyOf, freeJobs, jobTimes } = require("../src/utils/night");
const constants = require("../src/constants/events");
const { isOnlyEmoji } = require("../src/utils/emoji");

const problems = [];
const check = (ok, message) => ok || problems.push(message);

function checkCity(now, label) {
  const db = buildDemoCity(now);
  const at = (m) => `[${label}] ${m}`;
  const ids = Object.fromEntries(
    Object.entries(db).map(([name, rows]) => {
      const set = new Set(rows.map((r) => r.id));
      check(set.size === rows.length, at(`${name}: duplicate ids`));
      // The demo backend tells its own rows from seeded ones by this pattern.
      rows.forEach((r) => check(!/(^|_)id_/.test(r.id), at(`${name}/${r.id}: looks app-made`)));
      return [name, set];
    }),
  );
  const ref = (name, id, from) => check(ids[name].has(id), at(`${from} points at missing ${name}/${id}`));
  const past = (t, from) => check(t == null || t <= now, at(`${from} happened in the future`));

  for (const e of db.events) {
    ref("users", e.hostId, e.id);
    ref("chats", `c_event_${e.id}`, e.id);
    e.coHostIds.forEach((id) => ref("members", `${e.id}_${id}`, e.id));
    check(e.startsAt < e.endsAt, at(`${e.id} ends before it starts`));
    check(e.counts.approved <= e.capacity, at(`${e.id} is over capacity`));
    if (e.previous) {
      ref("events", e.previous.id, e.id);
      const earlier = db.events.find((x) => x.id === e.previous.id);
      check(earlier?.hostId === e.hostId, at(`${e.id} follows somebody else's party`));
      check(earlier?.albumOpenTo.includes(e.id) === e.previous.albumShared, at(`${e.id} and ${e.previous.id} disagree about the album`));
    }
    check(e.albumOpenTo.length <= 3, at(`${e.id} opened its album to more than three`));
  }
  for (const r of [...db.requests, ...db.members]) {
    check(r.id === `${r.eventId}_${r.userId}`, at(`${r.id} has the wrong id`));
    ref("events", r.eventId, r.id);
    ref("users", r.userId, r.id);
    [r.createdAt, r.joinedAt, r.answeredAt, r.checkedInAt].forEach((t) => past(t, r.id));
  }
  for (const r of db.requests) {
    check(
      (r.status === "approved") === ids.members.has(r.id),
      at(`${r.id} is ${r.status} but the guest list disagrees`),
    );
  }
  for (const m of db.messages) {
    ref("chats", m.chatId, m.id);
    const chat = db.chats.find((c) => c.id === m.chatId);
    check(chat.participantIds.includes(m.senderId), at(`${m.id}: sender is not in ${m.chatId}`));
    if (m.replyTo) ref("messages", m.replyTo.messageId, m.id);
    past(m.createdAt, m.id);
  }
  for (const c of db.chats) {
    const count = db.messages.filter((m) => m.chatId === c.id).length;
    Object.values(c.unread).forEach((n) => check(n <= count, at(`${c.id}: more unread than messages`)));
  }
  for (const m of db.media) {
    ref("events", m.eventId, m.id);
    ref("members", `${m.eventId}_${m.ownerId}`, m.id);
    check(m.likeCount >= m.likedBy.length, at(`${m.id}: fewer likes than people who liked it`));
    past(m.createdAt, m.id);
  }
  for (const c of db.mediaComments) {
    ref("media", c.mediaId, c.id);
    past(c.createdAt, c.id);
  }
  for (const b of db.blocks) {
    ref("users", b.byId, b.id);
    ref("users", b.userId, b.id);
    past(b.createdAt, b.id);
  }
  // Everything that hangs on a party: the key, the door, the end of the night.
  for (const [name, inside] of [["keys"], ["rings", true], ["doorAlerts", true], ["songVotes", true], ["gameAnswers", true], ["farewells", true], ["farewellNotes", true]]) {
    for (const row of db[name]) {
      check(row.id === `${row.eventId}_${row.userId}`, at(`${name}/${row.id} has the wrong id`));
      ref("events", row.eventId, `${name}/${row.id}`);
      if (inside || row.answer === "coming") ref("members", row.id, `${name}/${row.id}`);
      [row.answeredAt, row.askedAgainAt, row.at].forEach((t) => past(t, `${name}/${row.id}`));
    }
  }
  const event = (id) => db.events.find((e) => e.id === id);
  for (const k of db.keys) check(k.answer !== "coming" || inKeyHour(event(k.eventId), k.answeredAt), at(`${k.id} answered outside the key hour`));
  for (const d of db.doors) {
    check(d.people.length <= 3, at(`${d.id} has too many on the door`));
    d.people.forEach((id) => ref("members", `${d.id}_${id}`, `doors/${d.id}`));
  }
  for (const g of db.games) {
    check(g.players.includes(g.dealerId) && new Set(g.players).size === g.players.length && g.players.length <= 14, at(`games/${g.id} has an impossible table`));
    check(g.turnId === null || g.players.includes(g.turnId), at(`games/${g.id}: nobody there has that turn`));
    g.players.forEach((id) => ref("members", `${g.id}_${id}`, `games/${g.id}`));
    past(g.roundAt, `games/${g.id}`);
  }
  for (const r of db.rooms) {
    Object.keys(r.players).forEach((id) => ref("members", `${r.id}_${id}`, `rooms/${r.id}`));
    for (const m of Object.values(r.meets)) check(m.userIds.every((id) => r.players[id]), at(`${m.id}: somebody in it doesn't play`));
  }
  for (const m of db.meets) {
    ref("events", m.eventId, m.id);
    m.userIds.forEach((id) => ref("members", `${m.eventId}_${id}`, m.id));
  }
  for (const name of ["entries", "endings", "games", "rooms"]) db[name].forEach((row) => ref("events", row.id, name));
  for (const i of db.invites) {
    ref("events", i.eventId, i.code);
    check(/^[A-Z0-9]{6}$/.test(i.code) && i.usedBy.length <= i.maxUses, at(`${i.code} is no code`));
    if (i.kind === "plusOne") {
      const bringer = db.requests.find((r) => r.id === `${i.eventId}_${i.fromId}`);
      check(bringer?.guests.some((g) => g.id === i.guestId && g.code === i.code), at(`${i.code} belongs to nobody`));
    } else check([event(i.eventId).hostId, ...event(i.eventId).coHostIds].includes(i.fromId), at(`${i.code} isn't from the host`));
  }
  for (const n of db.liftNotes) check(/^[A-Za-z0-9]{20}$/.test(n.token) && ids.events.has(n.eventId), at(`${n.token} is no token`));
  for (const s of db.signals) ref("liftNotes", s.token, s.id);
  for (const m of db.members) {
    const r = db.requests.find((x) => x.id === m.id);
    check((m.job?.kind ?? null) === (r?.jobGiven ? r.job : null), at(`${m.id}: job and request disagree`));
  }
  for (const s of db.stories) if (s.eventId) ref("events", s.eventId, s.id);
  for (const p of db.polls) {
    Object.keys(p.votedBy).forEach((id) => ref("members", `${p.eventId}_${id}`, p.id));
  }
  for (const n of db.notifications) {
    const { eventId, chatId, userId, mediaId, requestId } = n.data;
    if (eventId) ref("events", eventId, n.id);
    if (chatId) ref("chats", chatId, n.id);
    if (userId) ref("users", userId, n.id);
    if (mediaId) ref("media", mediaId, n.id);
    if (requestId) ref("requests", requestId, n.id);
    past(n.createdAt, n.id);
  }

  // -- coverage ------------------------------------------------------------------
  const state = (e) => deriveEventState(e, now);
  const mine = db.requests.filter((r) => r.userId === ME);
  const hosted = db.events.filter((e) => e.hostId === ME);
  const wall = (id) => db.media.filter((m) => m.eventId === id);
  const pending = (e) => db.requests.filter((r) => r.eventId === e.id && r.status === "pending");
  const messages = (id) => db.messages.filter((m) => m.chatId === id);
  const has = (list, values, what) =>
    values.forEach((v) => check(list.includes(v), at(`nothing covers ${what}: ${v}`)));
  const cover = (what, ok) => check(ok, at(`nothing covers: ${what}`));

  has(db.events.map(state), ["upcoming", "startingSoon", "live", "ended", "cancelled", "full"], "event state");
  has(db.events.map((e) => e.visibility), ["public", "private", "inviteOnly"], "visibility");
  has(db.events.map((e) => e.category), constants.EVENT_CATEGORIES.map((x) => x.id), "category");
  has(db.events.flatMap((e) => e.music), constants.MUSIC_GENRES.map((x) => x.id), "music");
  has(db.events.flatMap((e) => e.amenities), constants.AMENITIES.map((x) => x.id), "amenity");
  has(db.events.map((e) => e.dressCode), [null, ...constants.DRESS_CODES], "dress code");
  has(mine.map((r) => r.status), ["pending", "approved", "rejected", "blocked", "cancelled"], "my request");
  has(mine.filter((r) => r.status === "approved").map((r) => state(db.events.find((e) => e.id === r.eventId))), ["startingSoon", "upcoming", "live", "ended", "cancelled"], "party I am in that is");
  cover("a full party I am still waiting for", mine.some((r) => r.status === "pending" && state(db.events.find((e) => e.id === r.eventId)) === "full"));
  cover("a live party I have not asked to join", db.events.some((e) => state(e) === "live" && !ids.members.has(`${e.id}_${ME}`)));
  cover("a party with no cover, text, music or rules", db.events.some((e) => !e.coverUrl && !e.description && !e.music.length && !e.rules.length));
  cover("a party in another city", db.events.some((e) => e.location.city === "Thessaloniki"));
  has(hosted.map(state), ["upcoming", "live", "full", "ended", "cancelled"], "party I host that is");
  cover("a hosted party with no requests and no guests", hosted.some((e) => state(e) === "upcoming" && e.counts.approved === 1 && !db.requests.some((r) => r.eventId === e.id)));
  cover("a hosted party with 40 or more waiting", hosted.some((e) => pending(e).length >= 40));
  cover("a full hosted party with people waiting", hosted.some((e) => state(e) === "full" && pending(e).length));
  cover("a party I co-host", db.events.some((e) => e.coHostIds.includes(ME)));
  has(db.requests.filter((r) => r.hostId === ME).map((r) => r.status), ["pending", "approved", "rejected", "blocked", "cancelled"], "request to me");
  cover("a request from someone under the age limit", db.requests.some((r) => r.status === "pending" && r.user.age && r.user.age < (db.events.find((e) => e.id === r.eventId).minAge ?? 0)));
  cover("a request without an age", db.requests.some((r) => r.status === "pending" && r.user.age == null));
  cover("a live party with nothing posted", hosted.some((e) => state(e) === "live" && !wall(e.id).length && !db.polls.some((p) => p.eventId === e.id) && !db.announcements.some((a) => a.eventId === e.id)));
  cover("a photo with no likes and no comments", db.media.some((m) => !m.likeCount && !m.commentCount));
  cover("a photo with many comments", db.media.some((m) => m.commentCount >= 50));
  cover("a photo with thousands of likes", db.media.some((m) => m.likeCount >= 10_000));
  cover("comments without likes", db.media.some((m) => m.commentCount && !m.likeCount));
  cover("a video", db.media.some((m) => m.kind === "video"));
  cover("an album of 60 or more", db.events.some((e) => wall(e.id).length >= 60));
  cover("an ended party with an empty album", db.events.some((e) => state(e) === "ended" && !wall(e.id).length));
  has(db.messages.map((m) => m.type), ["text", "image", "system", "announcement"], "message type");
  cover("a chat longer than 200 messages", db.chats.some((c) => messages(c.id).length > 200));
  cover("a chat nobody wrote in", db.chats.some((c) => c.participantIds.includes(ME) && !messages(c.id).length));
  cover("only emoji, mine and theirs, in a party's chat too", db.messages.some((m) => m.senderId === ME && isOnlyEmoji(m.text)) && db.messages.some((m) => m.chatId.startsWith("c_event_") && m.senderId !== ME && isOnlyEmoji(m.text)));
  cover("a profile without a cover photo, with interests and without", db.users.some((u) => !u.coverUrl && constants.interestArt(u.interests)) && db.users.some((u) => !u.coverUrl && !constants.interestArt(u.interests)));
  cover("more than 99 unread", db.chats.some((c) => c.unread[ME] > 99));
  cover("an empty poll, a closed poll, one I voted in", db.polls.some((p) => !Object.keys(p.votedBy).length) && db.polls.some((p) => p.closesAt && p.closesAt < now) && db.polls.some((p) => p.votedBy[ME]));
  cover("a party on another clock", db.events.some((e) => e.timezone !== "Europe/Athens"));
  cover("a price with cents", db.events.some((e) => e.entry.price % 100));
  cover("a private party I have not asked to join", db.events.some((e) => e.visibility === "private" && e.hostId !== ME && !db.requests.some((r) => r.id === `${e.id}_${ME}`) && !ids.members.has(`${e.id}_${ME}`)));
  const room = (e) => e.capacity - e.counts.approved;
  cover("a group that fits and one that doesn't at the same party", hosted.some((e) => room(e) > 0 && pending(e).some((r) => 1 + r.plusOnes > room(e)) && pending(e).some((r) => 1 + r.plusOnes <= room(e))));
  cover("a request without an age for a party with an age limit", hosted.some((e) => e.minAge && pending(e).some((r) => r.user.age == null)));
  cover("a story that doesn't load", db.stories.some((s) => s.url.includes("missing-on-purpose")));
  const stories = db.stories.filter((s) => s.expiresAt > now);
  cover("my story, 10 in a row, a video story, an expired one", stories.some((s) => s.ownerId === ME) && stories.filter((s) => s.ownerId === "u_zoe").length >= 10 && stories.some((s) => s.kind === "video") && stories.length < db.stories.length);
  const friends = db.friendships.filter((f) => f.userIds.includes(ME));
  cover("friends, requests in and requests out", friends.some((f) => f.status === "accepted") && friends.some((f) => f.status === "pending" && f.requestedBy === ME) && friends.some((f) => f.status === "pending" && f.requestedBy !== ME));
  has(db.notifications.filter((n) => n.userId === ME).map((n) => n.type), ["requestApproved", "requestRejected", "newRequest", "eventReminder", "eventLive", "eventCancelled", "eventUpdated", "nearbyEvent", "friendRequest", "friendAccepted", "newFollower", "message", "mention", "mediaLike", "mediaComment", "announcement", "hostedAgain", "stillComing", "guestNews", "job", "doorAlert", "farewellNotes"], "notification");
  const follows = db.events.filter((e) => e.previous);
  const iAmAt = (id) => ids.members.has(`${id}_${ME}`);
  cover("parties with every extra off: one I'm at, one I host, one with only the bell", db.events.some((e) => e.off.length === 4 && e.hostId !== ME && iAmAt(e.id)) && hosted.some((e) => e.off.length === 4) && db.events.some((e) => e.off.length === 3 && !e.off.includes("bell") && iAmAt(e.id)));
  cover("a party with nothing switched off", hosted.some((e) => e.off.length === 0));
  cover("a party with a video, and a video that doesn't load", db.events.some((e) => e.coverUrl && e.coverVideoUrl) && db.events.some((e) => e.coverVideoUrl?.includes("missing-on-purpose")));
  cover("a video story that plays", db.stories.some((s) => s.kind === "video" && s.url.endsWith(".mp4")));
  cover("an old album I may look at because I'm in now", follows.some((e) => e.previous.albumShared && iAmAt(e.id) && !iAmAt(e.previous.id) && wall(e.previous.id).length));
  cover("an old album I can't see yet", follows.some((e) => e.previous.albumShared && !iAmAt(e.id) && !iAmAt(e.previous.id)));
  cover("a party I was at, hosted again without me", follows.some((e) => !iAmAt(e.id) && iAmAt(e.previous.id)));
  cover("a party hosted again with its album kept closed", follows.some((e) => !e.previous.albumShared));
  cover("my own party hosted again, and one I can host again", follows.some((e) => e.hostId === ME) && hosted.some((e) => state(e) === "ended" && wall(e.id).length));
  cover("someone I blocked and someone who blocked me, both at a party of mine", ["byId", "userId"].every((side) => db.blocks.some((b) => b[side] === ME && db.members.some((m) => m.userId === (side === "byId" ? b.userId : b.byId) && ids.members.has(`${m.eventId}_${ME}`)))));
  cover("a chat I muted", db.chats.some((c) => c.mutedBy.includes(ME)));
  cover("someone with all news switched off", db.users.some((u) => u.settings.quiet.length === 5));

  // The key, the door, codes, jobs, the end of the night, the neighbours.
  const party = event;
  const myKey = (id) => db.keys.find((k) => k.id === `${id}_${ME}`);
  const invitedTo = db.events.filter((e) => iAmAt(e.id) && e.hostId !== ME && e.keyHour);
  cover("a key hour that is open and I haven't answered, asked again", invitedTo.some((e) => inKeyHour(e, now) && !myKey(e.id)?.answer && myKey(e.id)?.askedAgainAt));
  cover("a key I turned, and one that opens in some days", invitedTo.some((e) => myKey(e.id)?.answer === "coming") && invitedTo.some((e) => keyOpensAt(e) > now));
  cover("a key that opens within ten minutes", invitedTo.some((e) => keyOpensAt(e) > now && keyOpensAt(e) - now <= 10 * 60_000));
  cover("a key I turned for me and two friends", invitedTo.some((e) => inKeyHour(e, now) && myKey(e.id)?.answer === "coming" && myKey(e.id).plusOnes === 2));
  cover("a party that is over with its key still out, and one with the key back", invitedTo.some((e) => e.endsAt < now && inKeyHour(e, now)) && invitedTo.some((e) => keyLocksAt(e) < now && myKey(e.id)?.answer === "coming"));
  cover("an address that opens right after the yes", db.events.some((e) => iAmAt(e.id) && e.hostId !== ME && !e.keyHour && e.location.hiddenUntilApproved && state(e) === "upcoming"));
  const counted = hosted.filter((e) => e.keyHour).map((e) => ({ open: inKeyHour(e, now), ...countHeads(db.requests.filter((r) => r.eventId === e.id), db.keys.filter((k) => k.eventId === e.id)) }));
  cover("12 coming with 4 friends, 9 silent, 5 can't", counted.some((h) => h.open && h.coming.length === 12 && h.friends.coming === 4 && h.silent.length === 9 && h.cant.length === 5));
  cover("nobody answered, everybody is coming, nobody has a key", counted.some((h) => h.open && !h.coming.length && !h.cant.length && h.silent.length > 1) && counted.some((h) => h.open && h.coming.length > 1 && !h.silent.length && !h.cant.length) && counted.some((h) => !h.coming.length && !h.silent.length && !h.cant.length));
  cover("my place taken back", mine.some((r) => r.takenBack));
  const toMe = db.requests.filter((r) => r.hostId === ME && party(r.eventId).keyHour);
  const answers = toMe.map((r) => db.keys.find((k) => k.id === r.id));
  cover("guests who come, come with fewer, can't, are silent, were asked again", answers.some((k) => k?.answer === "coming") && toMe.some((r, i) => answers[i]?.answer === "coming" && answers[i].plusOnes < r.plusOnes) && answers.some((k) => k?.answer === "cant") && toMe.some((r, i) => r.status === "approved" && !answers[i]) && answers.some((k) => k && !k.answer && k.askedAgainAt));
  cover("a place I took back, a guest who left", toMe.some((r) => r.takenBack) && toMe.some((r) => r.left));
  has(toMe.flatMap((r) => r.guests.map((g) => g.status)), ["with", "keySent", "keyUsed", "cant"], "friend of a guest");
  const flood = hosted.map(pending).find((all) => all.length === 46) ?? [];
  cover("a yes of the last hour, for the door to open", mine.some((r) => r.status === "approved" && now - r.answeredAt < 3_600_000 && state(party(r.eventId)) === "upcoming"));
  cover("friends who are old enough, aren't, and nobody said", [true, false, null].every((v) => toMe.some((r) => r.status === "pending" && r.plusOnes && r.guestsOldEnough === v)));
  cover("a request I looked at and one I didn't", toMe.some((r) => r.seenAt) && toMe.some((r) => r.status === "pending" && !r.seenAt));
  cover("guests who came with a code, from me and from a friend", toMe.some((r) => r.byKey && r.invitedBy.userId === ME) && toMe.some((r) => r.byKey && r.invitedBy.userId !== ME));
  cover("a job of mine, one I offered to do, one two people want, one nobody has", mine.some((r) => r.jobGiven) && mine.some((r) => r.job && !r.jobGiven && r.status === "approved") && toMe.filter((r) => r.status === "approved" && r.job && !r.jobGiven).length > 1 && hosted.some((e) => freeJobs(e).length && e.jobsTaken.length));
  const codes = db.invites.filter((i) => i.kind === "host");
  cover("codes that work, are used up, closed, over, for a full party", codes.some((i) => !i.closed && i.usedBy.length < i.maxUses && i.maxUses === 10) && codes.some((i) => i.usedBy.length === i.maxUses) && codes.some((i) => i.closed) && codes.some((i) => state(party(i.eventId)) === "ended") && codes.some((i) => state(party(i.eventId)) === "full"));
  cover("friends of mine in every state on one list", mine.some((r) => ["with", "keySent", "keyUsed", "cant"].every((s) => r.guests.some((g) => g.status === s))));
  cover("nine of the flood offer a job, two the music, one the door", flood.filter((r) => r.job).length === 9 && flood.some((r) => r.job === "door"));
  const jobNow = (r) => { const t = r.jobGiven && jobTimes(party(r.eventId), r.job); return t && t.startsAt <= now && t.endsAt > now; };
  cover("the door is my job right now, and the music in ten minutes", mine.some((r) => r.job === "door" && jobNow(r)) && mine.some((r) => r.jobGiven && r.job === "music" && !jobNow(r)));
  const atMyDoor = db.rings.filter((r) => party(r.eventId).hostId === ME);
  has(atMyDoor.map((r) => r.status), ["waiting", "taken", "in"], "ring");
  cover("a ring I took, one somebody else took, five rings, a stranger", atMyDoor.some((r) => r.status === "taken" && r.takenBy === ME) && atMyDoor.some((r) => r.status === "taken" && r.takenBy !== ME) && atMyDoor.some((r) => r.count === 5) && db.doorAlerts.length);
  cover("a door I look after as a guest, one watched, one with three", db.doors.some((d) => d.people.includes(ME)) && db.doors.some((d) => Object.keys(d.watching).length) && db.doors.some((d) => d.people.length === 3));
  const street = db.events.filter((e) => state(e) === "live" && iAmAt(e.id) && e.hostId !== ME && !db.members.find((m) => m.id === `${e.id}_${ME}`).checkedInAt);
  cover("on the street: a door that is watched, and one that isn't, without a bell", street.some((e) => db.entries.some((x) => x.id === e.id && x.bell) && db.doors.some((d) => d.id === e.id && Object.keys(d.watching).length)) && street.some((e) => !db.entries.some((x) => x.id === e.id) && !db.doors.some((d) => d.id === e.id)));
  cover("which bell, for me as guest and as host", db.entries.some((e) => party(e.id).hostId === ME) && db.entries.some((e) => party(e.id).hostId !== ME && iAmAt(e.id)));
  const endings = db.endings.map((e) => ({ ...e, votes: db.songVotes.filter((v) => v.eventId === e.id) }));
  cover("an ending I started, one I can vote in, one that is sung", endings.some((e) => party(e.id).hostId === ME && e.songsLeft === 3) && endings.some((e) => e.songsLeft > 1 && party(e.id).hostId !== ME && iAmAt(e.id) && !e.votes.some((v) => v.userId === ME)) && endings.some((e) => e.songsLeft === 0 && e.winnerId));
  cover("an ending with 14 votes and a tie, the last song, and a night ready to end", endings.some((e) => e.songsLeft === 2 && e.votes.length === 14 && new Set(Object.values(tallyOf(e, e.votes))).size === 1) && endings.some((e) => e.songsLeft === 1 && e.winnerId) && hosted.some((e) => state(e) === "live" && e.startsAt < now - 3_600_000 && !ids.endings.has(e.id)));
  cover("votes from before an ending was taken back", endings.some((e) => e.votes.length > Object.values(tallyOf(e, e.votes)).reduce((a, b) => a + b, 0)));
  const tables = db.games.filter((g) => iAmAt(g.id) || party(g.id).hostId === ME);
  has(tables.map((g) => g.kind), ["truth", "never", "likely", "rather", "kings", "phone"], "game");
  cover("a game I deal, one I play, one I can join, a full one, one without players yet", tables.some((g) => g.dealerId === ME) && tables.some((g) => g.dealerId !== ME && g.turnId === ME) && tables.some((g) => !g.players.includes(ME) && g.players.length < 14 && g.round > 0) && tables.some((g) => g.players.length === 14) && tables.some((g) => g.round === 0 && g.players.length === 1));
  cover("a water round, a counted round, the last card, a table gone quiet", tables.some((g) => g.sips && g.round % 6 === 0) && tables.some((g) => g.phase === "show" && g.tally.a) && tables.some((g) => g.kind === "kings" && g.round === 52) && tables.some((g) => g.roundAt < now - 600_000));
  cover("a live party I host where I can start a game", hosted.some((e) => state(e) === "live" && !ids.games.has(e.id)));
  const rooms = db.rooms.filter((r) => iAmAt(r.id) || party(r.id).hostId === ME);
  const plays = rooms.filter((r) => r.players[ME]?.in);
  const myMeets = db.meets.filter((m) => m.userIds.includes(ME));
  cover("a room I could join, one I play in, one I left, a live party without one", rooms.some((r) => !r.players[ME]) && plays.length && rooms.some((r) => r.players[ME]?.in === false) && hosted.some((e) => state(e) === "live" && !db.rooms.some((r) => r.id === e.id)));
  cover("sent to somebody, who has tapped already", myMeets.some((m) => m.kind === "pair" && m.state === "open" && m.answers[m.userIds.find((id) => id !== ME)]));
  cover("nobody new left, and everybody talking", plays.some((r) => Object.keys(r.players).every((id) => id === ME || r.players[ME].seen.includes(id))) && plays.some((r) => Object.values(r.meets).filter((m) => m.kind === "pair").length * 2 === Object.keys(r.players).length - 1));
  cover("asked about a square and for a duel, asking, and a duel that is on", ["face", "duel"].every((kind) => myMeets.some((m) => m.kind === kind && m.state === "asked" && m.userIds[1] === ME)) && myMeets.some((m) => m.state === "asked" && m.userIds[0] === ME) && myMeets.some((m) => m.kind === "duel" && m.state === "open" && Object.keys(m.answers).some((id) => id !== ME)));
  cover("a house without a light, a full one, the third one", [0, 12, 27].every((n) => rooms.some((r) => r.lights === n)));
  cover("people I met last night, with the longest name and one I blocked", myMeets.some((m) => party(m.eventId).status === "ended" && m.userIds.includes("u_long")) && myMeets.some((m) => m.userIds.some((id) => db.blocks.some((b) => b.byId === ME && b.userId === id))));
  const scores = db.users.map((u) => u.hostScore).filter(Boolean);
  scores.forEach((s) => check(s.of >= 5 && s.again <= s.of && Object.values(s.liked).every((n) => n <= s.of), at("a host score that can't be")));
  cover("hosts many would visit again, few would, just enough voices, thousands, mine", scores.some((s) => s.of > 50 && s.again / s.of > 0.8) && scores.some((s) => s.again / s.of < 0.5) && scores.some((s) => s.of === 5) && scores.some((s) => s.of > 1000) && db.users.find((u) => u.id === ME).hostScore);
  cover("a host without enough voices", db.events.some((e) => state(e) === "upcoming" && !db.users.find((u) => u.id === e.hostId).hostScore));
  const wasAt = db.events.filter((e) => state(e) === "ended" && e.hostId !== ME && db.members.some((m) => m.id === `${e.id}_${ME}` && m.checkedInAt));
  const friendOf = (id) => db.friendships.some((f) => f.status === "accepted" && f.userIds.includes(ME) && f.userIds.includes(id));
  const recent = (e) => now < e.endsAt + 5 * 86_400_000;
  const saidIt = (e) => db.reviews.some((r) => r.id === `${e.id}_${ME}`);
  cover("a party I can say something about, one I did, one too late, one of a friend", wasAt.some((e) => recent(e) && !saidIt(e) && !friendOf(e.hostId)) && wasAt.some(saidIt) && wasAt.some((e) => !recent(e)) && wasAt.some((e) => recent(e) && friendOf(e.hostId)));
  cover("who asks me: always shows up, sometimes, too few parties to say", ["u_petros", "u_eleni_gr", "u_jay", "u_emmy", "u_kim"].every((id) => db.records.some((r) => r.id === id) && db.requests.some((r) => r.userId === id && hosted.some((e) => e.id === r.eventId))));
  cover("a live party without an ending", db.events.some((e) => state(e) === "live" && iAmAt(e.id) && !ids.endings.has(e.id)));
  cover("a thank-you waiting, notes answered and not, the longest", db.farewells.some((f) => f.userId === ME && f.deliverAt > now) && db.farewellNotes.some((n) => n.answeredAt) && db.farewellNotes.some((n) => !n.answeredAt) && db.farewellNotes.some((n) => n.note.length > 110));
  const lifts = db.liftNotes.filter((n) => party(n.eventId).hostId === ME);
  cover("a lift note that is open, closed, muted, answered, too early", lifts.some((n) => !n.closed && n.startsAt < now) && lifts.some((n) => n.closed) && lifts.some((n) => n.mutedUntil > now && n.answer) && lifts.some((n) => n.startsAt > now));
  cover("a lift note that is over, and one with six signals in an hour", lifts.some((n) => n.endsAt < now) && lifts.some((n) => db.signals.filter((s) => s.token === n.token && s.at > now - 3_600_000).length === 6));
  has(db.signals.map((s) => s.kind), ["bit", "far"], "neighbour's signal");
  cover("people who are new here", db.members.some((m) => m.checkedInAt && party(m.eventId).hostId === ME && state(party(m.eventId)) === "live" && db.users.find((u) => u.id === m.userId).stats.attended <= 1));
  cover("a host who welcomed people", db.users.some((u) => u.stats.welcomed > 0));
  cover("a request of mine the host has seen, and one nobody looked at", ["seen", "not"].every((want) => mine.some((r) => r.status === "pending" && (want === "seen") === !!r.seenAt && !["ended", "cancelled"].includes(state(party(r.eventId))))));
  cover("a party of mine with one request, and one with a flood", hosted.some((e) => pending(e).length === 1) && hosted.some((e) => pending(e).length === 46));
  cover("a party I'm in that starts within two hours, and one later", ["soon", "later"].every((want) => db.events.some((e) => iAmAt(e.id) && e.hostId !== ME && e.startsAt > now && (want === "soon") === (e.startsAt - now <= 2 * 3_600_000))));
  cover("a party tomorrow night, on any day and at any hour", db.events.some((e) => e.id === "e_tomorrow" && e.startsAt - now > 6 * 3600_000 && e.startsAt - now < 45 * 3600_000));
  cover("a code from someone who blocked me", codes.some((i) => db.blocks.some((b) => b.byId === i.fromId && b.userId === ME)));
  cover("twelve thank-yous at one party", hosted.some((e) => db.farewellNotes.filter((n) => n.eventId === e.id).length === 12));
  cover("someone without pings", db.pings.some((p) => !p.parties && !p.requests && !p.messages));
  const newbie = JSON.stringify({ ...db, users: [] });
  cover("an account whose sign-up was cut off", HALFWAY_USER_ID && !ids.users.has(HALFWAY_USER_ID));
  cover("an account with nothing in it", ids.users.has("u_newbie") && !newbie.includes("u_newbie"));

  // Android refuses to read back a saved value over 2 MB.
  const size = Buffer.byteLength(JSON.stringify(db));
  check(size < 1_200_000, at(`the city is ${Math.round(size / 1024)} KB, too big to save safely`));
  return { size, rows: Object.fromEntries(Object.entries(db).map(([k, v]) => [k, v.length])) };
}

// Any hour, any weekday, and both clock changes.
let last;
for (let h = 0; h < 7 * 24; h += 5) last = checkCity(Date.UTC(2026, 11, 28, h, 30), `day ${Math.floor(h / 24)}, ${h % 24}:30 UTC`);
checkCity(new Date(2026, 2, 28, 23, 0).getTime(), "before the spring clock change");
checkCity(new Date(2026, 9, 24, 23, 0).getTime(), "before the autumn clock change");
last = checkCity(Date.now(), "now");

const unique = [...new Set(problems)];
if (unique.length) {
  console.error(unique.slice(0, 40).join("\n"));
  console.error(`\n${unique.length} problems in the demo city`);
  process.exit(1);
}
console.log("Demo city is consistent and covers every state.");
console.log(`${Math.round(last.size / 1024)} KB:`, last.rows);
