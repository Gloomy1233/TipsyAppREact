/** The games: every kind, every moment of a round, and both sides of the table. */
import type { Game } from "@/types/models";
import { ME, MIN, type City } from "./city";

export function addGames({ db, now }: City) {
  const here = (eventId: string) =>
    db.members.filter((m) => m.eventId === eventId && m.checkedInAt && m.userId !== ME).map((m) => m.userId);
  const table = (id: string, dealerId: string, players: string[], game: Partial<Game> & Pick<Game, "kind">) =>
    db.games.push({
      id,
      sips: false,
      seed: 20,
      round: 1,
      phase: "ask",
      turnId: null,
      choice: null,
      tally: {},
      players: [dealerId, ...players.filter((p) => p !== dealerId)],
      dealerId,
      startedAt: now - 20 * MIN,
      roundAt: now - 1000,
      ...game,
    });
  const answer = (eventId: string, userId: string, round: number, choice: string) =>
    db.gameAnswers.push({ id: `${eventId}_${userId}`, eventId, userId, round, choice, at: now - 500 });

  // At someone else's party: Maria deals, and there is room for me. Two have voted.
  const rooftop = here("e_rooftop_live").slice(0, 6);
  table("e_rooftop_live", "u_maria", rooftop, { kind: "likely", round: 3 });
  rooftop.slice(0, 2).forEach((id) => answer("e_rooftop_live", id, 3, "u_maria"));

  // I'm at the table, and it's my turn. Water first: the sixth round, with sips.
  table("e_ending", "u_thaleia", [ME, "u_grace_e"], { kind: "truth", sips: true, round: 6, turnId: ME });

  // Mine, counted: four of nine. My own answer is one of them.
  const dancers = here("e_host_ending").slice(0, 8);
  table("e_host_ending", ME, dancers, { kind: "never", sips: true, round: 4, phase: "show", tally: { a: 4, b: 5 } });
  [ME, ...dancers].forEach((id, i) => answer("e_host_ending", id, 4, i < 4 ? "a" : "b"));

  // Somebody is waiting for players, at my party.
  table("e_host_late", here("e_host_late")[0]!, [], { kind: "rather", round: 0 });

  // All fourteen seats are taken, and the last card of the pack is up.
  const all = here("e_host_tie").slice(0, 14);
  table("e_host_tie", all[0]!, all, { kind: "kings", round: 52, turnId: all[3]! });

  // Whoever dealt went home with it.
  table("e_job_now", "u_maria", [], { kind: "phone", round: 2, turnId: "u_maria", roundAt: now - 50 * MIN, startedAt: now - 60 * MIN });
}
