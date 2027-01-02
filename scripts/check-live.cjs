/**
 * Runs the app's own live backend code against the local emulators, as different people:
 * `npm run emulators:check`. It needs a fresh demo city, because it changes it.
 *
 * It waits long, because every function takes seconds to start here, one after the other.
 * The emulators don't enforce indexes. Everything else is as in the real project:
 * the rules, the functions, and the client library.
 */
process.env.EXPO_PUBLIC_EMULATOR_HOST = "127.0.0.1";
delete process.env.EXPO_PUBLIC_USE_DEMO;
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const Module = require("node:module");
const path = require("node:path");
require("./load-ts.cjs");

// What only exists on a phone. Nothing here touches the backend.
const kept = new Map();
const PHONE = {
  "react-native": { Platform: { OS: "android" }, AppState: { addEventListener: () => ({ remove() {} }) } },
  "@react-native-async-storage/async-storage": {
    getItem: async (k) => kept.get(k) ?? null,
    setItem: async (k, v) => void kept.set(k, v),
    removeItem: async (k) => void kept.delete(k),
  },
  "@react-native-community/netinfo": { configure() {}, fetch: async () => ({ isConnected: true }), addEventListener: () => () => {} },
  "expo-crypto": { getRandomValues: (a) => require("node:crypto").webcrypto.getRandomValues(a) },
};
const load = Module._load;
Module._load = (request, ...rest) => {
  if (request in PHONE) return { __esModule: true, default: PHONE[request], ...PHONE[request] };
  if (/^(expo|react-native|@expo|@react-native)/.test(request)) return {};
  return load(request, ...rest);
};

const { firebaseApi } = require("../src/services/api/firebaseApi");
const { guarded } = require("../src/services/api/guard");
const { tallyOf } = require("../src/utils/night");
const { gameTally } = require("../src/utils/games");
const api = guarded(firebaseApi);

/** Like two people who share a phone: the second must not see what the first had loaded. */
const as = async (handle) => {
  await api.signOut();
  await api.signIn(`${handle}@tipsy.demo`, "tipsy-demo");
};
/** The first value of a listener that passes, or its error. */
const until = (subscribe, ok = () => true, what = "a listener") =>
  new Promise((resolve, reject) => {
    let stop;
    let last;
    let over = false;
    const end = (finish) => (value) => {
      if (over) return;
      over = true;
      clearTimeout(timer);
      setTimeout(() => stop?.());
      finish(value);
    };
    const timer = setTimeout(() => end(reject)(new Error(`Waited too long for ${what}: ${JSON.stringify(last)?.slice(0, 300)}`)), 150_000);
    stop = subscribe((value) => {
      last = value;
      if (ok(value)) end(resolve)(value);
    }, end(reject));
  });
const event = (id, ok, what) => until((cb, no) => api.subscribeEvent(id, cb, no), (e) => e && (!ok || ok(e)), what ?? id);
const refused = (work, message) => assert.rejects(work, message ? { message } : undefined);

const [, , part] = process.argv;
const steps = [];
const step = (who, name, run) => who === part && steps.push([name, run]);

step("guest", "what every screen loads", async () => {
  await as("alexp");
  const me = "u_me";
  const [events, hosted, requests, joined] = await Promise.all([
    api.listDiscoveryEvents(null, 0),
    api.listEventsHostedBy(me),
    until((cb, no) => api.subscribeMyRequests(me, cb, no)),
    api.listEventsAttending(me),
  ]);
  assert.ok(events.length > 10 && hosted.length > 8 && requests.length > 15 && joined.length > 8);
  assert.equal(events.some((e) => e.visibility === "inviteOnly"), false);
  assert.ok((await until((cb, no) => api.subscribeNotifications(me, cb, no))).length > 30);
  assert.ok((await until((cb, no) => api.subscribeChats(me, cb, no))).length > 10);
  const found = await api.searchUsers("ελεν");
  assert.ok(found.some((u) => u.id === "u_eleni_gr"));
});

