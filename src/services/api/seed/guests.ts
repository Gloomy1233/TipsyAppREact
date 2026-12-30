/** Join requests and guest lists: none, a few, a flood, and every answer. */
import { CROWD_IDS } from "./people";
import { DAY, HOUR, ME, MIN, pick, type City } from "./city";

/** Ways to knock. The last one is what a broken phone could have stored. */
const KNOCKS = {
  once: [],
  fast: [110, 110, 110, 110, 110, 110, 110],
  slow: [900, 900, 900],
  longest: [60, 60, 180, 2000, 120, 120, 1400],
  heartbeat: [160, 620, 160, 620, 160],
  broken: ["x", -5, 99999] as unknown as number[],
};

const MESSAGES: (string | null)[] = [
  "Hey! A friend said your parties are the ones worth crossing town for.",
  null,
  "I make a very good playlist and a very average cocktail.",
  "New in Athens, trying to meet people who don't work at my company 🙂",
  "🙏",
  "Can I come late? Shift ends at 23:00, I'm fun from 23:10.",
  null,
  "I live next door. You may as well invite me, I'll hear it anyway.",
  "Bringing ice. Nobody ever brings ice.",
  "Long story short: I heard about this from your cousin, who heard it from a guy at the bakery, who was there last time and has not stopped talking about the balcony, the neighbour with the accordion, and somebody called Petros who apparently cooked for eleven people at four in the morning. I would like to be there when that happens again. I'm quiet, I tip my shoes at the door, and I can carry chairs.",
  "Γεια! Μπορώ να φέρω και τραπουλόχαρτα.",
  "yo",
  "I don't drink, I do dance. Is that ok?",
  "Happy to help set up or clean after.",
  null,
];

/**
 * Puts `n` people from the crowd on a guest list, starting at `from` and
 * skipping anyone already on it or waiting. With `doors`, three in four
 * checked in, a minute apart.
 */
const fill = (c: City, eventId: string, n: number, from: number, doors?: number) => {
  const known = new Set(
    [...c.db.members, ...c.db.requests]
      .filter((x) => x.eventId === eventId)
      .map((x) => x.userId),
  );
  const guests = [...CROWD_IDS.slice(from), ...CROWD_IDS.slice(0, from)].filter(
    (id) => !known.has(id),
  );
  guests.slice(0, n).forEach((id, i) =>
    c.join(eventId, id, {
      checkedInAt: doors != null && i % 4 !== 3 ? doors + i * MIN : null,
    }),
  );
};

