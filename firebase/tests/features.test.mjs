// The functions behind the new features, safety and clean-up. Run: npm run test:rules -- features
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { load, start } from "./functions.fixtures.mjs";

const { db, Timestamp, inHours, get, inbox, pushed, push, person, row, ask, party, refused } =
  start("demo-tipsy-features");
const core = load("core");
const guests = load("guests");
const invites = load("invites");
const logic = load("logic");
const night = load("night");
const pings = load("pings");
const safety = load("safety");
const { cleanUp, KEPT } = load("cleanup");
const { searchKeys } = load("search");

const minute = 60_000;
const put = (docs) => Promise.all(Object.entries(docs).map(([path, data]) => db.doc(path).set(data, { merge: true })));
const count = async () => (await get("events/e")).counts.approved;
const approve = (id = "e_bob", options) => guests.decide(db, "host", id, "approved", options);
/** What Firestore would deliver after `work`. */
const delivered = async (path, work, handler) => {
  const before = await get(path);
  await work();
  await handler(before, await get(path));
};
const requestDelivery = (id, work, delivery = "d") =>
  delivered(`eventRequests/${id}`, work, (b, a) => logic.requestChanged(db, push, id, b, a, delivery));

describe("pings", () => {
  test("the first request pings at once, the next ones together after 15 minutes", async () => {
    const e = await get("events/e");
    const now = Date.now();
    await pings.pingRequest(db, push, "e", e, now);
    assert.deepEqual(pushed.map((p) => p.userId).sort(), ["carol", "host"]);
    for (const m of [1, 5, 14]) await pings.pingRequest(db, push, "e", e, now + m * minute);
    assert.equal(pushed.length, 2);
    await put({ "events/e": { counts: { approved: 1, pending: 5 } } });
    assert.equal(await pings.pingWaiting(db, push, now + 10 * minute), 0);
    assert.equal(await pings.pingWaiting(db, push, now + 16 * minute), 1);
    assert.equal(await pings.pingWaiting(db, push, now + 16 * minute), 0);
    assert.equal(pushed.length, 4);
    assert.equal(pushed[3].title, "5 people are waiting");
  });
  test("nobody waiting anymore: no ping", async () => {
    await put({ "pings/e": { eventId: "e", lastAt: inHours(-1), dueAt: inHours(-0.5) }, "events/e": { counts: { pending: 0 } } });
    assert.equal(await pings.pingWaiting(db, push), 0);
    assert.deepEqual(pushed, []);
  });
  test("a locked screen shows a day and an area, no title and no surname", async () => {
    await put({ "events/e": { location: { approx: { areaLabel: "Koukaki" } } } });
    await requestDelivery("e_bob", () => approve());
    assert.equal(pushed.length, 1);
    assert.match(pushed[0].body, /^\w+day, Koukaki\.$/);
    assert.doesNotMatch(JSON.stringify(pushed), /Rooftop|Surname/);
    assert.deepEqual(await inbox("bob"), ["requestApproved"]);
  });

  describe("sending them", () => {
    let sent;
    const answer = (data, ok = true) => async (url, init) => {
      sent.push(JSON.parse(init.body));
      return { ok, status: ok ? 200 : 500, json: async () => ({ data }) };
    };
    const ping = { userId: "bob", kind: "parties", type: "eventUpdated", title: "New time", body: "x" };
    let failed;
    const send = (reply, x = {}) => pings.expoPush(db, (e) => failed.push(e.message), reply)({ ...ping, ...x });
    beforeEach(async () => {
      sent = [];
      failed = [];
      await put({ "users/bob/private/push": { tokens: ["one", "two"] } });
    });

    test("goes to every phone, and forgets one that is gone", async () => {
      await send(answer([{ status: "ok" }, { status: "error", details: { error: "DeviceNotRegistered" } }]));
      assert.deepEqual(sent[0].map((m) => m.to), ["one", "two"]);
      assert.deepEqual((await get("users/bob/private/push")).tokens, ["one"]);
      assert.deepEqual(failed, []);
    });
    test("respects each switch, and needs a phone", async () => {
      await put({ "users/bob/private/push": { parties: false } });
      await send(answer([]));
      await put({ "users/bob/private/push": { parties: true }, "users/bob": { settings: { quiet: ["going"] } } });
      await send(answer([]));
      await send(answer([]), { userId: "alice" });
      assert.deepEqual(sent, []);
    });
    test("a push service that is down is reported, and stops nothing", async () => {
      await send(answer([], false));
      await send(async () => Promise.reject(new Error("no network")));
      assert.deepEqual(failed, ["Expo push answered 500", "no network"]);
    });
  });
});

