/** The key, the door, codes, jobs and the end of the night, on the demo backend. Both sides. */
import { getApi, resetDemoDb } from "@/services/api";
import type { TipsyEvent } from "@/types/models";
import { cleanKnock } from "@/utils/knock";
import { inKeyHour, morningAfter, tallyOf } from "@/utils/night";
import { settle } from "../app";

const api = () => getApi();
const as = (handle: string) => settle(api().signIn(`${handle}@tipsy.demo`, "any"));
/** What a listener says now. */
const now = <T>(subscribe: (cb: (value: T) => void, onError: (e: Error) => void) => () => void): T => {
  let answer: { value: T } | undefined;
  let refused: Error | undefined;
  subscribe((value) => (answer = { value }), (e) => (refused = e))();
  if (refused) throw refused;
  return answer!.value;
};
const party = (id: string) => now<TipsyEvent | null>((cb, no) => api().subscribeEvent(id, cb, no))!;
const requestsTo = (id: string) => now<import("@/types/models").EventRequest[]>((cb, no) => api().subscribeEventRequests(id, cb, no));

beforeEach(() => {
  jest.useFakeTimers();
  resetDemoDb();
});

test("the address opens with a yes, not with the guest list", async () => {
  await as("alexp");
  const seen: (string | null | undefined)[] = [];
  const stop = api().subscribeEvent("e_key_open", (e) => seen.push(e?.location.address));
  expect(seen.at(-1)).toBeNull();
  expect(await settle(api().getEntryInfo("e_key_open"))).toBeNull();
  // Not more friends than were let in.
  await expect(settle(api().confirmComing("e_key_open", "u_me", 3))).rejects.toMatchObject({ code: "forbidden" });
  await settle(api().confirmComing("e_key_open", "u_me", 1));
  expect(seen.at(-1)).toContain("Apostolou Pavlou");
  expect((await settle(api().getEntryInfo("e_key_open")))?.bell).toBe("D. Pappas");
  stop();
  await expect(settle(api().confirmComing("e_key_later", "u_me", 0))).rejects.toThrow(/isn't open/);
});

test("a guest I block comes off my list, and unblocking doesn't put them back", async () => {
  await as("alexp");
  const guest = () => requestsTo("e_host_keys").find((r) => r.userId === "u_nikos")!;
  const before = party("e_host_keys").counts.approved;
  expect(guest().status).toBe("approved");
  await settle(api().blockUser("u_me", "u_nikos"));
  expect(party("e_host_keys").counts.approved).toBe(before - 1 - guest().plusOnes);
  expect(party("e_host_keys").jobsTaken).not.toContain("door");
  await settle(api().unblockUser("u_me", "u_nikos"));
  expect(guest().status).toBe("blocked");
});

test("someone who can't come frees their places and can ask again", async () => {
  await as("alexp");
  const before = party("e_key_open").counts.approved;
  await settle(api().leaveParty("e_key_open", "u_me"));
  expect(party("e_key_open").counts.approved).toBe(before - 3);
  expect(party("e_key_open").jobsTaken).toEqual([]);
  await expect(settle(api().lookUpInvite("JQNA57"))).rejects.toThrow(/doesn't work anymore/);
  await settle(api().requestToJoin("e_key_open", "u_me", null, 1, { guests: ["Mara"], knock: [] }));
  await as("dimitris");
  const again = requestsTo("e_key_open").find((r) => r.userId === "u_me")!;
  expect(again).toMatchObject({ status: "pending", left: false, knock: [], guests: [{ name: "Mara", status: "with" }] });
});

test("a host asks a silent guest once, then takes the place back", async () => {
  await as("alexp");
  const keys = () => now<import("@/types/models").GuestKey[]>((cb, no) => api().subscribeKeys("e_host_keys", cb, no));
  await settle(api().askAgain("e_host_keys", "u_elena"));
  const asked = keys().find((k) => k.userId === "u_elena")!.askedAgainAt;
  expect(asked).not.toBeNull();
  await settle(api().askAgain("e_host_keys", "u_elena"));
  expect(keys().find((k) => k.userId === "u_elena")!.askedAgainAt).toBe(asked);
  const { approved } = party("e_host_keys").counts;
  await settle(api().respondToRequest("e_host_keys_u_hari", "released"));
  expect(party("e_host_keys").counts.approved).toBe(approved - 2);
  await as("hari");
  expect(() => now((cb, no) => api().subscribeKeys("e_host_keys", cb, no))).toThrow(/don't have access/);
  await settle(api().requestToJoin("e_host_keys", "u_hari", "Sorry, my phone was off!", 0));
});

test("one job, one person, also when two offered", async () => {
  await as("alexp");
  await settle(api().giveJob("e_host_keys_u_yannis_v", true));
  await expect(settle(api().giveJob("e_host_keys_u_vaggelis", true))).rejects.toThrow(/has that job/);
  await settle(api().respondToRequest("e_host_keys_u_despina", "approved", { withJob: true }));
  expect(party("e_host_keys").jobsTaken).toHaveLength(3);
  await as("yannis.v");
  await settle(api().offerJob("e_host_keys", "u_yannis_v", null));
  expect(party("e_host_keys").jobsTaken).not.toContain("music");
});

test("codes: a way in, a wait, and a clear no", async () => {
  await as("alexp");
  await expect(settle(api().getEvent("e_secret"))).rejects.toMatchObject({ code: "forbidden" });
  const look = (code: string) => settle(api().lookUpInvite(code));
  expect(await look(" dem-key ")).toMatchObject({ eventId: "e_secret", problem: null, area: "Kerameikos" });
  expect(await settle(api().takeKey("DEMKEY"))).toEqual({ eventId: "e_secret", status: "approved" });
  expect(party("e_secret").location.address).toContain("Iera Odos");
  expect((await look("INSIDE")).problem).toBe("already-in");
  expect((await look("PACKED")).problem).toBe("full");
  expect(await settle(api().takeKey("PACKED"))).toEqual({ eventId: "e_full", status: "pending" });
  await expect(look("USEDUP")).rejects.toThrow(/been used/);
  await expect(look("CLOSED")).rejects.toThrow(/doesn't work anymore/);
  await expect(look("PASTED")).rejects.toThrow(/over/);
  await expect(look("NOBODY")).rejects.toThrow(/don't know this code/);
  await as("iris19");
  expect((await look("SPLASH")).problem).toBe("too-young");
  await as("newbie");
  expect((await look("SPLASH")).problem).toBe("age-needed");
});

test("a friend's own code takes the place that was counted for them", async () => {
  await as("alexp");
  const { approved } = party("e_key_open").counts;
  const code = await settle(api().setPlusOne("e_key_open", "g0", "keySent"));
  await as("jun");
  expect(await settle(api().takeKey(code!))).toMatchObject({ status: "approved" });
  expect(party("e_key_open").counts.approved).toBe(approved);
  await as("alexp");
  await expect(settle(api().setPlusOne("e_key_open", "g0", "with"))).rejects.toThrow(/been used/);
  await settle(api().setPlusOne("e_key_open", "g1", "cant"));
  expect(party("e_key_open").counts.approved).toBe(approved - 1);
});

test("the door: one goes down, a stranger is only told to the hosts, and guests ring once a minute", async () => {
  await as("alexp");
  type Rings = import("@/types/models").Ring[];
  const rings = () => now<Rings>((cb, no) => api().subscribeRings("e_host_live", cb, no));
  await settle(api().takeRing("e_host_live", "u_manos", "u_me"));
  await expect(settle(api().takeRing("e_host_live", "u_lefteris", "u_me"))).rejects.toThrow(/on the way/);
  await settle(api().letIn("e_host_live", "u_manos"));
  expect(rings().find((r) => r.userId === "u_manos")!.status).toBe("in");
  await settle(api().notThem("e_host_live", "u_ryan_c", "u_me"));
  expect(now<unknown[]>((cb, no) => api().subscribeDoorAlerts("e_host_live", cb, no))).toHaveLength(2);
  // Alex looks after the door at somebody else's party, and rings at another.
  expect(now<Rings>((cb, no) => api().subscribeRings("e_key_yes", cb, no))).toHaveLength(1);
  await settle(api().ringDoor("e_key_yes", "u_me", { plusOnes: 0, knock: null }));
  await expect(settle(api().ringDoor("e_key_yes", "u_me", { plusOnes: 0, knock: null }))).rejects.toThrow(/minute/);
  await expect(settle(api().ringDoor("e_key_open", "u_me", { plusOnes: 0, knock: null }))).rejects.toThrow(/Too early/);
  await as("babis");
  expect(() => rings()).toThrow(/don't have access/);
});

test("three songs, one vote each, and the night closes", async () => {
  await as("alexp");
  await settle(api().voteLastSong("e_ending", "u_me", "s0"));
  await settle(api().voteLastSong("e_ending", "u_me", "s1"));
  await expect(settle(api().startEnding("e_host_live", ["One"], null))).rejects.toThrow(/only just started/);
  type Ending = import("@/types/models").Ending;
  type Votes = import("@/types/models").SongVote[];
  const ending = () => now<Ending | null>((cb, no) => api().subscribeEnding("e_host_ending", cb, no))!;
  const votes = now<Votes>((cb, no) => api().subscribeSongVotes("e_host_ending", cb, no));
  // Two of the eight voted before the ending was taken back.
  const tally = tallyOf(ending(), votes);
  expect(tally).toEqual({ s0: 1, s1: 4, s2: 1 });
  await settle(api().nextSong("e_host_ending", { tally, winnerId: "s1" }));
  expect(ending()).toMatchObject({ songsLeft: 2, winnerId: "s1" });
  await settle(api().nextSong("e_host_ending"));
  await as("emmy");
  await expect(settle(api().voteLastSong("e_host_ending", "u_emmy", "s0"))).rejects.toThrow(/closed/);
  await as("alexp");
  await settle(api().closeNight("e_host_ending"));
  expect(party("e_host_ending")).toMatchObject({ status: "ended", counts: { checkedIn: 9 } });
});

test("a thank-you arrives the next morning, and the host never learns when it was written", async () => {
  await as("alexp");
  const waiting = await settle(api().getFarewell("e_ending", "u_me"));
  await settle(api().leaveFarewell("e_ending", "u_me", "Second thoughts: best kitchen in Athens."));
  await as("thaleia");
  type Notes = import("@/types/models").FarewellNote[];
  const notes = () => now<Notes>((cb, no) => api().subscribeFarewellNotes("e_ending", cb, no));
  expect(notes()).toEqual([]);
  jest.setSystemTime(waiting!.deliverAt + 1);
  expect(notes()).toMatchObject([{ userId: "u_me", at: waiting!.deliverAt, note: expect.stringMatching(/Second/) }]);
});

test("neighbours: heard, answered, and not heard while muted", async () => {
  await as("alexp");
  const token = await settle(api().createLiftNote("e_host_live"));
  await settle(api().sendNeighbourSignal(token, "bit"));
  await expect(settle(api().sendNeighbourSignal(token, "bit"))).rejects.toThrow();
  await settle(api().sendNeighbourSignal(token, "far"));
  await settle(api().answerNeighbours(token, "down"));
  const note = now<{ answer: string | null } | null>((cb) => api().subscribeNeighbourNote(token, cb));
  expect(note?.answer).toBe("down");
  await expect(settle(api().sendNeighbourSignal("Lift2demoHostLive001", "bit"))).rejects.toThrow();
  await expect(settle(api().sendNeighbourSignal("Lift2demoHostEnds001", "far"))).rejects.toThrow();
});

test("times and knocks", () => {
  const at = (iso: string, zone: string) => new Date(morningAfter(Date.parse(iso), zone)).toISOString();
  // The same cases as in firebase/tests/features.test.mjs.
  expect(at("2026-07-05T01:00:00Z", "Europe/Athens")).toBe("2026-07-05T08:00:00.000Z");
  expect(at("2026-07-05T07:00:00Z", "Europe/Athens")).toBe("2026-07-06T08:00:00.000Z");
  expect(at("2026-10-24T22:00:00Z", "Europe/Athens")).toBe("2026-10-25T09:00:00.000Z");
  expect(at("2026-07-05T06:00:00Z", "America/New_York")).toBe("2026-07-05T15:00:00.000Z");

  const e = { startsAt: 10_000_000, endsAt: 20_000_000, keyHour: { opensBefore: 60, locksAfter: 0 } };
  expect([6_399_999, 6_400_000, 19_999_999, 20_000_000].map((t) => inKeyHour(e, t))).toEqual([false, true, true, false]);
  expect(inKeyHour({ ...e, keyHour: null }, 15_000_000)).toBe(false);

  expect(cleanKnock("knock")).toBeNull();
  expect(cleanKnock([])).toEqual([]);
  expect(cleanKnock([1, 9999, "x", NaN, 100.4])).toEqual([60, 2000, 100]);
  expect(cleanKnock([2000, 2000, 2000])).toEqual([2000, 2000]);
  expect(cleanKnock(Array(20).fill(100))).toHaveLength(7);
});
