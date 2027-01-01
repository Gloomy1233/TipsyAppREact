/** The party games, from the shelf to the last round, and what the demo refuses like the rules do. */
import { act, fireEvent, screen } from "expo-router/testing-library";
import { getApi } from "@/services/api";
import type { Game, GameAnswer } from "@/types/models";
import { currentPath, freshPhone, openApp, settle } from "../app";

beforeEach(freshPhone);

const pass = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));
const press = async (words: string | RegExp) => {
  fireEvent.press(await screen.findByText(words));
  await pass(600);
};
const as = (handle: string) => settle(getApi().signIn(`${handle}@tipsy.demo`, "any"));
/** What a listener says now. */
function now<T>(subscribe: (cb: (value: T) => void, no: (e: Error) => void) => () => void): T {
  let value: T | undefined;
  let refused: Error | undefined;
  subscribe((v) => (value = v), (e) => (refused = e))();
  if (refused) throw refused;
  return value as T;
}
const gameAt = (id: string) => now<Game | null>((cb, no) => getApi().subscribeGame(id, cb, no));

test("from live mode to a game of never have I ever, and out again", async () => {
  await openApp("/event/e_host_live/live", "alexp");
  await press("Play something together");
  expect(currentPath()).toBe("/event/e_host_live/games");
  await press("Never have I ever");
  await press("A sip");
  expect(screen.getByText(/Anything you drink counts, water too/)).toBeOnTheScreen();
  await press("Open the table");
  expect(await screen.findByText(/more players? and you can start/)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Start" })).toBeDisabled();

  // The two who have checked in sit down.
  await pass(3000);
  await press("Start");
  expect(screen.getByText("Round 1")).toBeOnTheScreen();
  await press("I have");
  expect(screen.getByText("Got it. You can still change your mind.")).toBeOnTheScreen();
  await pass(3000);
  expect(screen.getByText("3 of 3 answered")).toBeOnTheScreen();
  await press("Show the answers");
  expect(screen.getByText(/have$|has$/)).toBeOnTheScreen();
  expect(screen.getByText("You're one of them. Take a sip.")).toBeOnTheScreen();
  await press("Next round");
  expect(screen.getByText("Round 2")).toBeOnTheScreen();

  await press("End the game");
  fireEvent.press(screen.getAllByText("End the game").at(-1)!);
  await pass(1000);
  expect(await screen.findByText("Pick a game")).toBeOnTheScreen();
});

test("a guest sits down at somebody's table, votes, and the dealer goes on", async () => {
  await openApp("/event/e_rooftop_live/games", "alexp");
  expect(screen.getByText("Maria deals")).toBeOnTheScreen();
  await press("Sit down");
  fireEvent.press(screen.getByRole("radio", { name: "You" }));
  await pass(600);
  expect(screen.getByText("Got it. You can still change your mind.")).toBeOnTheScreen();
  await pass(8000);
  expect(screen.getByText(/takes? a point/)).toBeOnTheScreen();
  await pass(10_000);
  expect(screen.getByText("Round 4")).toBeOnTheScreen();
  await press("Get up");
  expect(await screen.findByText("Sit down")).toBeOnTheScreen();
});

test("the bottle points at me: water first, then truth or dare", async () => {
  await openApp("/event/e_ending/games", "alexp");
  expect(screen.getByText("Water round. Everybody has some before this one.")).toBeOnTheScreen();
  expect(screen.getByText("It's you. Truth or dare?")).toBeOnTheScreen();
  await press("Dare");
  expect(screen.getByText("Dare for you")).toBeOnTheScreen();
});

test("the hot phone ticks on the dealer's phone until it goes off", async () => {
  await openApp("/event/e_host_live/games", "alexp");
  await press("Hot phone");
  await press("Open the table");
  await pass(3000);
  await press("Start");
  await press("Start the timer");
  expect(screen.getByText("Say one, pass it on")).toBeOnTheScreen();
  await pass(30_000);
  expect(screen.getByText("Time's up")).toBeOnTheScreen();
  expect(screen.getByText("Whoever is holding the phone takes a point.")).toBeOnTheScreen();
});

test("a full table, kings to the last card, and a table that went quiet", async () => {
  await openApp("/event/e_host_tie/games", "alexp");
  expect(screen.getByText("Round 52")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "The table is full" })).toBeDisabled();
  await expect(settle(getApi().sitDown("e_host_tie", "u_me"))).rejects.toThrow(/table is full/);
  screen.unmount();
  await openApp("/event/e_job_now/games", "alexp");
  await press("Clear the table");
  await pass(1000);
  expect(await screen.findByText("Pick a game")).toBeOnTheScreen();
});