step("guest", "one of each list on a party and in a chat", async () => {
  await as("alexp");
  const party = "e_rooftop_live";
  const first = (method, ...args) => until((cb, no) => api[method](...args, cb, no), (all) => all.length > 0, method);
  await Promise.all([
    first("subscribeMembers", party),
    first("subscribeAnnouncements", party),
    first("subscribeEventMedia", party, 20),
    first("subscribeMessages", `event_${party}`, 20),
  ]);
  const text = `Hello from the check ${Date.now()}`;
  await api.sendMessage("u_me", { chatId: `event_${party}`, text });
  await until((cb, no) => api.subscribeMessages(`event_${party}`, 20, cb, no), (all) => all.some((m) => m.text === text));
});

step("guest", "the key", async () => {
  await as("alexp");
  assert.equal((await event("e_key_open")).location.address ?? null, null);
  assert.equal(await api.getEntryInfo("e_key_open"), null);
  assert.ok((await until((cb, no) => api.subscribeMyKey("e_key_open", "u_me", cb, no))).askedAgainAt);
  await refused(api.confirmComing("e_key_open", "u_me", 3));
  await api.confirmComing("e_key_open", "u_me", 1);
  await event("e_key_open", (e) => e.location.address?.startsWith("Apostolou"), "the address");
  assert.equal((await api.getEntryInfo("e_key_open")).bell, "D. Pappas");
  await refused(api.confirmComing("e_key_later", "u_me", 0));
});

step("host", "counting heads as a host", async () => {
  await as("alexp");
  const keys = (ok, what) => until((cb, no) => api.subscribeKeys("e_host_keys", cb, no), ok, what);
  assert.ok((await keys()).length > 5);
  await api.askAgain("e_host_keys", "u_elena");
  await keys((k) => k.find((x) => x.userId === "u_elena")?.askedAgainAt, "the second question");
  const { approved } = (await event("e_host_keys")).counts;
  await api.respondToRequest("e_host_keys_u_hari", "released");
  await event("e_host_keys", (e) => e.counts.approved === approved - 2, "two free places");
  await api.markRequestSeen("e_host_keys_u_jun");
  await api.giveJob("e_host_keys_u_yannis_v", true);
  await event("e_host_keys", (e) => e.jobsTaken.includes("music"), "the music");
  await api.setEntryInfo("e_host_keys", { bell: "Alex", floor: null, hint: null, exit: null });
});

step("host", "publishing the fullest party there is, without photos and the bell", async () => {
  await as("alexp");
  const last = await event("e_house_past");
  const HOUR = 3_600_000;
  const link = "https://example.com/c.jpg";
  // All its documents together have to stay under the rules' limit of 1000 expressions.
  const id = await api.createEvent("u_me", {
    title: "From the check", description: "A long night", category: "house", coverUrl: link, coverVideoUrl: link,
    startsAt: Date.now() + 30 * HOUR, endsAt: Date.now() + 36 * HOUR, timezone: "Europe/Athens", capacity: 30, minAge: 21,
    rules: ["Shoes off", "Be kind"], amenities: ["dj", "drinks", "view"], music: ["house", "disco"], playlistUrl: link, dressCode: "Neon",
    entry: { type: "free", price: null, currency: "EUR" }, visibility: "private", exactLocation: { latitude: 37.9634, longitude: 23.7241 },
    address: "Falirou 21", city: "Athens", postalCode: "11741", areaLabel: "Koukaki", hiddenUntilApproved: true, tags: ["check"],
    previous: { id: last.id, title: last.title, startsAt: last.startsAt, albumShared: false },
    keyHour: { opensBefore: 300, locksAfter: 120 }, jobs: { door: 0, music: 0, introducer: 60 },
    entryInfo: { bell: "Alex", floor: "4", hint: "Blue door", exit: "Green button" }, off: ["wall", "bell"],
  });
  assert.deepEqual((await event(id)).off, ["wall", "bell"]);
  await api.updateEvent(id, { off: ["games"] });
  await event(id, (e) => e.off.length === 1 && e.off[0] === "games", "the photos, back again");
  await api.updateEvent(id, { off: [], title: "From the check, with everything" });
  await event(id, (e) => e.off.length === 0, "everything, back again");
  await refused(api.updateEvent(id, { off: ["guests"] }));
  await api.cancelEvent(id);
});

