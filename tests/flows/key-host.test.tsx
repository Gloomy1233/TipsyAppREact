/** Key Hour, as a host. Feature 02. */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import type { EventRequest, GuestKey, TipsyEvent } from "@/types/models";
import { addressOpens, draftFrom, draftOf, newDraft, openAddress, toEventInput } from "@/utils/eventDraft";
import { countHeads, USUAL_KEY_HOUR } from "@/utils/night";
import { freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

const slow = { timeout: 5000 };
const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const partyOf = (id: string) => {
  let event: TipsyEvent | null = null;
  getApi().subscribeEvent(id, (e) => (event = e), () => {})();
  return event! as TipsyEvent;
};

test("counting heads: who comes, who is silent, who can't, and one more every six seconds", async () => {
  await openApp("/event/e_host_heads/requests?tab=approved", "alexp");
  expect(await screen.findByText("12 people can see your address right now", {}, slow)).toBeOnTheScreen();
  expect(screen.getByText(/^16 guests for sure, friends included\. 10 more/)).toBeOnTheScreen();
  expect(screen.getByText("Coming, 12 and 4 friends")).toBeOnTheScreen();
  await pass(6000);
  expect(await screen.findByText("13 people can see your address right now", {}, slow)).toBeOnTheScreen();
  await pass(6000);
  const { approved } = partyOf("e_host_heads").counts;
  // The next one can't make it.
  let left = false;
  for (let i = 0; i < 6 && !left; i++) {
    await pass(6000);
    left = partyOf("e_host_heads").counts.approved < approved;
  }
  expect(left).toBe(true);
});

test("a guest's yes puts them under Coming for the host", async () => {
  await openApp("/event/e_key_open/requests?tab=approved", "dim.tri");
  expect(await screen.findByText("Nobody can see your address right now", {}, slow)).toBeOnTheScreen();
  expect(screen.getByText(/^No answer yet, /)).toBeOnTheScreen();
  expect(screen.queryByText(/^Coming, /)).toBeNull();
  screen.unmount();
  await openApp("/event/e_key_open", "alexp");
  fireEvent.press(await screen.findByText("Yes, with 2 friends", {}, slow));
  await screen.findByText(/Apostolou Pavlou 12/, {}, slow);
  screen.unmount();
  await openApp("/event/e_key_open/requests?tab=approved", "dim.tri");
  expect(await screen.findByText("1 person can see your address right now", {}, slow)).toBeOnTheScreen();
  expect(screen.getByText("Coming, 1 and 2 friends")).toBeOnTheScreen();
});

test("a silent guest is asked once more, and answers", async () => {
  await openApp("/event/e_host_silent/requests?tab=approved", "alexp");
  expect(await screen.findByText(/^Nobody has answered yet\. 7 guests/, {}, slow)).toBeOnTheScreen();
  const asks = screen.getAllByText("Ask again").length;
  fireEvent.press(screen.getAllByText("Ask again")[0]!);
  expect(await screen.findByText(/^Asked again/, {}, slow)).toBeOnTheScreen();
  expect(screen.getAllByText("Ask again")).toHaveLength(asks - 1);
  await pass(7000);
  expect(await screen.findByText("1 person can see your address right now", {}, slow)).toBeOnTheScreen();
});

test("a spot is taken back only after a second yes", async () => {
  await openApp("/event/e_host_silent/requests?tab=approved", "alexp");
  await screen.findByText("No answer yet, 6", {}, slow);
  const before = partyOf("e_host_silent").counts.approved;
  fireEvent.press(screen.getAllByText("Take the spot back")[0]!);
  expect(await screen.findByText(/^Take .+'s spot back\?$/)).toBeOnTheScreen();
  expect(partyOf("e_host_silent").counts.approved).toBe(before);
  // The question belongs to the first card, so its button comes before the other cards.
  fireEvent.press(screen.getAllByText("Take the spot back")[1]!);
  expect(await screen.findByText("Spots you took back, 1", {}, slow)).toBeOnTheScreen();
  expect(partyOf("e_host_silent").counts.approved).toBeLessThan(before);
});

test("a guest who answers while the host is taking the spot back keeps it", async () => {
  await openApp("/event/e_host_silent/requests?tab=approved", "alexp");
  await screen.findByText("No answer yet, 6", {}, slow);
  fireEvent.press(screen.getAllByText("Ask again")[0]!);
  await screen.findByText(/^Asked again/, {}, slow);
  fireEvent.press(screen.getAllByText("Take the spot back")[0]!);
  expect(await screen.findByText(/^Take .+'s spot back\?$/)).toBeOnTheScreen();
  await pass(7000);
  expect(screen.queryByText(/^Take .+'s spot back\?$/)).toBeNull();
  expect(screen.getByText("Coming, 1 and 1 friend")).toBeOnTheScreen();
});

test("nobody has a key yet, and nobody can before the hour", async () => {
  await openApp("/event/e_host_empty/requests?tab=approved", "alexp");
  expect(await screen.findByText("Nobody has a key yet", {}, slow)).toBeOnTheScreen();
  screen.unmount();
  await openApp("/event/e_key_later/requests?tab=approved", "kat.ath");
  expect(await screen.findByText(/^On the list, /, {}, slow)).toBeOnTheScreen();
  expect(screen.getByText(/^The keys open /)).toBeOnTheScreen();
  expect(screen.queryByText("Ask again")).toBeNull();
});

test("a party without a key hour keeps the plain list", async () => {
  await openApp("/event/e_house_next/requests?tab=approved", "alexp");
  await pass(2000);
  expect(screen.queryByText(/can see your address/)).toBeNull();
  expect(screen.queryByText("Ask again")).toBeNull();
});

test("a guest let in again after a no has to answer again", async () => {
  await openApp("/home", "alexp");
  const api = getApi();
  const keys = () => {
    let list: GuestKey[] = [];
    api.subscribeKeys("e_host_keys", (k) => (list = k), () => {})();
    return list;
  };
  expect(keys().find((k) => k.userId === "u_petros")?.answer).toBe("cant");
  await settle(api.signIn("petros.g@tipsy.demo", "any"));
  await settle(api.requestToJoin("e_host_keys", "u_petros", null, 0));
  await settle(api.signIn("alexp@tipsy.demo", "any"));
  await settle(api.respondToRequest("e_host_keys_u_petros", "approved"));
  expect(keys().find((k) => k.userId === "u_petros")).toBeUndefined();
});

test("three ways to open the address, and an older party stays as it was", async () => {
  await settle(getApi().signIn("alexp@tipsy.demo", "any"));
  expect(addressOpens(newDraft())).toBe("onTheDay");
  const draft = { ...draftOf(partyOf("e_host_heads")), ...openAddress("onTheDay") };
  expect(toEventInput(draft)).toMatchObject({ hiddenUntilApproved: true, keyHour: USUAL_KEY_HOUR });
  expect(toEventInput({ ...draft, ...openAddress("afterYes") })).toMatchObject({ hiddenUntilApproved: true, keyHour: null });
  expect(toEventInput({ ...draft, ...openAddress("public") })).toMatchObject({ hiddenUntilApproved: false, keyHour: null });
  expect(addressOpens(draftOf(partyOf("e_house_next")))).toBe("afterYes");
  expect(addressOpens(draftFrom(partyOf("e_host_heads")))).toBe("onTheDay");
});

test("the wizard names the day, the hour and the lock", async () => {
  await openApp("/event/e_host_empty/edit", "alexp");
  fireEvent.press(await screen.findByLabelText("When and where", {}, slow));
  expect(await screen.findByText(/^Guests see your street from .+ at 14:00, once they confirm\. It locks .+ at 01:00\.$/, {}, slow)).toBeOnTheScreen();
  expect(screen.getByText(/Nobody can stop a screenshot/)).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText(/^Right after I let them in/));
  expect(screen.queryByText(/^Guests see your street/)).toBeNull();
});

test("heads: only an approved guest can be coming", () => {
  const request = (userId: string, x: Partial<EventRequest>) => ({ id: userId, userId, plusOnes: 2, status: "approved", ...x }) as EventRequest;
  const key = (userId: string, answer: GuestKey["answer"], plusOnes = 0) => ({ id: userId, eventId: "x", userId, answer, plusOnes, answeredAt: 1, askedAgainAt: null }) as GuestKey;
  const heads = countHeads(
    [request("a", {}), request("b", {}), request("c", { status: "cancelled", left: true }), request("d", { status: "cancelled", takenBack: true }), request("e", { status: "cancelled" }), request("f", { status: "blocked" })],
    [key("a", "coming", 1), key("c", "coming", 2), key("f", "coming", 2)],
  );
  expect([heads.coming, heads.silent, heads.cant, heads.takenBack].map((g) => g.map((h) => h.request.id).join())).toEqual(["a", "b", "c", "d"]);
  expect(heads.friends).toEqual({ coming: 1, silent: 2 });
});