describe("Key Hour", () => {
  const joined = async (x = {}) => {
    await put({ "events/e": { capacity: 10 }, "events/e/keys/bob": { answer: "coming" }, "events/e/rings/bob": { count: 1 }, ...x });
    await approve();
  };

  test("an answer from last time doesn't open the address again", async () => {
    await joined();
    assert.equal(await get("events/e/keys/bob"), undefined);
  });
  test("\"I can't make it\" frees every place, tells the host, and they may ask again", async () => {
    await joined();
    assert.equal(await count(), 3);
    await put({
      "events/e/keys/bob": { answer: "coming" },
      "events/e/rings/bob": { count: 1 },
      "events/e/private/door": { people: ["bob", "alice"], watching: {} },
    });
    const leave = () => guests.leaveParty(db, "bob", "e");
    await requestDelivery("e_bob", leave);
    assert.deepEqual((await get("events/e/private/door")).people, ["alice"]);
    await leave();
    assert.equal(await count(), 1);
    assert.equal(await get("eventMembers/e_bob"), undefined);
    assert.equal(await get("events/e/rings/bob"), undefined);
    assert.equal((await get("events/e/keys/bob")).answer, "cant");
    assert.deepEqual((await get("chats/event_e")).participantIds, ["host"]);
    assert.equal((await get("eventRequests/e_bob")).status, "cancelled");
    assert.deepEqual(await inbox("host"), ["guestNews"]);
    assert.deepEqual(pushed, []);
  });
  test("only someone on the list leaves, and not after the party", async () => {
    await assert.rejects(guests.leaveParty(db, "bob", "e"), refused("not-in"));
    await assert.rejects(guests.leaveParty(db, "alice", "e"), refused("not-in"));
    await assert.rejects(guests.leaveParty(db, "bob", "a/b"), refused("bad-request"));
    await joined();
    await put({ "events/e": { endsAt: inHours(-1) } });
    await assert.rejects(guests.leaveParty(db, "bob", "e"), refused("over"));
  });
  test("the host takes a silent guest's spot back, once, and the guest is told", async () => {
    await assert.rejects(guests.decide(db, "host", "e_bob", "released"), refused("already-answered"));
    await joined();
    const release = () => guests.decide(db, "host", "e_bob", "released");
    await requestDelivery("e_bob", release);
    await release();
    assert.equal(await count(), 1);
    assert.deepEqual(
      [(await get("eventRequests/e_bob")).status, (await get("eventRequests/e_bob")).takenBack],
      ["cancelled", true],
    );
    assert.deepEqual(await inbox("bob"), ["requestRejected"]);
  });
  test("\"Ask again\" reaches the guest once", async () => {
    await put({ "events/e": { host: person("host") } });
    const asked = { answer: null, askedAgainAt: Timestamp.now() };
    for (let i = 0; i < 2; i++) await night.keyChanged(db, push, "e", "bob", undefined, asked);
    await night.keyChanged(db, push, "e", "bob", asked, { ...asked, answer: "coming" });
    assert.deepEqual(await inbox("bob"), ["stillComing"]);
    assert.equal(pushed.length, 1);
  });
  test("a party moved to another day asks everyone again; within the key hour it doesn't", async () => {
    const keyHour = { opensBefore: 300, locksAfter: 120 };
    const before = party({ keyHour });
    const move = async (h) => {
      await put({ "events/e/keys/bob": { answer: "coming" } });
      const after = party({ keyHour, startsAt: inHours(h), endsAt: inHours(h + 4) });
      await db.doc("events/e").set(after);
      await logic.eventChanged(db, push, "e", before, after);
      return get("events/e/keys/bob");
    };
    assert.ok(await move(4));
    assert.equal(await move(27), undefined);
  });
  test("the approval says when the address opens", async () => {
    await put({ "events/e": { keyHour: { opensBefore: 60, locksAfter: 120 } } });
    await requestDelivery("e_bob", () => approve());
    const [news] = (await db.collection("notifications").where("userId", "==", "bob").get()).docs;
    assert.match(news.data().body, /The address opens .*\d\d:\d\d, once you say/);
  });
});

describe("an age limit", () => {
  const born = (years) => Timestamp.fromDate(new Date(Date.UTC(new Date().getUTCFullYear() - years, 0, 1)));
  test("counts at approval too: it may be newer than the request", async () => {
    await put({ "events/e": { minAge: 21 } });
    await assert.rejects(approve(), refused("age-needed"));
    await put({ "users/bob/private/account": { birthDate: born(18) } });
    await assert.rejects(approve(), refused("too-young"));
    await put({ "users/bob/private/account": { birthDate: born(30) } });
    await approve();
  });
});

