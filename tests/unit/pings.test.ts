/** Reminders on the phone, and where a ping leads. */
import { getApi, resetDemoDb } from "@/services/api";
import { readAccess, scheduleLocal, syncReminders } from "@/services/notifications";
import { storage, StorageKeys } from "@/services/storage";
import type { TipsyEvent } from "@/types/models";
import { plannedReminders, REMIND_BEFORE_MS, routeOf, START } from "@/utils/pings";
import { settle } from "../app";
import { phone } from "../phone";

const HOUR = 3_600_000;
const attending = () => settle(getApi().listEventsAttending("u_me"));
const sync = async (events: TipsyEvent[]) => settle(syncReminders(START, plannedReminders(events)));

beforeEach(async () => {
  jest.useFakeTimers();
  phone.reset();
  storage.delete(StorageKeys.pingsRefused);
  resetDemoDb();
  await settle(getApi().signIn("alexp@tipsy.demo", "any"));
});

test("a party I'm in reminds me two hours before, and says no address", async () => {
  await sync(await attending());
  const event = (await attending()).find((e) => e.id === "e_techno_wh")!;
  const alarm = phone.alarms.get("start:e_techno_wh")!;
  expect(alarm.at).toBe(event.startsAt - REMIND_BEFORE_MS);
  expect(alarm.body).toMatch(/^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day, .+\.$/);
  expect(JSON.stringify(alarm)).not.toContain(event.location.address);
  // In 95 minutes, called off, over.
  ["e_soon_in", "e_cancelled_in", "e_past_in"].forEach((id) => expect(phone.alarms.has(START + id)).toBe(false));
});

test("a party that is called off loses its reminder, a new date replaces it", async () => {
  await sync(await attending());
  const { startsAt } = (await attending()).find((e) => e.id === "e_techno_wh")!;
  await settle(getApi().updateEvent("e_techno_wh", { startsAt: startsAt + HOUR }));
  await sync(await attending());
  expect(phone.alarms.get("start:e_techno_wh")!.at).toBe(startsAt + HOUR - REMIND_BEFORE_MS);
  await settle(getApi().cancelEvent("e_techno_wh"));
  await sync(await attending());
  expect(phone.alarms.has("start:e_techno_wh")).toBe(false);
});

test("a reminder that is only still on the list is set again, once after each start", async () => {
  // What a force stop leaves behind on Android: listed, but its alarm is gone.
  const [mine] = plannedReminders(await attending());
  const listed = { at: mine!.at, title: mine!.title, body: mine!.body, data: { ...mine!.data, at: mine!.at } };
  const key = "start:from_before";
  phone.alarms.set(key, listed);
  await settle(syncReminders(START, [{ ...mine!, key }]));
  const again = phone.alarms.get(key);
  expect(again).not.toBe(listed);
  await settle(syncReminders(START, [{ ...mine!, key }]));
  expect(phone.alarms.get(key)).toBe(again);
});

test("reminders leave other pings alone, and a moment that passed takes one back", async () => {
  await settle(scheduleLocal("chat:x", Date.now() + HOUR, { title: "t", body: "b" }, {}));
  await sync([]);
  expect([...phone.alarms.keys()]).toEqual(["chat:x"]);
  await settle(scheduleLocal("chat:x", Date.now() - 1, { title: "t", body: "b" }, {}));
  expect(phone.alarms.size).toBe(0);
});

test("a phone that was never asked can be asked, one that said no can't", async () => {
  expect(await readAccess()).toBe("ask"); // Android already says "denied" here.
  storage.set(StorageKeys.pingsRefused, "1");
  expect(await readAccess()).toBe("blocked");
  // Allowed later, in the phone's own settings.
  phone.allow();
  expect(await readAccess()).toBe("granted");
});

test.each([
  [{ eventId: "e1", type: "requestApproved" }, "/event/e1"],
  [{ eventId: "e1", type: "newRequest" }, "/event/e1/requests"],
  [{ eventId: "e1", requestId: "e1_u1" }, "/event/e1/requests"],
  [{ eventId: "e1", screen: "live" }, "/event/e1/live"],
  [{ chatId: "dm_a_b" }, "/chat/dm_a_b"],
  [{ mediaId: "m1", eventId: "e1" }, "/media/m1?eventId=e1"],
  [{ userId: "u1" }, "/user/u1"],
  [{ eventId: "../settings" }, null],
  [{ eventId: 7 }, null],
  [{}, null],
])("%j leads to %s", (data, route) => expect(routeOf(data)).toBe(route));
