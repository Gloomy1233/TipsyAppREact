/** What `npm run emulators` writes has to be what the live backend reads. */
import { Timestamp, type DocumentSnapshot } from "firebase/firestore";
import { buildDemoCity } from "@/services/api/seed";
import * as models from "@/services/firebase/converters";
import { matchesPerson, plain } from "@/utils/search";
import { wanted } from "@/utils/news";
import * as serverSearch from "../../firebase/functions/src/search";
import * as serverNews from "../../firebase/functions/src/news";
import { demoDocuments } from "../../scripts/demo-documents";

const { readDoc } = models;
/** Every kind of path, with the model that reads it. Null: only functions and rules do. */
const PLACES: [RegExp, models.Model<unknown> | null][] = [
  [/^users\/[^/]+$/, models.userModel],
  [/^handles\/[^/]+$/, null],
  [/^users\/[^/]+\/private\/account$/, models.accountModel],
  [/^users\/[^/]+\/private\/hidden$/, models.hiddenModel],
  [/^users\/[^/]+\/private\/push$/, models.pushModel],
  [/^blocks\/[^/]+$/, models.blockModel],
  [/^friends\/[^/]+$/, models.friendshipModel],
  [/^notifications\/[^/]+$/, models.notificationModel],
  [/^events\/[^/]+$/, models.eventModel],
  [/^events\/[^/]+\/private\/location$/, models.privateLocationModel],
  [/^events\/[^/]+\/private\/details$/, models.privateDetailsModel],
  [/^events\/[^/]+\/private\/entry$/, models.entryModel],
  [/^events\/[^/]+\/private\/door$/, models.doorModel],
  [/^events\/[^/]+\/private\/neighbour$/, models.neighbourTokenModel],
  [/^events\/[^/]+\/private\/newcomers$/, null],
  [/^events\/[^/]+\/keys\/[^/]+$/, models.keyModel],
  [/^events\/[^/]+\/rings\/[^/]+$/, models.ringModel],
  [/^events\/[^/]+\/doorAlerts\/[^/]+$/, models.doorAlertModel],
  [/^events\/[^/]+\/live\/now$/, models.liveNowModel],
  [/^events\/[^/]+\/live\/ending$/, models.endingModel],
  [/^events\/[^/]+\/live\/ending\/votes\/[^/]+$/, models.songVoteModel],
  [/^events\/[^/]+\/live\/game$/, models.gameModel],
  [/^events\/[^/]+\/live\/game\/answers\/[^/]+$/, models.gameAnswerModel],
  [/^events\/[^/]+\/private\/meet$/, null],
  [/^events\/[^/]+\/live\/street$/, models.streetModel],
  [/^events\/[^/]+\/players\/[^/]+$/, models.myMeetingModel],
  [/^events\/[^/]+\/meets\/[^/]+$/, models.meetModel],
  [/^events\/[^/]+\/records\/[^/]+$/, models.recordModel],
  [/^reviews\/[^/]+$/, models.reviewModel],
  [/^events\/[^/]+\/notes\/[^/]+$/, models.farewellNoteModel],
  [/^events\/[^/]+\/announcements\/[^/]+$/, models.announcementModel],
  [/^events\/[^/]+\/polls\/[^/]+$/, models.pollModel],
  [/^eventRequests\/[^/]+$/, models.requestModel],
  [/^eventMembers\/[^/]+$/, models.memberModel],
  [/^invites\/[A-Z0-9]{6}$/, models.inviteModel],
  [/^farewells\/[^/]+$/, models.farewellModel],
  [/^neighbourNotes\/[A-Za-z0-9]{20}$/, models.neighbourNoteModel],
  [/^neighbourNotes\/[^/]+\/private\/owner$/, null],
  [/^neighbourNotes\/[^/]+\/signals\/\d+$/, models.neighbourSignalModel],
  [/^chats\/(event_[^/]+|dm_[^/]+)$/, models.chatModel],
  [/^chats\/[^/]+\/messages\/[^/]+$/, models.messageModel],
  [/^media\/[^/]+$/, models.mediaModel],
  [/^media\/[^/]+\/comments\/[^/]+$/, models.commentModel],
  [/^stories\/[^/]+$/, models.storyModel],
];

