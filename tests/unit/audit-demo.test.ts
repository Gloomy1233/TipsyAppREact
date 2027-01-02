/** The demo behaves like the server where the audit of round 16 found a difference or a hole. */
import { getApi, resetDemoDb } from "@/services/api";
import { storyTag } from "@/utils/eventState";
import type { TipsyEvent } from "@/types/models";
import { settle } from "../app";

beforeEach(() => {
  jest.useFakeTimers();
  resetDemoDb();
});
const as = (handle: string) => settle(getApi().signIn(`${handle}@tipsy.demo`, "any"));
const event = (id: string) => settle(getApi().getEvent(id)) as Promise<TipsyEvent>;

test("a story never names an invite-only party: everybody sees stories", async () => {
  await as("alexp");
  const party = await event("e_afterparty");
  expect(storyTag({ ...party, visibility: "inviteOnly" })).toBeNull();
  expect(storyTag({ ...party, visibility: "private" })).not.toBeNull();
  expect(storyTag(null)).toBeNull();
});

test("a host can't let in somebody under the age limit, or without a birthday", async () => {
  await as("alexp");
  const refusal = (id: string) => settle(getApi().respondToRequest(`e_host_busy_${id}`, "approved"));
  await expect(refusal("u_iris")).rejects.toThrow(/isn't reached yet/);
  await expect(refusal("u_kim")).rejects.toThrow(/no birthday/);
});

test("blocking somebody also clears what they liked or commented from my news", async () => {
  const me = await as("alexp");
  const news = () => {
    let list: { data: Record<string, string | undefined> }[] = [];
    getApi().subscribeNotifications(me, (l) => (list = l as typeof list))();
    return list;
  };
  const by = news().map((n) => n.data.byId).find(Boolean);
  expect(by).toBeTruthy();
  await settle(getApi().blockUser(me, by!));
  expect(news().some((n) => n.data.byId === by)).toBe(false);
});
