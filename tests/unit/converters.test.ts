import { Timestamp, type DocumentSnapshot, type QuerySnapshot } from "firebase/firestore";
import {
  chatModel,
  eventModel,
  messageModel,
  readDoc,
  readDocs,
  requestModel,
  storyModel,
  userModel,
} from "@/services/firebase/converters";

const at = Timestamp.fromMillis(1_800_000_000_000);
const snap = (id: string, data: object | null) =>
  ({
    id,
    ref: { path: `things/${id}` },
    exists: () => data !== null,
    data: () => data,
  }) as unknown as DocumentSnapshot;
const list = (...docs: DocumentSnapshot[]) => ({ docs }) as unknown as QuerySnapshot;

const party = {
  hostId: "maria",
  host: { displayName: "Maria", handle: "maria.k", avatarUrl: null, isVerified: true, rating: 4.8 },
  title: "Rooftop",
  description: "Sunset",
  category: "rooftop",
  coverUrl: null,
  gallery: [],
  startsAt: at,
  endsAt: at,
  timezone: "Europe/Athens",
  capacity: 40,
  counts: { approved: 3, pending: 1, interested: 0, media: 0 },
  minAge: 18,
  maxAge: null,
  rules: [],
  amenities: ["view", "dj"],
  music: ["house"],
  playlistUrl: null,
  dressCode: null,
  entry: { type: "free", price: null, currency: "EUR" },
  visibility: "public",
  status: "upcoming",
  location: {
    approx: { latitude: 37.98, longitude: 23.72, radiusM: 600, areaLabel: "Center" },
    city: "Athens",
    hiddenUntilApproved: true,
  },
  coHostIds: [],
  tags: [],
  isFeatured: false,
  createdAt: at,
  updatedAt: at,
};

let warn: jest.SpyInstance;
beforeEach(() => (warn = jest.spyOn(console, "warn").mockImplementation(() => {})));
afterEach(() => warn.mockRestore());

test("a good party arrives whole, with times as epoch ms", () => {
  expect(readDoc(eventModel, snap("e1", party))).toEqual({
    ...party,
    id: "e1",
    keyHour: null,
    jobs: {},
    jobsTaken: [],
    // Added here: what outsiders see of the guests, and whether the details are closed to me.
    guestPreview: [],
    detailsHidden: false,
    // Written before these existed.
    coverVideoUrl: null,
    previous: null,
    albumOpenTo: [],
    off: [],
    startsAt: at.toMillis(),
    endsAt: at.toMillis(),
    createdAt: at.toMillis(),
    updatedAt: at.toMillis(),
  });
  expect(warn).not.toHaveBeenCalled();
});

test("a party hosted again knows the last one, and a broken memory is left out", () => {
  const previous = { id: "e0", title: "Round one", startsAt: at, albumShared: true };
  expect(readDoc(eventModel, snap("e1", { ...party, previous }))?.previous).toEqual({
    ...previous,
    startsAt: at.toMillis(),
  });
  expect(readDoc(eventModel, snap("e1", { ...party, previous: { title: "Round one" } }))?.previous).toBeNull();
});

test("one malformed party is reported and skipped, the others stay", () => {
  const { entry: _entry, ...noEntry } = party;
  const events = readDocs(eventModel, list(snap("bad", noEntry), snap("good", party)));
  expect(events.map((e) => e.id)).toEqual(["good"]);
  expect(warn).toHaveBeenCalledWith(
    expect.stringContaining("skipped malformed document things/bad"),
    expect.stringContaining("entry"),
  );
});

test("coordinates that are code instead of numbers never reach the map", () => {
  const approx = { ...party.location.approx, latitude: "(alert(1),37.9)" };
  const evil = { ...party, location: { ...party.location, approx } };
  expect(readDoc(eventModel, snap("evil", evil))).toBeNull();
});

test("options this version doesn't know are left out", () => {
  const event = readDoc(eventModel, snap("e1", { ...party, music: ["polka", "house"] }));
  expect(event?.music).toEqual(["house"]);
});

test("a story nobody has seen, without the list, can still be shown", () => {
  const story = readDoc(
    storyModel,
    snap("s1", {
      ownerId: "zoe",
      owner: { displayName: "Zoe", handle: "zoe", avatarUrl: null },
      kind: "photo",
      url: "https://x/y.jpg",
      expiresAt: at,
      createdAt: at,
    }),
  );
  expect(story?.viewedBy).toEqual([]);
});

test("a chat without counters opens, and nested times are converted", () => {
  const chat = readDoc(
    chatModel,
    snap("dm_a_b", {
      type: "dm",
      participantIds: ["a", "b"],
      participants: { a: { displayName: "A", avatarUrl: null } },
      lastMessage: { text: "hi", senderId: "a", type: "text", at },
      typing: { b: at },
      updatedAt: at,
    }),
  );
  expect(chat?.unread).toEqual({});
  expect(chat?.lastMessage?.at).toBe(at.toMillis());
  expect(chat?.typing).toEqual({ b: at.toMillis() });
});

test("requests without a person and messages without text are skipped", () => {
  const request = { eventId: "e", userId: "u", hostId: "h", status: "pending", createdAt: at };
  expect(readDoc(requestModel, snap("r", request))).toBeNull();
  expect(
    readDoc(messageModel, snap("m", { senderId: "a", type: "text", text: [1], createdAt: at })),
  ).toBeNull();
});

test("a damaged profile still lets its owner in", () => {
  const user = readDoc(userModel, snap("u1", { handle: "kim", displayName: "Kim", stats: null }));
  expect(user).toMatchObject({
    id: "u1",
    displayName: "Kim",
    age: null,
    stats: { hosted: 0 },
    settings: { discoverable: true },
  });
});

test("a missing document is null and not an error", () => {
  expect(readDoc(userModel, snap("nobody", null))).toBeNull();
  expect(warn).not.toHaveBeenCalled();
});

test("what an older Tipsy stored about knocks is read past", () => {
  const user = { displayName: "Alex", handle: "alexp", avatarUrl: null };
  const request = { eventId: "e", userId: "u", hostId: "h", user, status: "pending", createdAt: at, knock: [350, 175] };
  const read = readDoc(requestModel, snap("r", request));
  expect(read?.status).toBe("pending");
  expect(read).not.toHaveProperty("knock");
  expect(readDoc(eventModel, snap("e", { ...party, off: ["wall", "knock"] }))?.off).toEqual(["wall"]);
});