describe("jobs", () => {
  beforeEach(() =>
    put({ "events/e": { capacity: 10, jobs: { music: 60, door: 0 } }, "eventRequests/e_bob": { job: "music" } }));
  const taken = async () => (await get("events/e")).jobsTaken ?? [];

  test("let in with the job: 45 minutes, on the guest list, and gone for others", async () => {
    await approve("e_bob", { withJob: true });
    const { job } = await get("eventMembers/e_bob");
    assert.equal(job.kind, "music");
    assert.equal(job.endsAt.toMillis() - job.startsAt.toMillis(), 45 * minute);
    assert.equal(job.startsAt.toMillis(), (await get("events/e")).startsAt.toMillis() + 60 * minute);
    assert.deepEqual(await taken(), ["music"]);
    await put({ "eventRequests/e_dan": ask("dan", { job: "music" }) });
    await assert.rejects(approve("e_dan", { withJob: true }), refused("job-taken"));
    await approve("e_dan");
    assert.equal((await get("eventMembers/e_dan")).job, undefined);
  });
  test("a job nobody asked for can't be given", async () => {
    await put({ "eventRequests/e_dan": ask("dan") });
    await assert.rejects(approve("e_dan", { withJob: true }), refused("no-job"));
    await put({ "eventRequests/e_dan": { job: "introducer" } });
    await assert.rejects(approve("e_dan", { withJob: true }), refused("job-taken"));
  });
  test("two co-hosts can't give one job twice", async () => {
    await approve();
    await put({ "eventRequests/e_dan": ask("dan", { job: "music" }) });
    await approve("e_dan");
    const both = await Promise.allSettled([
      guests.giveJob(db, "host", "e_bob", true),
      guests.giveJob(db, "carol", "e_dan", true),
    ]);
    assert.deepEqual(both.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
    await assert.rejects(guests.giveJob(db, "bob", "e_bob", true), refused("not-host"));
  });
  test("given later the guest hears of it, and the host can take it back", async () => {
    await approve();
    await requestDelivery("e_bob", () => guests.giveJob(db, "host", "e_bob", true));
    assert.deepEqual(await inbox("bob"), ["job"]);
    await guests.giveJob(db, "host", "e_bob", false);
    assert.deepEqual(await taken(), []);
    assert.equal((await get("eventMembers/e_bob")).job, undefined);
  });
  test("\"I can't do it\" opens the job again and keeps the spot, also delivered twice", async () => {
    await approve("e_bob", { withJob: true });
    const before = await get("eventRequests/e_bob");
    await db.doc("eventRequests/e_bob").update({ job: null });
    const after = await get("eventRequests/e_bob");
    for (let i = 0; i < 2; i++) await logic.requestChanged(db, push, "e_bob", before, after, "drop");
    assert.deepEqual(await taken(), []);
    const member = await get("eventMembers/e_bob");
    assert.ok(member);
    assert.equal(member.job, undefined);
    assert.equal(await count(), 3);
    assert.deepEqual(await inbox("host"), ["job"]);
  });
  test("the party moves, and the job with it; a job the host drops is gone", async () => {
    await approve("e_bob", { withJob: true });
    const change = async (x) => {
      const before = await get("events/e");
      await db.doc("events/e").update(x);
      await logic.eventChanged(db, push, "e", before, await get("events/e"));
      return (await get("eventMembers/e_bob")).job;
    };
    const startsAt = inHours(20);
    const job = await change({ startsAt, endsAt: inHours(25) });
    assert.equal(job.startsAt.toMillis(), startsAt.toMillis() + 60 * minute);
    assert.equal(await change({ jobs: { door: 0 } }), undefined);
    assert.deepEqual(await taken(), []);
    assert.equal((await get("eventRequests/e_bob")).jobGiven, false);
  });
  test("a guest who leaves leaves the job too", async () => {
    await approve("e_bob", { withJob: true });
    await guests.leaveParty(db, "bob", "e");
    assert.deepEqual(await taken(), []);
  });
});

describe("codes", () => {
  const make = async (x = {}) => (await invites.createInvite(db, "host", { eventId: "e", ...x })).code;
  beforeEach(() => put({ "events/e": { host: person("host"), location: { approx: { areaLabel: "Koukaki" } } } }));

  test("only the host's side makes one, for one to ten people, and not without end", async () => {
    const code = await make({ label: "  Eleni  " });
    assert.match(code, /^[A-HJKMNP-Z2-9]{6}$/);
    const invite = await get(`invites/${code}`);
    assert.deepEqual([invite.label, invite.maxUses, invite.usedBy, invite.fromName], ["Eleni", 1, [], "host"]);
    await assert.rejects(invites.createInvite(db, "alice", { eventId: "e" }), refused("not-host"));
    for (const maxUses of [0, 11, 1.5, "many"]) await assert.rejects(make({ maxUses }), refused("bad-request"));
    await Promise.all(Array.from({ length: 49 }, (_, i) => db.doc(`invites/X${i}`).set({ eventId: "e", kind: "host" })));
    await assert.rejects(make(), refused("too-many-invites"));
  });
  test("looked up in any spelling, it shows the party and never the address", async () => {
    const code = await make();
    const found = await invites.lookUpInvite(db, "alice", ` ${code.slice(0, 3).toLowerCase()}-${code.slice(3)} `);
    assert.deepEqual([found.title, found.area, found.fromName, found.problem], ["Rooftop", "Koukaki", "host", null]);
    assert.doesNotMatch(JSON.stringify(found), /latitude|address/);
    assert.equal((await invites.lookUpInvite(db, "host", code)).problem, "already-in");
  });
  test("taking it puts you on the list; the host hears of it, you don't need to", async () => {
    const code = await make();
    await requestDelivery("e_alice", () => invites.takeKey(db, "alice", code));
    assert.equal(await count(), 2);
    assert.ok(await get("eventMembers/e_alice"));
    assert.deepEqual((await get(`invites/${code}`)).usedBy, ["alice"]);
    assert.deepEqual((await get("eventRequests/e_alice")).invitedBy, { userId: "host", displayName: "host" });
    assert.deepEqual(await inbox("host"), ["guestNews"]);
    assert.deepEqual(await inbox("alice"), []);
    await assert.rejects(invites.takeKey(db, "alice", code), refused("already-in"));
    await assert.rejects(invites.takeKey(db, "bob", code), refused("used"));
  });
  test("two people take a one-person code at once, and one gets it", async () => {
    const code = await make();
    const both = await Promise.allSettled(["alice", "bob"].map((u) => invites.takeKey(db, u, code)));
    assert.deepEqual(both.map((r) => r.status).sort(), ["fulfilled", "rejected"]);
    assert.equal(await count(), 2);
  });
  test("each reason has its own word", async () => {
    const code = await make();
    const fails = async (reason, x) => {
      const before = await get("events/e");
      await put(x);
      await assert.rejects(invites.takeKey(db, "alice", code), refused(reason));
      await db.doc("events/e").set(before);
    };
    await fails("over", { "events/e": { endsAt: inHours(-1) } });
    await fails("over", { "events/e": { status: "cancelled" } });
    await fails("age-needed", { "events/e": { minAge: 18 } });
    await fails("closed", { [`invites/${code}`]: { closed: true } });
  });
  test("a full party makes it a request like any other", async () => {
    const code = await make();
    await put({ "events/e": { capacity: 1 } });
    assert.equal((await invites.lookUpInvite(db, "alice", code)).problem, "full");
    assert.equal((await invites.takeKey(db, "alice", code)).status, "pending");
    assert.equal(await count(), 1);
    assert.equal((await get("eventRequests/e_alice")).status, "pending");
    assert.deepEqual((await get(`invites/${code}`)).usedBy, []);
  });
  test("someone the host blocked, or took off the list, learns nothing", async () => {
    const code = await make();
    await put({ "blocks/host_alice": { byId: "host", userId: "alice" }, "eventRequests/e_bob": { status: "blocked" } });
    for (const u of ["alice", "bob"]) {
      await assert.rejects(invites.lookUpInvite(db, u, code), refused("unknown"));
      await assert.rejects(invites.takeKey(db, u, code), refused("unknown"));
    }
  });
  test("ten wrong codes an hour, then none, not even a right one", async () => {
    const code = await make();
    for (let i = 0; i < 10; i++) await assert.rejects(invites.takeKey(db, "alice", `WRONG${i}`), refused("unknown"));
    await assert.rejects(invites.lookUpInvite(db, "alice", code), refused("too-many-tries"));
    await put({ "limits/alice": { wrongCodes: Array(10).fill(inHours(-2)) } });
    await invites.lookUpInvite(db, "alice", code);
  });

  describe("for the friends someone brings", () => {
    const friend = (id, name) => ({ id, name, status: "with" });
    const set = (guestId, status, who = "bob") => invites.setPlusOne(db, who, { eventId: "e", guestId, status });
    const mine = async () => (await get("eventRequests/e_bob")).guests.map((g) => g.status);
    beforeEach(async () => {
      await put({ "eventRequests/e_bob": { plusOnes: 2, guests: [friend("g0", "Eleni"), friend("g1", "Petros")] } });
      await approve();
    });

    test("a friend's own key leaves the number of people the same", async () => {
      assert.equal(await count(), 4);
      const { code } = await set("g0", "keySent");
      assert.equal((await set("g0", "keySent")).code, code);
      await invites.takeKey(db, "alice", code);
      assert.equal(await count(), 4);
      assert.equal((await get("eventMembers/e_bob")).plusOnes, 1);
      assert.equal((await get("eventRequests/e_bob")).plusOnes, 1);
      assert.deepEqual(await mine(), ["keyUsed", "with"]);
      assert.equal((await get("eventRequests/e_alice")).invitedBy.userId, "bob");
      await assert.rejects(set("g0", "cant"), refused("used"));
      // Both leave: every place is free again.
      await guests.leaveParty(db, "bob", "e");
      await guests.leaveParty(db, "alice", "e");
      assert.equal(await count(), 1);
    });
    test("\"Can't come\" frees one place, once, and closes their key", async () => {
      const { code } = await set("g0", "keySent");
      await set("g0", "cant");
      await set("g0", "cant");
      assert.equal(await count(), 3);
      assert.equal((await get("eventMembers/e_bob")).plusOnes, 1);
      await assert.rejects(invites.takeKey(db, "alice", code), refused("closed"));
    });
    test("a key taken back, or from someone who left, opens nothing", async () => {
      const { code } = await set("g0", "keySent");
      await set("g0", "with");
      await assert.rejects(invites.takeKey(db, "alice", code), refused("closed"));
      const { code: other } = await set("g1", "keySent");
      await guests.leaveParty(db, "bob", "e");
      await assert.rejects(invites.takeKey(db, "alice", other), refused("closed"));
    });
    test("only your own friends, and only once you're in", async () => {
      await assert.rejects(set("g0", "cant", "alice"), refused("not-in"));
      await assert.rejects(set("g7", "cant"), refused("no-guest"));
      await assert.rejects(set("g0", "keyUsed"), refused("bad-request"));
    });
  });
});

describe("the door", () => {
  const ring = (x = {}) => ({ count: 1, status: "waiting", takenBy: null, ...x });
  const job = (from, to) => ({ kind: "door", startsAt: inHours(from), endsAt: inHours(to) });
  beforeEach(() =>
    put({
      "eventMembers/e_alice": row("e", "alice"),
      "eventMembers/e_dan": row("e", "dan", { job: job(-0.2, 0.5) }),
      "eventMembers/e_eve": row("e", "eve", { job: job(-3, -2) }),
      "events/e/private/door": { people: ["bob"], watching: {} },
    }));

  test("a ring pings hosts, the guests they chose and the door job, once each", async () => {
    for (let i = 0; i < 2; i++) await night.ringChanged(db, push, "e", "alice", undefined, ring());
    assert.deepEqual(pushed.map((p) => p.userId).sort(), ["bob", "carol", "dan", "host"]);
    await night.ringChanged(db, push, "e", "alice", ring(), ring({ count: 2 }));
    assert.equal(pushed.length, 8);
    await night.ringChanged(db, push, "e", "alice", ring(), ring({ status: "taken", takenBy: "bob" }));
    assert.equal(pushed.length, 8);
    assert.deepEqual(await inbox("host"), []);
  });
  test("\"It's them\" checks the guest in", async () => {
    await night.ringChanged(db, push, "e", "alice", ring({ status: "taken" }), ring({ status: "in" }));
    const { checkedInAt } = await get("eventMembers/e_alice");
    assert.ok(checkedInAt);
    await night.ringChanged(db, push, "e", "alice", ring({ status: "taken" }), ring({ status: "in" }));
    assert.deepEqual((await get("eventMembers/e_alice")).checkedInAt, checkedInAt);
    await night.ringChanged(db, push, "e", "gone", ring({ status: "taken" }), ring({ status: "in" }));
    assert.equal(await get("eventMembers/e_gone"), undefined);
  });
  test("\"It's not them\" reaches the hosts, not the guest", async () => {
    for (let i = 0; i < 2; i++) await night.doorAlerted(db, push, "e", "alice", { by: "bob" });
    for (const u of ["host", "carol"]) assert.deepEqual(await inbox(u), ["doorAlert"]);
    assert.deepEqual(await inbox("alice"), []);
    assert.doesNotMatch(JSON.stringify(pushed), /alice Surname|bob/);
  });
  test("how many are here, and how many of them are new", async () => {
    const arrive = async (u, attended) => {
      const before = await get(`eventMembers/e_${u}`);
      await put({ [`users/${u}`]: { ...person(u), stats: { attended } }, [`eventMembers/e_${u}`]: { checkedInAt: Timestamp.now() } });
      const after = await get(`eventMembers/e_${u}`);
      for (let i = 0; i < 2; i++) await logic.memberChanged(db, before, after);
    };
    await arrive("alice", 0);
    assert.deepEqual(await get("events/e/live/now"), { checkedIn: 1, newHere: 1 });
    // Dan was at two others.
    for (const e of ["x", "y"]) await put({ [`eventMembers/${e}_dan`]: row(e, "dan", { checkedInAt: inHours(-90) }) });
    await arrive("dan", 2);
    assert.deepEqual(await get("events/e/live/now"), { checkedIn: 2, newHere: 1 });
  });
});

describe("the note for the neighbours", () => {
  beforeEach(() =>
    put({
      "events/e/private/neighbour": { token: "tok" },
      "neighbourNotes/tok": { startsAt: inHours(3), endsAt: inHours(8), closed: false },
      "neighbourNotes/tok/private/owner": { eventId: "e" },
    }));
  test("a signal pings the hosts, louder once more, and not after it was closed", async () => {
    const signal = (kind, slot = "7") => night.signalled(db, push, "tok", slot, { kind });
    await signal("bit");
    await signal("bit");
    assert.equal(pushed.length, 2);
    await signal("far");
    assert.equal(pushed.length, 4);
    await put({ "neighbourNotes/tok": { closed: true } });
    await signal("bit", "8");
    assert.equal(pushed.length, 4);
  });
  test("it follows the party's hours, and closes when it is called off", async () => {
    const before = await get("events/e");
    const later = { ...before, endsAt: inHours(9) };
    await logic.eventChanged(db, push, "e", before, later);
    assert.deepEqual((await get("neighbourNotes/tok")).endsAt, later.endsAt);
    await logic.eventChanged(db, push, "e", later, { ...later, status: "cancelled" });
    assert.equal((await get("neighbourNotes/tok")).closed, true);
  });
});

describe("party games", () => {
  const TABLE = "events/e/live/game";
  const game = (x = {}) => ({
    kind: "truth", sips: false, seed: 1, round: 3, phase: "ask", turnId: "bob", choice: "dare",
    tally: {}, players: ["bob", "alice", "host"], dealerId: "bob",
    startedAt: Timestamp.now(), roundAt: Timestamp.now(), ...x,
  });
  const playing = async (x) => {
    await put({ "events/e": { capacity: 10 } });
    await approve();
    await put({ [TABLE]: game(x), [`${TABLE}/answers/bob`]: { round: 3, choice: "a" } });
  };

  test("a dealer who leaves the party hands on the cards, and their turn is over", async () => {
    await playing();
    await guests.leaveParty(db, "bob", "e");
    const { players, dealerId, turnId, choice, round } = await get(TABLE);
    assert.deepEqual([players, dealerId, turnId, choice, round], [["alice", "host"], "alice", null, null, 3]);
    assert.equal(await get(`${TABLE}/answers/bob`), undefined);
  });
  test("somebody else's turn and cards stay as they are", async () => {
    await playing({ dealerId: "host", turnId: "alice" });
    await guests.decide(db, "host", "e_bob", "blocked");
    const { players, dealerId, turnId, choice } = await get(TABLE);
    assert.deepEqual([players, dealerId, turnId, choice], [["alice", "host"], "host", "alice", "dare"]);
  });
  test("with nobody left the table is cleared, and a table without them isn't touched", async () => {
    await playing({ players: ["bob"] });
    await guests.leaveParty(db, "bob", "e");
    assert.equal(await get(TABLE), undefined);

    await put({ "eventRequests/e_bob": { status: "pending" } });
    await playing({ players: ["alice"], dealerId: "alice", turnId: null, choice: null });
    const before = await get(TABLE);
    await guests.removeBlocked(db, "e_bob");
    assert.deepEqual(await get(TABLE), before);
  });
});

describe("the end and the morning after", () => {
  test("\"Close the night\" ends the party at once", async () => {
    const before = party({ status: "live", startsAt: inHours(-4) });
    const after = { ...before, endsAt: inHours(-0.0001) };
    await db.doc("events/e").set(after);
    await logic.eventChanged(db, push, "e", before, after);
    assert.equal((await get("events/e")).status, "ended");
  });
  test("the first 11:00 at least two hours after the end, on the party's clock", () => {
    const at = (iso, zone) => new Date(night.morningAfter(Date.parse(iso), zone)).toISOString();
    assert.equal(at("2026-07-05T01:00:00Z", "Europe/Athens"), "2026-07-05T08:00:00.000Z");
    assert.equal(at("2026-01-05T01:00:00Z", "Europe/Athens"), "2026-01-05T09:00:00.000Z");
    // Over at 10:00 there: 11:00 is too soon.
    assert.equal(at("2026-07-05T07:00:00Z", "Europe/Athens"), "2026-07-06T08:00:00.000Z");
    // The clocks change in that night.
    assert.equal(at("2026-10-24T22:00:00Z", "Europe/Athens"), "2026-10-25T09:00:00.000Z");
    assert.equal(at("2026-07-05T06:00:00Z", "America/New_York"), "2026-07-05T15:00:00.000Z");
  });
  test("thank-yous wait for the morning and arrive as one entry, without the hour they were written", async () => {
    const letter = (u, x) => ({ eventId: "e", userId: u, note: `Thanks from ${u}`, deliverAt: inHours(-1), ...x });
    await put({ "farewells/e_alice": letter("alice"), "farewells/e_bob": letter("bob"), "farewells/gone_bob": letter("bob", { eventId: "gone" }) });
    await put({ "events/e": { status: "ended", endsAt: inHours(-1) } });
    assert.equal(await night.deliverFarewells(db, push), 0);
    const { deliverAt } = await get("farewells/e_alice");
    assert.ok(deliverAt.toMillis() > Date.now());
    assert.equal(await get("farewells/gone_bob"), undefined);

    assert.equal(await night.deliverFarewells(db, push, deliverAt.toMillis()), 2);
    assert.equal(await night.deliverFarewells(db, push, deliverAt.toMillis()), 0);
    const note = await get("events/e/notes/alice");
    assert.equal(note.note, "Thanks from alice");
    assert.deepEqual(note.at, deliverAt);
    assert.equal(await get("farewells/e_alice"), undefined);
    assert.deepEqual(await inbox("host"), ["farewellNotes"]);
  });
  test("a note from someone sent home for good isn't delivered either", async () => {
    await put({
      "farewells/e_bob": { eventId: "e", userId: "bob", note: "x", deliverAt: inHours(-1) },
      "events/e": { status: "ended", endsAt: inHours(-60) },
      "eventRequests/e_bob": { eventId: "e", userId: "bob", hostId: "host", status: "blocked" },
    });
    assert.equal(await night.deliverFarewells(db, push), 0);
    assert.equal(await get("events/e/notes/bob"), undefined);
  });
  test("a note from someone the host blocked isn't delivered", async () => {
    await put({
      "farewells/e_bob": { eventId: "e", userId: "bob", note: "x", deliverAt: inHours(-1) },
      "events/e": { status: "ended", endsAt: inHours(-60) },
      "users/host/private/hidden": { ids: ["bob"] },
    });
    assert.equal(await night.deliverFarewells(db, push), 0);
    assert.equal(await get("events/e/notes/bob"), undefined);
    assert.equal(await get("farewells/e_bob"), undefined);
    assert.deepEqual(await inbox("host"), []);
  });
  test("how many came is written once it is over", async () => {
    await put({
      "eventMembers/e_alice": row("e", "alice", { checkedInAt: inHours(-3) }),
      "eventMembers/e_dan": row("e", "dan"),
      "events/old": party({ status: "ended", counts: { checkedIn: 4 } }),
    });
    await logic.eventChanged(db, push, "e", party({ status: "live" }), party({ status: "ended" }));
    assert.equal((await get("events/e")).counts.checkedIn, 1);
    assert.equal((await get("users/host")).stats.welcomed, 5);
  });
});

describe("clean-up", () => {
  test("each thing goes at its own time, and the party itself stays", async () => {
    const endsAt = inHours(-0.01);
    const ended = { ...party({ status: "ended", endsAt, jobs: { door: 0 }, jobsTaken: ["door"] }) };
    await db.doc("events/e").set(ended);
    await put({
      "events/e/rings/bob": { count: 1 },
      "events/e/doorAlerts/bob": { by: "host" },
      "events/e/private/door": { people: [] },
      "events/e/live/ending": { songsLeft: 0 },
      "events/e/live/ending/votes/bob": { optionId: "s0" },
      "events/e/private/neighbour": { token: "tok" },
      "neighbourNotes/tok": { closed: false },
      "neighbourNotes/tok/signals/1": { kind: "bit" },
      "eventMembers/e_bob": row("e", "bob", { job: { kind: "door" } }),
      "eventRequests/e_bob": { status: "approved", job: "door", jobGiven: true, guests: [{ id: "g0", name: "Eleni" }], knock: [100] },
      "events/e/keys/bob": { answer: "coming" },
      "events/e/notes/bob": { note: "x" },
      "invites/ABC234": { eventId: "e" },
      "events/e/private/location": { address: "A 1" },
    });
    await logic.eventChanged(db, push, "e", { ...ended, status: "live" }, ended);
    const after = (kind) => cleanUp(db, endsAt.toMillis() + KEPT[kind] + 1000);
    const left = (...paths) => Promise.all(paths.map(async (p) => Boolean(await get(p))));

    assert.equal(await cleanUp(db), 0);
    await after("door");
    assert.deepEqual(await left("events/e/rings/bob", "events/e/doorAlerts/bob", "events/e/private/door", "events/e/live/ending"), [false, false, false, true]);
    await after("votes");
    assert.deepEqual(await left("events/e/live/ending", "events/e/live/ending/votes/bob", "neighbourNotes/tok"), [false, false, true]);
    await after("neighbour");
    assert.deepEqual(await left("neighbourNotes/tok", "neighbourNotes/tok/signals/1", "events/e/private/neighbour"), [false, false, false]);
    await after("jobs");
    assert.equal((await get("eventMembers/e_bob")).job, undefined);
    assert.deepEqual((await get("events/e")).jobs, {});
    assert.equal((await get("eventRequests/e_bob")).guests.length, 1);
    await after("names");
    assert.deepEqual((await get("eventRequests/e_bob")).guests, []);
    assert.deepEqual(await left("events/e/keys/bob", "events/e/notes/bob", "invites/ABC234"), [false, false, false]);
    assert.deepEqual(await left("events/e", "eventMembers/e_bob", "events/e/private/location"), [true, true, true]);
    assert.equal(await cleanUp(db, Date.now() + 90 * 24 * 60 * minute), 0);
  });
});

describe("limits", () => {
  const many = (name, make) => Promise.all(Array.from({ length: 21 }, (_, i) => db.doc(`${name}/${i}`).set({ ...make(i), createdAt: Timestamp.now() })));

  test("the 21st request in an hour closes by itself, and no host hears of it", async () => {
    await many("eventRequests", (i) => ask("bob", { eventId: `x${i}` }));
    await requestDelivery("e_bob", () => Promise.resolve(), "a");
    await logic.requestChanged(db, push, "e_bob", undefined, await get("eventRequests/e_bob"), "b");
    const closed = await get("eventRequests/e_bob");
    assert.deepEqual([closed.status, closed.silent], ["cancelled", true]);
    await logic.requestChanged(db, push, "e_bob", ask("bob"), closed, "c");
    for (const u of ["host", "bob"]) assert.deepEqual(await inbox(u), []);
  });
  test("friend requests and reports have one too", async () => {
    await many("friends", () => ({ requestedBy: "bob" }));
    assert.equal(await safety.tooManyFriendRequests(db, "bob"), true);
    assert.equal(await safety.tooManyFriendRequests(db, "alice"), false);
    await many("reports", () => ({ reporterId: "bob" }));
    await put({ "reports/mine": { reporterId: "alice", createdAt: Timestamp.now() } });
    await safety.reportCreated(db, "20", { reporterId: "bob" });
    await safety.reportCreated(db, "mine", { reporterId: "alice" });
    assert.equal(await get("reports/20"), undefined);
    assert.ok(await get("reports/mine"));
  });
});

describe("blocking", () => {
  const block = (byId, userId) => ({ byId, userId });
  test("ends what the two had, both ways, and tells nobody", async () => {
    await put({
      "events/bobs": party({ hostId: "bob" }),
      "eventRequests/bobs_host": ask("host", { eventId: "bobs", hostId: "bob" }),
      "friends/bob_host": { userIds: ["bob", "host"] },
      "notifications/n": { userId: "host", type: "friendRequest", data: { userId: "bob" } },
      "notifications/other": { userId: "host", type: "friendRequest", data: { userId: "alice" } },
      "blocks/host_bob": block("host", "bob"),
    });
    const before = await get("eventRequests/e_bob");
    for (let i = 0; i < 2; i++) await safety.blockChanged(db, undefined, block("host", "bob"));
    assert.equal((await get("eventRequests/e_bob")).status, "rejected");
    assert.equal((await get("eventRequests/bobs_host")).status, "cancelled");
    assert.equal(await get("friends/bob_host"), undefined);
    assert.equal(await get("notifications/n"), undefined);
    assert.ok(await get("notifications/other"));
    for (const [u, ids] of [["host", ["bob"]], ["bob", ["host"]]])
      assert.deepEqual(await get(`users/${u}/private/hidden`), { ids });
    await logic.requestChanged(db, push, "e_bob", before, await get("eventRequests/e_bob"), "d");
    assert.deepEqual(await inbox("bob"), []);
    // The door stays shut, also by a change of mind.
    await assert.rejects(approve(), refused("already-answered"));
  });
  test("a guest the host blocks comes off the list, loses the street, and isn't told", async () => {
    await approve();
    const full = await count();
    const before = await get("eventRequests/e_bob");
    await put({ "events/e/keys/bob": { answer: "coming" }, "blocks/host_bob": block("host", "bob") });
    await db.recursiveDelete(db.collection("notifications"));
    for (let i = 0; i < 2; i++) await safety.blockChanged(db, undefined, block("host", "bob"));
    const after = await get("eventRequests/e_bob");
    assert.equal(after.status, "blocked");
    assert.equal(await count(), full - 1 - (before.plusOnes ?? 0));
    assert.equal(await get("eventMembers/e_bob"), undefined);
    assert.equal(await get("events/e/keys/bob"), undefined);
    await logic.requestChanged(db, push, "e_bob", before, after, "d");
    assert.deepEqual(await inbox("bob"), []);
  });
  test("a guest who blocks the host keeps their spot, and a party that is over stays as it was", async () => {
    await approve();
    await safety.blockChanged(db, undefined, block("bob", "host"));
    assert.equal((await get("eventRequests/e_bob")).status, "approved");
    await put({ "events/e": { status: "ended", endsAt: inHours(-1) } });
    await safety.blockChanged(db, undefined, block("host", "bob"));
    assert.equal((await get("eventRequests/e_bob")).status, "approved");
  });
  test("unblocking shows them again, unless the other one blocked too", async () => {
    await put({ "blocks/bob_host": block("bob", "host") });
    await safety.blockChanged(db, block("host", "bob"), undefined);
    assert.deepEqual((await get("users/host/private/hidden")).ids, ["bob"]);
    await db.doc("blocks/bob_host").delete();
    await safety.blockChanged(db, block("bob", "host"), undefined);
    assert.deepEqual((await get("users/host/private/hidden")).ids, []);
    assert.equal(await core.blockedBetween(db, "host", "bob"), false);
  });
});

describe("leaving Tipsy for good", () => {
  let gone;
  const outside = {
    deleteFolder: async (p) => void gone.push(p),
    deleteFiles: async (p) => void gone.push(...p),
    deleteLogin: async (u) => void gone.push(`login ${u}`),
  };
  const message = (uid, x = {}) => ({ senderId: uid, text: "hi", mediaUrl: null, ...x });
  beforeEach(async () => {
    gone = [];
    await approve();
    await put({
      "handles/bob": { userId: "bob" },
      "users/bob/private/account": { birthDate: inHours(-200000) },
      "events/bobs": party({ hostId: "bob", host: person("bob"), coHostIds: [] }),
      "events/bobs/private/location": { address: "Bob's street 1" },
      "events/past": party({ hostId: "bob", host: person("bob"), status: "ended", endsAt: inHours(-90) }),
      "events/past/private/location": { address: "Bob's street 1" },
      "events/shared": party({ coHostIds: ["bob", "carol"] }),
      "eventMembers/past_alice": row("past", "alice"),
      "media/his": { ownerId: "bob", eventId: "e", likedBy: [] },
      "media/hers": { ownerId: "alice", eventId: "e", likedBy: ["bob", "host"], likeCount: 2 },
      "media/hers/comments/c": { userId: "bob", text: "nice" },
      "media/hers/comments/d": { userId: "alice", text: "thanks" },
      "stories/s": { ownerId: "bob" },
      "chats/dm_alice_bob": { type: "dm", participantIds: ["alice", "bob"] },
      "chats/dm_alice_bob/messages/1": message("alice"),
      "chats/event_e/messages/m1": message("host"),
      "chats/event_e/messages/m2": message("bob", { mediaUrl: "https://x" }),
      "chats/event_e": { lastMessage: { id: "m2", text: "Photo" } },
      "friends/alice_bob": { userIds: ["alice", "bob"], requestedBy: "alice" },
      "notifications/1": { userId: "bob" },
      "notifications/2": { userId: "alice", data: { byId: "bob" } },
      "notifications/3": { userId: "alice", data: {} },
      "blocks/bob_dan": { byId: "bob", userId: "dan" },
      "farewells/e_bob": { userId: "bob", eventId: "e" },
      "events/e/keys/bob": { answer: "coming" },
      "limits/bob": {},
      "reports/r": { reporterId: "alice", targetId: "bob" },
    });
  });

  test("removes the person everywhere, and leaves others what is theirs", async () => {
    await safety.deleteAccount(db, outside, "bob");
    const left = async (...paths) => (await Promise.all(paths.map(async (p) => ((await get(p)) ? p : null)))).filter(Boolean);
    assert.deepEqual(
      await left(
        "users/bob", "users/bob/private/account", "handles/bob", "eventMembers/e_bob", "eventRequests/e_bob",
        "events/e/keys/bob", "media/his", "media/hers/comments/c", "stories/s", "chats/dm_alice_bob",
        "chats/dm_alice_bob/messages/1", "chats/event_e/messages/m2", "friends/alice_bob", "notifications/1",
        "notifications/2", "blocks/bob_dan", "farewells/e_bob", "limits/bob", "events/bobs/private/location",
        "events/past/private/location",
      ),
      [],
    );
    const stays = ["users/alice", "events/past", "eventMembers/past_alice", "media/hers", "media/hers/comments/d",
      "chats/event_e/messages/m1", "notifications/3", "reports/r"];
    assert.deepEqual(await left(...stays), stays);
    assert.equal(await count(), 1);
    assert.deepEqual((await get("media/hers")).likedBy, ["host"]);
    assert.deepEqual((await get("events/shared")).coHostIds, ["carol"]);
    assert.equal((await get("events/bobs")).status, "cancelled");
    assert.equal((await get("events/past")).status, "ended");
    assert.equal((await get("events/past")).host.displayName, "Someone who left");
    const chat = await get("chats/event_e");
    assert.deepEqual([chat.participantIds, chat.lastMessage], [["host"], null]);
    assert.ok(gone.includes("chatMedia/event_e/m2.jpg"));
    assert.ok(["users/bob/", "eventCovers/bob/", "stories/bob/", "chatMedia/dm_alice_bob/"].every((f) => gone.includes(f)));
    assert.equal(gone.at(-1), "login bob");
  });
  test("stopped halfway, it is finished by pressing the button again", async () => {
    const broken = { ...outside, deleteFolder: () => Promise.reject(new Error("no network")) };
    await assert.rejects(safety.deleteAccount(db, broken, "bob"));
    assert.ok(await get("users/bob"));
    assert.deepEqual(gone, []);
    await safety.deleteAccount(db, outside, "bob");
    await safety.deleteAccount(db, outside, "bob");
    assert.equal(await get("users/bob"), undefined);
    assert.equal(await count(), 1);
  });
});

describe("finding people by name", () => {
  test("accents, capitals and the final sigma don't matter", () => {
    const keys = searchKeys("Άλέξης Papadákis", "alexis");
    for (const k of ["αλ", "αλεξησ", "papadakis", "pap", "alexis"]) assert.ok(keys.includes(k), k);
    assert.deepEqual(searchKeys("", ""), []);
    assert.deepEqual(searchKeys("X", "x"), ["x"]);
    assert.ok(searchKeys("a very long name with a great many words in it ".repeat(9), "h").length <= 80);
    assert.ok(searchKeys("🔥 Eleni", "el").includes("eleni"));
  });
  test("a new name can be searched for, an unchanged one writes nothing", async () => {
    const before = await get("users/host");
    await db.doc("users/host").update({ displayName: "Maria" });
    await logic.userChanged(db, "host", before, await get("users/host"));
    assert.ok((await get("users/host")).searchKeys.includes("maria"));
  });
});
