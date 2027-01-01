import { act, screen } from "expo-router/testing-library";
import { storage, StorageKeys } from "@/services/storage";
import { currentPath, freshPhone, openApp } from "../app";

type Node = ReturnType<typeof screen.getByText>;

beforeEach(freshPhone);

/** Everything a screen reader would say for this, its own words or those inside it. */
function wordsOf(node: Node | string): string {
  if (typeof node === "string") return node;
  const label: unknown = node.props.accessibilityLabel;
  return typeof label === "string" ? label : node.children.map(wordsOf).join(" ");
}

const isHidden = (node: Node | null): boolean =>
  !!node &&
  (node.props.importantForAccessibility === "no-hide-descendants" ||
    node.props.accessibilityElementsHidden === true ||
    isHidden(node.parent));

const at = (node: Node | null): string => {
  const name = typeof node?.type === "string" ? "" : ((node?.type as { name?: string } | undefined)?.name ?? "");
  return !node ? "?" : /^[A-Z]\w+$/.test(name) && !/^(View|Text|Pressable|Animated\w*)$/.test(name) ? name : at(node.parent);
};

/** What can be tapped but has no name, or doesn't say what it is. */
function unspoken() {
  return screen.root
    .findAll((n: Node) => typeof n.type === "string" && (typeof n.props.onClick === "function" || n.type === "TextInput"))
    .filter((n: Node) => n.props.accessible !== false && !isHidden(n))
    .flatMap((n: Node) => {
      const said = wordsOf(n).trim();
      if (!said) return [`${at(n)} has no name`];
      return n.type === "TextInput" || n.props.accessibilityRole ? [] : [`"${said.slice(0, 40)}" has no role`];
    });
}

test.each([
  "/home",
  "/explore",
  "/chats",
  "/profile",
  "/search",
  "/notifications",
  "/requests",
  "/friends",
  "/dashboard",
  "/settings",
  "/blocked",
  "/edit-profile",
  "/user/u_zoe",
  "/user/u_marios",
  "/chat/c_event_e_rooftop_live",
  "/chat/c_dm_maria",
  "/event/new",
  "/event/e_pool_sat",
  "/event/e_soon_in",
  "/event/e_yes_new",
  "/event/e_host_busy/requests",
  "/event/e_house_next",
  "/event/e_key_open",
  "/event/e_key_two",
  "/event/e_key_later",
  "/event/e_host_heads/requests?tab=approved",
  "/event/e_house_next/edit",
  "/event/e_host_live/requests",
  "/event/e_host_live/live",
  "/event/e_rooftop_live/live",
  "/event/e_host_live/games",
  "/event/e_rooftop_live/games",
  "/event/e_ending/games",
  "/event/e_host_ending/games",
  "/event/e_host_late/games",
  "/event/e_host_tie/games",
  "/guide",
  "/look",
  "/event/e_past_in/album",
  "/story/u_maria",
  "/story/new",
])("everything to tap on %s says what it is", async (url) => {
  await openApp(url, "alexp");
  await act(() => jest.advanceTimersByTimeAsync(2000));
  expect(unspoken()).toEqual([]);
});

test.each(["/welcome", "/login", "/register"])("so it does on %s, before signing in", async (url) => {
  await openApp(url);
  expect(unspoken()).toEqual([]);
});

test("and on /look, where the first visit starts", async () => {
  storage.delete(StorageKeys.look);
  await openApp("/welcome");
  expect(currentPath()).toBe("/look");
  expect(unspoken()).toEqual([]);
});