step("guest", "codes", async () => {
  await as("alexp");
  assert.equal((await api.lookUpInvite("dem-key")).eventId, "e_secret");
  assert.equal((await api.takeKey("DEMKEY")).status, "approved");
  await event("e_secret", (e) => e.location.address, "the way in");
  assert.equal((await api.takeKey("PACKED")).status, "pending");
  for (const code of ["USEDUP", "CLOSED", "PASTED", "NOBODY"]) await refused(api.lookUpInvite(code));
  const code = await api.createInvite("e_host_keys", "Test", 2);
  await until((cb, no) => api.subscribeInvites("e_host_keys", cb, no), (all) => all.some((i) => i.code === code));
  await api.closeInvite(code);
  const friend = await api.setPlusOne("e_key_open", "g0", "keySent");
  await as("jun");
  assert.equal((await api.takeKey(friend)).eventId, "e_key_open");
  await as("iris19");
  assert.equal((await api.lookUpInvite("SPLASH")).problem, "too-young");
});

step("guest", "leaving, and asking again with a friend", async () => {
  await as("alexp");
  await api.leaveParty("e_key_open", "u_me");
  await until((cb, no) => api.subscribeMyRequests("u_me", cb, no), (all) => all.find((r) => r.eventId === "e_key_open")?.left, "having left");
  await api.requestToJoin("e_key_open", "u_me", null, 1, { guests: ["Mara"] });
  await as("dim.tri");
  const all = await until((cb, no) => api.subscribeEventRequests("e_key_open", cb, no), (r) => r.some((x) => x.userId === "u_me" && x.status === "pending"));
  const mine = all.find((r) => r.userId === "u_me");
  assert.equal(mine.guests[0].name, "Mara");
});

step("guest", "a party game, from both sides of the table", async () => {
  const party = "e_host_live";
  const game = (ok, what) => until((cb, no) => api.subscribeGame(party, cb, no), ok, what);
  await as("alexp");
  await api.startGame(party, "u_me", "never", true);
  await refused(api.startGame(party, "u_me", "kings", false));
  await as("sofia.laz");
  await api.sitDown(party, "u_sofia");
  await refused(api.nextRound(party, 1, null));
  await refused(until((cb, no) => api.subscribeAnswers(party, cb, no)));
  await as("alexp");
  await game((g) => g?.players.length === 2, "two players");
  await api.nextRound(party, 1, null);
  await api.answerRound(party, "u_me", 1, "a");
  await as("sofia.laz");
  await game((g) => g?.round === 1, "the first round");
  await api.answerRound(party, "u_sofia", 1, "b");
  await refused(api.answerRound(party, "u_sofia", 2, "b"));
  await until((cb, no) => api.subscribeMyAnswer(party, "u_sofia", cb, no), (a) => a?.choice === "b");
  await as("alexp");
  await until((cb, no) => api.subscribeAnswers(party, cb, no), (all) => all.length === 2, "both answers");
  await api.showRound(party, { a: 1, b: 1 });
  await api.nextRound(party, 2, null);
  await api.leaveTable(party, "u_me");
  await game((g) => g?.dealerId === "u_sofia", "the next dealer");
  await api.endGame(party);
  await game((g) => g === null, "an empty table");
  // The next game starts from nothing: in its first round the old answers are still there, and don't count.
  await as("sofia.laz");
  await api.startGame(party, "u_sofia", "never", false);
  await api.nextRound(party, 1, null);
  const fresh = await game((g) => g?.round === 1, "the next game");
  const old = await until((cb, no) => api.subscribeAnswers(party, cb, no), (all) => all.length === 2, "the old answers");
  assert.deepEqual(gameTally(fresh, old), {});
  await api.answerRound(party, "u_sofia", 1, "b");
  const now = await until((cb, no) => api.subscribeAnswers(party, cb, no), (all) => all.some((x) => x.at > old[0].at && x.at > old[1].at), "the new answer");
  assert.deepEqual(gameTally(fresh, now), { b: 1 });
  await api.endGame(party);
  // Somebody else's table, with my turn on it.
  await as("alexp");
  await api.chooseTruth("e_ending", "dare");
  await until((cb, no) => api.subscribeGame("e_ending", cb, no), (g) => g?.choice === "dare");
  await refused(api.sitDown("e_host_tie", "u_me"));
});