export function addGuests(c: City) {
  // -- Alex asks other hosts: one request in every state ---------------------------
  c.ask("e_rooftop_live", ME, "approved", {
    message: "Maria! Saving me a spot at the rail? 🌇",
    ago: 2 * DAY,
    checkedInAt: c.now - HOUR,
  });
  c.ask("e_pool_sat", ME, "pending", {
    message: "Bringing the good sunscreen and a speaker backup 🏊",
    plusOnes: 1,
    ago: 5 * HOUR,
    extra: { seenAt: c.now - 2 * HOUR, knock: KNOCKS.heartbeat },
  });
  c.ask("e_techno_wh", ME, "approved", { ago: DAY });
  c.ask("e_soon_in", ME, "approved", { message: "I'll bring the vermouth.", plusOnes: 2, ago: 3 * DAY });
  c.ask("e_full_pending", ME, "pending", { message: "I fold up small.", ago: 26 * HOUR });
  c.ask("e_boat_sat", ME, "rejected", { message: "Room for one more sailor?", ago: DAY, extra: { knock: KNOCKS.slow } });
  // Let in ten minutes ago, and the door hasn't opened for it yet.
  c.ask("e_yes_new", ME, "approved", {
    message: "Five flights is nothing. I'll carry the ice.",
    ago: 20 * MIN,
    extra: { knock: [350, 175, 175, 350] },
  });
  c.ask("e_blocked", ME, "blocked", { message: "I know a bit about whisky.", ago: 4 * DAY });
  c.ask("e_withdrawn", ME, "cancelled", { message: "Count me in!", plusOnes: 3, ago: 2 * DAY });
  c.ask("e_cancelled_in", ME, "approved", { ago: 5 * DAY });
  c.ask("e_past_in", ME, "approved", { ago: 6 * DAY, checkedInAt: c.party("e_past_in").startsAt + HOUR });
  c.ask("e_past_unanswered", ME, "pending", { message: "Is there space on the sofa?", ago: 4 * DAY });
  c.ask("e_again_in", ME, "approved", { message: "Missed the last one, not this one.", ago: 2 * DAY });
  // Invited straight onto the list, so there is no request at all.
  c.join("e_afterparty", ME);

  // -- the flood: 46 waiting, 14 in, 4 passed, 3 blocked, 1 withdrawn -----------------------------
  const busy = "e_host_busy";
  c.ask(busy, "u_petros", "pending", { message: "I'll bring Catan. You can't stop me.", ago: 4 * MIN });
  c.ask(busy, "u_iris", "pending", { message: "I'm 19 but very mature 😇", ago: 9 * MIN });
  c.ask(busy, "u_kim", "pending", { message: "Hi, first time here. I don't know anyone.", ago: 15 * MIN, extra: { knock: KNOCKS.once, job: "introducer" } });
  c.ask(busy, "u_long", "pending", { message: MESSAGES[9], plusOnes: 5, ago: 22 * MIN, extra: { knock: KNOCKS.longest } });
  c.ask(busy, "u_eleni_gr", "pending", { message: MESSAGES[10], plusOnes: 1, ago: 31 * MIN, extra: { knock: KNOCKS.slow } });
  c.ask(busy, "u_luna", "pending", { message: "I can play from 01:00 if you have a mixer.", ago: 44 * MIN, extra: { knock: KNOCKS.fast, job: "music" } });
  CROWD_IDS.slice(0, 40).forEach((id, i) =>
    c.ask(busy, id, "pending", {
      message: pick(MESSAGES, i),
      plusOnes: [0, 0, 1, 0, 2, 0, 0, 3, 0, 5][i % 10],
      ago: HOUR + i * 47 * MIN,
      // With Kim and Luna nine offer a job: two the music, one the door.
      extra: i === 0 ? { knock: KNOCKS.broken } : { job: i < 8 ? (["music", "door"] as const)[i - 1] ?? "introducer" : null },
    }),
  );
  ["u_maria", "u_nikos", "u_zoe", "u_elena"].forEach((id, i) =>
    c.ask(busy, id, "approved", { message: "Obviously.", plusOnes: i % 2, ago: 3 * DAY }),
  );
  CROWD_IDS.slice(40, 50).forEach((id, i) =>
    c.ask(busy, id, "approved", { message: pick(MESSAGES, i + 3), plusOnes: i % 3, ago: 2 * DAY + i * HOUR }),
  );
  CROWD_IDS.slice(50).forEach((id, i) =>
    c.ask(busy, id, i < 3 ? "blocked" : "rejected", { message: pick(MESSAGES, i), ago: 2 * DAY + i * HOUR }),
  );
  c.ask(busy, "u_ghost", "rejected", { ago: 2 * DAY, extra: { knock: KNOCKS.heartbeat } });
  c.ask(busy, "u_dimitris", "cancelled", { message: "Sorry, wrong weekend.", ago: DAY });

  // -- the other parties Alex hosts --------------------------------------------------
  c.ask("e_house_next", "u_elena", "pending", {
    message: "Neon face paint on me if I'm in 🎨",
    plusOnes: 1,
    ago: 3 * HOUR,
  });
  c.ask("e_house_next", "u_petros", "pending", {
    message: "I'll bring Catan. And tequila. Both get played.",
    ago: 90 * MIN,
  });
  c.ask("e_house_next", "u_zoe", "approved", { message: "YES. Finally.", ago: 6 * HOUR });
  CROWD_IDS.slice(1, 5).forEach((id) => c.ask("e_host_tight", id, "approved", { ago: 2 * DAY }));
  c.ask("e_host_tight", "u_nikos", "pending", { message: "Me and two hungry friends.", plusOnes: 2, ago: HOUR });
  c.ask("e_host_tight", "u_katerina", "pending", { message: "We are six, is that a problem?", plusOnes: 5, ago: 2 * HOUR });
  c.ask("e_host_tight", "u_sam", "pending", { ago: 3 * HOUR }); // no age, and the party is 21+
  c.ask("e_host_one", "u_kim", "pending", { message: "Is it fun if I can't play?", ago: 6 * MIN });
  // e_host_empty and e_host_past_empty stay empty on purpose.
  ["u_maria", "u_petros", "u_katerina", ...CROWD_IDS.slice(8, 12)].forEach((id) =>
    c.ask("e_host_full", id, "approved", { ago: 4 * DAY }),
  );
  ["u_zoe", ...CROWD_IDS.slice(20, 24)].forEach((id, i) =>
    c.ask("e_host_full", id, "pending", { message: pick(MESSAGES, i + 7), plusOnes: i % 2, ago: (i + 2) * HOUR }),
  );
  ["u_sofia", "u_nikos", ...CROWD_IDS.slice(30, 34)].forEach((id, i) =>
    c.ask("e_host_live", id, "approved", { ago: DAY + i * HOUR, checkedInAt: i < 2 ? c.now - 10 * MIN : null }),
  );
  c.ask("e_host_live", "u_jay", "pending", { message: "I'm downstairs, is it too late?", ago: 3 * MIN });
  c.ask("e_host_live", "u_emmy", "pending", { plusOnes: 2, ago: 12 * MIN });
  ["u_giannis", ...CROWD_IDS.slice(12, 20)].forEach((id) =>
    c.ask("e_host_cancelled", id, "approved", { ago: 6 * DAY }),
  );
  ["u_maria", "u_petros", "u_elena", ...CROWD_IDS.slice(0, 16)].forEach((id, i) =>
    c.ask("e_house_past", id, "approved", { ago: 12 * DAY, checkedInAt: i % 5 === 4 ? null : c.at(-8, 22) }),
  );

  // -- Alex is co-host -----------------------------------------------------------------
  ["u_nikos", ...CROWD_IDS.slice(24, 29)].forEach((id) =>
    c.ask("e_cohost", id, "approved", { ago: 3 * DAY }),
  );
  CROWD_IDS.slice(34, 37).forEach((id, i) =>
    c.ask("e_cohost", id, "pending", { message: pick(MESSAGES, i + 2), ago: (i + 1) * HOUR }),
  );

  // -- everyone else's guest lists --------------------------------------------------------
  ["u_nikos", "u_sofia", "u_katerina"].forEach((id) =>
    c.join("e_rooftop_live", id, { checkedInAt: c.now - 80 * MIN }),
  );
  ["u_elena", "u_zoe", "u_long", "u_eleni_gr", "u_ghost", "u_luna", "u_ioli"].forEach((id) =>
    c.join("e_rooftop_live", id),
  );
  fill(c, "e_rooftop_live", 34, 0, c.now - 100 * MIN);
  CROWD_IDS.slice(40, 46).forEach((id, i) =>
    c.ask("e_rooftop_live", id, "pending", { message: pick(MESSAGES, i), ago: (i + 1) * 8 * MIN }),
  );
  fill(c, "e_live_full", 23, 10, c.now - 2 * HOUR);
  fill(c, "e_soon_karaoke", 11, 5); // 4 places left
  fill(c, "e_soon_in", 9, 18);
  c.join("e_techno_wh", "u_elena");
  c.join("e_techno_wh", "u_luna");
  fill(c, "e_techno_wh", CROWD_IDS.length, 0);
  fill(c, "e_afterparty", 14, 30);
  c.join("e_pool_sat", "u_maria");
  c.join("e_pool_sat", "u_zoe");
  fill(c, "e_pool_sat", 40, 7);
  ["u_kim", "u_luna", "u_ghost"].forEach((id, i) =>
    c.ask("e_pool_sat", id, "pending", { message: pick(MESSAGES, i + 4), ago: (i + 2) * HOUR }),
  );
  fill(c, "e_bbq_sun", 17, 22);
  fill(c, "e_beach_fri", 26, 3);
  fill(c, "e_boat_sat", 15, 33); // 2 places left
  fill(c, "e_games_thu", 7, 45);
  fill(c, "e_latin_fri", 21, 12);
  fill(c, "e_open_air", 18, 27);
  fill(c, "e_full", 11, 31); // Christina hosts, so this fills all 12 seats
  fill(c, "e_full_pending", 5, 2);
  fill(c, "e_blocked", 3, 20);
  fill(c, "e_withdrawn", 13, 40);
  fill(c, "e_long", 48, 5);
  fill(c, "e_far", 9, 46);
  fill(c, "e_lisbon", 12, 9);
  fill(c, "e_private_new", 5, 16);
  fill(c, "e_cancelled_in", 12, 6);
  ["u_long", "u_eleni_gr", "u_sam", "u_marios", "u_rea"].forEach((id) => c.join("e_past_in", id));
  fill(c, "e_past_in", 40, 0, c.party("e_past_in").startsAt + 30 * MIN);
  fill(c, "e_past_unanswered", 4, 50);
  fill(c, "e_past_missed", 17, 8, c.party("e_past_missed").startsAt + 10 * MIN);
  fill(c, "e_again_in", 9, 10);
  fill(c, "e_again_new", 3, 14);
  fill(c, "e_again_out", 22, 4);
  fill(c, "e_again_closed", 2, 50);
}