test("the demo refuses what the rules refuse", async () => {
  const api = getApi();
  await as("alexp");
  await expect(settle(api.startGame("e_rooftop_live", "u_me", "kings", false))).rejects.toThrow(/game on already/);
  await expect(settle(api.nextRound("e_rooftop_live", 4, null))).rejects.toThrow();
  await expect(settle(api.endGame("e_rooftop_live"))).rejects.toThrow();
  await expect(settle(api.answerRound("e_rooftop_live", "u_me", 3, "u_maria"))).rejects.toThrow();
  // Nobody but the dealer sees the answers, and the host is no exception.
  const answers = (id: string) => now<GameAnswer[]>((cb, no) => api.subscribeAnswers(id, cb, no));
  expect(() => answers("e_host_late")).toThrow();
  expect(answers("e_host_ending")).toHaveLength(9);
  await expect(settle(api.startGame("e_soon_in", "u_me", "kings", false))).rejects.toThrow(/when the party starts/);

  // The dealer gets up: the cards go to the next one.
  await settle(api.leaveTable("e_host_ending", "u_me"));
  const game = gameAt("e_host_ending")!;
  expect(game.players).not.toContain("u_me");
  expect(game.dealerId).toBe(game.players[0]);
  await as("babis");
  expect(() => gameAt("e_ending")).toThrow();
});

test("whoever comes off the guest list gets up from the table too", async () => {
  const api = getApi();
  await as("maria.k");
  await settle(api.endGame("e_rooftop_live"));
  await as("alexp");
  await settle(api.startGame("e_rooftop_live", "u_me", "never", false));
  await as("maria.k");
  await settle(api.sitDown("e_rooftop_live", "u_maria"));
  // I deal, and the host takes me off the list. Without this nobody could go on.
  await settle(api.respondToRequest("e_rooftop_live_u_me", "blocked"));
  expect(gameAt("e_rooftop_live")).toMatchObject({ dealerId: "u_maria", players: ["u_maria"] });
});

/** What a party without a signal does: everybody sees the change, and the server never says that it arrived. */
function silentServer(...names: ("showRound" | "nextRound" | "answerRound")[]) {
  const api = getApi();
  for (const name of names) {
    const real = api[name] as (...args: unknown[]) => Promise<void>;
    jest.spyOn(api, name).mockImplementation(async (...args: unknown[]) => {
      await real(...args);
      return new Promise<void>(() => {});
    });
  }
}

test("a game goes on round after round while the server is silent", async () => {
  await openApp("/event/e_host_live/games", "alexp");
  await press("Would you rather");
  await press("Open the table");
  await pass(3000);
  await press("Start");
  silentServer("showRound", "nextRound", "answerRound");
  for (const round of [1, 2, 3]) {
    expect(screen.getByText(`Round ${round}`)).toBeOnTheScreen();
    const [first, second] = screen.getAllByRole("radio");
    fireEvent.press(first!);
    await pass(300);
    expect(screen.getAllByRole("radio")[0]).toBeChecked();
    // You may still change your mind.
    fireEvent.press(second!);
    await pass(300);
    expect(screen.getAllByRole("radio")[1]).toBeChecked();
    expect(screen.getByRole("button", { name: "Show the answers" })).toBeEnabled();
    await press("Show the answers");
    expect(screen.getByRole("button", { name: "Next round" })).toBeEnabled();
    await press("Next round");
  }
  expect(screen.getByText("Round 4")).toBeOnTheScreen();
});

test("a double tap on \"Next round\" doesn't show the answers of the round that just began", async () => {
  await openApp("/event/e_host_ending/games", "alexp");
  fireEvent.press(await screen.findByRole("button", { name: "Next round" }));
  await pass(120);
  const show = screen.getByRole("button", { name: "Show the answers" });
  fireEvent.press(show);
  await pass(1000);
  expect(gameAt("e_host_ending")).toMatchObject({ round: 5, phase: "ask" });
  // A tap that is meant counts.
  fireEvent.press(screen.getByRole("button", { name: "Show the answers" }));
  await pass(1000);
  expect(gameAt("e_host_ending")).toMatchObject({ round: 5, phase: "show" });
});