step("guest", "meeting somebody, and a duel that isn't wanted", async () => {
  const meets = (party, me, ok, what) => until((cb, no) => api.subscribeMeets(party, me, cb, no), ok, what);
  const duel = (m) => m.kind === "duel";
  // Grace has tapped mine already, so the right one is all that's missing.
  await as("alexp");
  const [pair] = await meets("e_ending", "u_me", (all) => all.length === 1, "Grace");
  await refused(api.meet("e_ending", "u_me", { do: "picture", meetId: pair.id, picture: (pair.pictures.u_grace_e + 1) % 6 }));
  await api.meet("e_ending", "u_me", { do: "picture", meetId: pair.id, picture: pair.pictures.u_grace_e });
  const [met] = await meets("e_ending", "u_me", (all) => all[0]?.state === "done", "having met Grace");
  assert.equal(met.lit, true);
  await until((cb, no) => api.subscribeStreet("e_ending", cb, no), (s) => s?.lights === 1, "one window");

  // Marcos has said that he won. Whoever comes second has to hear that they don't agree.
  const open = (all) => all.find((m) => duel(m) && m.state === "open");
  const fight = open(await meets("e_host_ending", "u_me", open, "the duel with Marcos"));
  assert.equal(fight.clash, false);
  await api.meet("e_host_ending", "u_me", { do: "won", meetId: fight.id, winnerId: "u_me" });
  const after = open(await meets("e_host_ending", "u_me", (all) => open(all)?.clash, "not agreeing"));
  assert.deepEqual(after.answers, {});

  // From nothing: a room nobody has opened yet.
  const party = "e_host_live";
  await refused(api.meet(party, "u_me", { do: "find" }));
  await api.meet(party, "u_me", { do: "join", as: "man", wish: "everyone", clue: "By the speaker" });
  await api.meet(party, "u_me", { do: "find" });
  await as("sofia.laz");
  // What Alex looks for is nobody's business.
  await refused(until((cb, no) => api.subscribeMyMeeting(party, "u_me", cb, no)));
  await api.meet(party, "u_sofia", { do: "join", as: "woman", wish: "everyone", clue: null });
  await api.meet(party, "u_sofia", { do: "find" });
  const [sent] = await meets(party, "u_sofia", (all) => all.length === 1, "being sent to Alex");
  assert.equal(sent.people.u_me.clue, "By the speaker");
  await api.meet(party, "u_sofia", { do: "picture", meetId: sent.id, picture: sent.pictures.u_me });
  await as("alexp");
  await api.meet(party, "u_me", { do: "picture", meetId: sent.id, picture: sent.pictures.u_sofia });
  await meets(party, "u_me", (all) => all[0]?.state === "done", "having met Sofia");
  await api.meet(party, "u_me", { do: "duel", userId: "u_sofia", card: 0 });
  const asked = (await meets(party, "u_me", (all) => all.some(duel), "a duel")).find(duel);
  await as("sofia.laz");
  await api.meet(party, "u_sofia", { do: "answer", meetId: asked.id, yes: false });
  await as("alexp");
  const left = await meets(party, "u_me", (all) => !all.some(duel), "no duel");
  assert.deepEqual(left.map((m) => m.state), ["done"]);
});