const city = buildDemoCity();
const docs = demoDocuments(city, (ms) => Timestamp.fromMillis(ms));
const read = (path: string, model: models.Model<unknown>) =>
  readDoc(model, {
    id: path.split("/").pop(),
    ref: { path },
    exists: () => true,
    data: () => docs.get(path),
  } as unknown as DocumentSnapshot);

test("every document of the demo city is one the app can read, and every kind is there", () => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  const seen = new Set<RegExp>();
  for (const path of docs.keys()) {
    const place = PLACES.find(([pattern]) => pattern.test(path));
    if (!place) throw new Error(`Nobody reads ${path}`);
    seen.add(place[0]);
    if (place[1] && !read(path, place[1])) throw new Error(`Can't read ${path}`);
  }
  expect(warn).not.toHaveBeenCalled();
  expect(PLACES.filter(([pattern]) => !seen.has(pattern))).toEqual([]);
  warn.mockRestore();
});

test("nothing is lost on the way", () => {
  const { id, eventId: _party, ...ring } = city.rings.find((r) => r.eventId === "e_host_live" && r.plusOnes === 2)!;
  expect(read(`events/e_host_live/rings/${ring.userId}`, models.ringModel)).toEqual(ring);
  expect(id).toBe(`e_host_live_${ring.userId}`);
  const request = city.requests.find((r) => r.id === "e_host_keys_u_ilias")!;
  expect(read(`eventRequests/${request.id}`, models.requestModel)).toEqual(request);
  const member = city.members.find((m) => m.job)!;
  expect(read(`eventMembers/${member.id}`, models.memberModel)).toEqual(member);
});

test("every moment is a timestamp: the rules refuse a number", () => {
  const numbers = new Set<string>();
  const look = (value: unknown, key = "") => {
    if (typeof value === "number" && /(^at|At)$/.test(key)) numbers.add(key);
    else if (value && typeof value === "object" && !(value instanceof Timestamp))
      Object.entries(value).forEach(([k, v]) => look(v, k));
  };
  // "Meet people" is written by its function only, which keeps plain numbers.
  docs.forEach((data, path) => !/\/(private\/meet|meets\/.+|players\/.+)$/.test(path) && look(data));
  expect([...numbers]).toEqual([]);
});

test("no address and no private plan ends up where everyone can read it", () => {
  for (const event of city.events) {
    const shown = JSON.stringify(docs.get(`events/${event.id}`));
    expect(shown).not.toContain(event.location.address!);
    expect(shown).not.toContain('"exact"');
    if (event.visibility === "private" && event.description) expect(shown).not.toContain(event.description);
  }
});

test("the phone and the server agree about names and news", () => {
  for (const name of ["Chloé Durand", "Ελένη Παππάς", "J", "Konstantinos-Alexandros"]) {
    expect(plain(name)).toBe(serverSearch.plain(name));
  }
  const eleni = { displayName: "Ελένη Παππά", handle: "eleni_p" };
  expect(serverSearch.searchKeys(eleni.displayName, eleni.handle)).toContain("ελε");
  expect(matchesPerson(eleni, "ελενη π")).toBe(true);
  expect(matchesPerson(eleni, "@eleni")).toBe(true);
  expect(matchesPerson(eleni, "παππ")).toBe(true);
  expect(matchesPerson(eleni, "αππ")).toBe(false);
  expect(matchesPerson(eleni, "")).toBe(false);
  for (const { type } of city.notifications) {
    for (const kind of ["hosting", "going", "friends", "memories", "nearby"] as const) {
      expect([type, kind, wanted({ type }, [kind])]).toEqual([type, kind, serverNews.wanted(type, [kind])]);
    }
  }
});
