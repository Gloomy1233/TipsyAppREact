/** Meeting people: every moment of it, and both sides. */
import { emptyRoom, type Meet, type MeetAs, type MeetPlayer, type MeetRoom } from "@/utils/meetRoom";
import { HOUR, ME, MIN, type City } from "./city";
import { CROWD_IDS } from "./people";

/** What everybody in the demo city has said about themselves. */
const WOMEN = 25;
const asOf = (userId: string): MeetAs => {
  if (userId === "u_sasha") return "nonbinary";
  if (userId === "u_melina") return "unsaid";
  const i = CROWD_IDS.indexOf(userId);
  return ["u_maria", "u_sofia", "u_luna", "u_iris", "u_eva_m", "u_grace_e"].includes(userId) || (i >= 0 && i < WOMEN) ? "woman" : "man";
};
const CLUES = [
  "Green jacket, next to the speakers",
  "On the balcony",
  null,
  "Yellow shirt, probably dancing",
  "By the fridge, as always",
  "The one with the very large hat, moving slowly between the kitchen".slice(0, 60),
];

export function addMeetings(city: City) {
  const { db, now } = city;
  const user = (id: string) => city.user(id);
  const here = (eventId: string) =>
    db.members.filter((m) => m.eventId === eventId && m.checkedInAt && m.userId !== ME).map((m) => m.userId);
  const player = (userId: string, i: number, more: Partial<MeetPlayer> = {}): MeetPlayer => {
    const { displayName, avatarUrl } = user(userId);
    return { name: displayName, avatarUrl, in: true, as: asOf(userId), wish: "everyone", clue: CLUES[i % CLUES.length]!, lookingAt: null, nobody: null, seen: [], lights: 0, ...more };
  };
  const open = (eventId: string, userIds: string[], room: Partial<MeetRoom> = {}): MeetRoom => {
    const lights = [7, 5, 4, 4, 3, 2, 2, 1, 1, 1, 0];
    const players = Object.fromEntries(userIds.map((id, i) => [id, player(id, i, { lights: lights[i] ?? 0 })]));
    const row = { id: eventId, ...emptyRoom(), lights: 14, ...room, players: { ...players, ...room.players } };
    db.rooms.push(row);
    return row;
  };
  let count = 0;
  /** Between two, in the room while it goes on, and with the two for as long as it's kept. */
  const meet = (eventId: string, kind: Meet["kind"], userIds: [string, string], more: Partial<Meet>) => {
    const people = Object.fromEntries(userIds.map((id, i) => [id, { name: user(id).displayName, avatarUrl: user(id).avatarUrl, clue: kind === "pair" ? CLUES[(i + count) % 2]! : null }]));
    const row: Meet = {
      id: `meet_${eventId}_${++count}`,
      kind,
      userIds,
      people,
      card: count,
      pictures: kind === "pair" ? { [userIds[0]]: 1, [userIds[1]]: 4 } : {},
      answers: {},
      clash: false,
      state: "open",
      winnerId: null,
      lit: more.state === "done",
      at: now - 2 * MIN,
      endsAt: now + 12 * HOUR,
      ...more,
    };
    const room = db.rooms.find((r) => r.id === eventId);
    if (room && (row.state === "asked" || row.state === "open")) room.meets[row.id] = row;
    if (room && kind === "pair") {
      const [a, b] = userIds;
      room.players[a]?.seen.push(b);
      room.players[b]?.seen.push(a);
    }
    if (row.state === "done") room?.lit.push([kind, ...[...userIds].sort()].join(":"));
    if (userIds.includes(ME)) db.meets.push({ ...row, eventId });
    return row;
  };

  // Many, and I haven't said yes yet. The third house in the street.
  open("e_rooftop_live", here("e_rooftop_live").slice(0, 14), { lights: 27 });

  // Only two at the party, and both play. Grace has found my picture already.
  open("e_ending", ["u_grace_e"], { lights: 0, players: { [ME]: player(ME, 1) } });
  meet("e_ending", "pair", [ME, "u_grace_e"], { answers: { u_grace_e: "met" }, card: 2 });

  // In the middle of it, at my own party: asked by two, asking one, a duel on, and the house is lit.
  const disco = "e_host_ending";
  open(disco, here(disco), { lights: 12, players: { [ME]: player(ME, 1, { lights: 4 }) } });
  meet(disco, "face", ["u_naomi", ME], { state: "asked", card: 2 });
  meet(disco, "duel", ["u_jay", ME], { state: "asked", card: 0 });
  meet(disco, "face", [ME, "u_fotis"], { state: "asked", card: 5, endsAt: now + 9 * MIN, at: now + 12 * HOUR });
  // He has said already that he won.
  meet(disco, "duel", [ME, "u_marcos"], { answers: { u_marcos: "u_marcos" }, card: 2 });
  meet(disco, "face", [ME, "u_emmy"], { state: "done", card: 0 });
  meet(disco, "face", [ME, "u_irida"], { state: "done", card: 1 });
  meet(disco, "pair", [ME, "u_leo_g"], { state: "done", answers: { [ME]: "met", u_leo_g: "met" }, card: 7 });
  meet(disco, "duel", ["u_iris", ME], { state: "done", winnerId: ME, card: 1 });

  // I've met everybody who plays.
  const late = here("e_host_late").slice(0, 3);
  open("e_host_late", late, { lights: 5, players: { [ME]: player(ME, 0, { lights: 3, seen: [...late] }) } });
  late.forEach((id) => meet("e_host_late", "pair", [ME, id], { state: "done" }));

  // Everybody is talking, and somebody will be free soon.
  const tie = here("e_host_tie").slice(0, 4) as [string, string, string, string];
  open("e_host_tie", tie, { lights: 3, players: { [ME]: player(ME, 2) } });
  meet("e_host_tie", "pair", [tie[0], tie[1]], {});
  meet("e_host_tie", "pair", [tie[2], tie[3]], {});

  // I stopped. What I did stays, and I can come back.
  open("e_job_now", ["u_maria"], { lights: 2, players: { [ME]: player(ME, 2, { in: false, lights: 2 }) } });

  // Last night's: who I met. A friend, somebody without a photo, the longest name, and somebody I've blocked since.
  ["u_long", "u_eleni_gr", "u_sam", "u_artemis", "u_marios"].forEach((id) =>
    meet("e_past_in", "pair", [ME, id], { state: "done", at: now - 12 * HOUR }),
  );
  meet("e_past_in", "duel", [ME, "u_long"], { state: "done", winnerId: "u_long", at: now - 11 * HOUR });
}