step("guest", "whoever deals leaves the party, and the others go on", async () => {
  const party = "e_rooftop_live";
  const game = (ok, what) => until((cb, no) => api.subscribeGame(party, cb, no), ok, what);
  await as("maria.k");
  await api.endGame(party);
  await as("alexp");
  await api.startGame(party, "u_me", "truth", false);
  await as("maria.k");
  await api.sitDown(party, "u_maria");
  await as("alexp");
  await api.nextRound(party, 1, "u_me");
  await api.leaveParty(party, "u_me");
  await as("maria.k");
  const left = await game((g) => g?.dealerId === "u_maria", "the next dealer");
  assert.deepEqual([left.players, left.turnId], [["u_maria"], null]);
  await api.nextRound(party, 2, "u_maria");
});

step("host", "the door", async () => {
  await as("alexp");
  const rings = (id, ok, what) => until((cb, no) => api.subscribeRings(id, cb, no), ok, what);
  assert.equal((await rings("e_host_live")).length, 5);
  await api.takeRing("e_host_live", "u_manos", "u_me");
  await refused(api.takeRing("e_host_live", "u_lefteris", "u_me"));
  await api.letIn("e_host_live", "u_manos");
  await until((cb, no) => api.subscribeLiveNow("e_host_live", cb, no), (n) => n.checkedIn === 3, "three inside");
  await api.notThem("e_host_live", "u_ryan_c", "u_me");
  await until((cb, no) => api.subscribeDoorAlerts("e_host_live", cb, no), (a) => a.length === 2);
  await api.setDoorPeople("e_host_live", ["u_nikos", "u_sofia"]);
  await api.watchDoor("e_host_live", "u_me", true);
  assert.deepEqual((await until((cb, no) => api.subscribeDoor("e_key_yes", cb, no))).people, ["u_me"]);
  assert.equal((await rings("e_key_yes")).length, 1);
  await api.ringDoor("e_key_yes", "u_me", 0);
  await refused(api.ringDoor("e_key_yes", "u_me", 0));
  await as("babis");
  await refused(rings("e_host_live"));
});

step("host", "the last songs", async () => {
  await as("alexp");
  await api.voteLastSong("e_ending", "u_me", "s0");
  await until((cb, no) => api.subscribeMySongVote("e_ending", "u_me", cb, no), (v) => v?.optionId === "s0");
  const ending = await until((cb, no) => api.subscribeEnding("e_host_ending", cb, no));
  const votes = await until((cb, no) => api.subscribeSongVotes("e_host_ending", cb, no));
  const tally = tallyOf(ending, votes);
  assert.deepEqual(tally, { s0: 1, s1: 4, s2: 1 });
  await api.nextSong("e_host_ending", { tally, winnerId: "s1" });
  await refused(api.startEnding("e_host_live", ["One"], null));
  await api.closeNight("e_host_ending");
  await event("e_host_ending", (e) => e.endsAt <= Date.now() + 5000, "the end");
});

step("both", "thank-yous", async () => {
  await as("alexp");
  assert.ok(await api.getFarewell("e_ending", "u_me"));
  await api.leaveFarewell("e_ending", "u_me", "Second thoughts.");
  await api.takeBackFarewell("e_ending", "u_me");
  assert.equal(await api.getFarewell("e_ending", "u_me"), null);
  const notes = (ok) => until((cb, no) => api.subscribeFarewellNotes("e_house_past", cb, no), ok);
  assert.equal((await notes()).length, 4);
  await api.markNoteAnswered("e_house_past", "u_elena");
  await api.deleteFarewellNote("e_house_past", "u_olga_k");
  await notes((n) => n.length === 3 && n.find((x) => x.userId === "u_elena").answeredAt);
});

step("both", "the neighbours", async () => {
  await as("alexp");
  const token = await api.createLiftNote("e_host_live");
  await until((cb, no) => api.subscribeLiftNote("e_host_live", cb, no), (n) => n?.token === token);
  await api.answerNeighbours(token, "five");
  await api.muteNeighbours(token, null);
  await api.signOut();
  // A neighbour has no account.
  await until((cb, no) => api.subscribeNeighbourNote(token, cb, no), (n) => n?.answer === "five");
  await api.sendNeighbourSignal(token, "bit");
  await as("alexp");
  await until((cb, no) => api.subscribeNeighbourSignals(token, cb, no), (s) => s.length === 1);
  await api.closeLiftNote(token);
});

step("both", "how it was, and who shows up", async () => {
  await as("alexp");
  assert.equal(await api.getMyReview("e_past_in", "u_me"), null);
  await api.reviewParty("e_past_in", "u_me", { again: "maybe", good: ["music", "people"] });
  await api.reviewParty("e_past_in", "u_me", { again: "yes", good: ["safe"] });
  const mine = await api.getMyReview("e_past_in", "u_me");
  assert.deepEqual([mine.again, mine.good], ["yes", ["safe"]]);
  assert.equal((await api.getMyReview("e_past_said", "u_me")).again, "yes");
  // Too late, a friend's, one I missed, and my own.
  for (const id of ["e_past_late", "e_past_friend", "e_past_missed", "e_house_past"]) {
    await refused(api.reviewParty(id, "u_me", { again: "yes", good: [] }));
  }
  const { hostScore } = await api.getProfile("u_maria");
  assert.deepEqual([hostScore.again, hostScore.of], [79, 87]);

  const records = (party, ok, what) => until((cb, no) => api.subscribeRecords(party, cb, no), ok, what);
  assert.deepEqual((await records("e_host_busy")).u_petros, { came: 8, of: 8 });
  await as("sofia.laz");
  await refused(records("e_host_busy"));
  await api.requestToJoin("e_house_next", "u_sofia", null, 0);
  await as("alexp");
  const { u_sofia } = await records("e_house_next", (all) => all.u_sofia, "how often Sofia came");
  assert.ok(u_sofia.came <= u_sofia.of);
});

step("both", "pings, blocking, and leaving for good", async () => {
  await as("alexp");
  await api.addPushToken("u_me", "ExponentPushToken[test]");
  await api.setPingSettings("u_me", { messages: false });
  assert.equal((await api.getPingSettings("u_me")).messages, false);
  await api.removePushToken("u_me", "ExponentPushToken[test]");
  await api.blockUser("u_me", "u_jun");
  await as("jun");
  await until(
    (cb) => {
      const timer = setInterval(() => api.getProfile("u_me").then(cb, () => cb(null)), 500);
      return () => clearInterval(timer);
    },
    (u) => u === null,
    "a profile that is gone for Jun",
  );
  await as("kim.alone");
  await api.deleteAccount("u_kim");
  await refused(as("kim.alone"));
});

async function runSteps() {
  let failed = 0;
  for (const [name, run] of steps) {
    const started = Date.now();
    try {
      await run();
      console.log(`ok     ${name} (${Date.now() - started} ms)`);
    } catch (e) {
      failed += 1;
      console.log(`FAILED ${name}\n${e.stack.split("\n").slice(0, 9).join("\n")}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

// Three people at a time, on parties that have nothing to do with each other.
if (part) runSteps();
else {
  const runs = ["guest", "host", "both"].map((name) => {
    const child = spawn(process.execPath, ["scripts/check-live.cjs", name], { cwd: path.resolve(__dirname, ".."), stdio: "inherit" });
    return new Promise((resolve) => child.on("close", resolve));
  });
  Promise.all(runs).then((codes) => process.exit(codes.some(Boolean) ? 1 : 0));
}
