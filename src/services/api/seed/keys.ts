/** The key, the door, codes, jobs, the end of the night, thank-yous and the neighbours. */
import type { EventRequest, PlusOne, PlusOneStatus } from "@/types/models";
import { jobTimes, morningAfter, signalSlot } from "@/utils/night";
import { DAY, HOUR, ME, MIN, photo, type City } from "./city";
import { CROWD_IDS } from "./people";
import { PARTY_EXTRAS } from "@/utils/extras";

const LONGEST_KNOCK = [60, 60, 180, 2000, 120, 120, 1400];
const SHAVE_AND_A_HAIRCUT = [350, 175, 175, 350, 700, 350];

const friend = (i: number, name: string, status: PlusOneStatus = "with", code: string | null = null): PlusOne => ({
  id: `g${i}`,
  name,
  status,
  code,
});

/** What Maria says when Settings starts the ending of `e_rooftop_live`. */
export const ROOFTOP_ENDING = {
  options: [
    { id: "s0", label: "Golden Brown" },
    { id: "s1", label: "Dancing in the Moonlight" },
    { id: "s2", label: "Silence, and the sea" },
  ],
  line: "The night bus leaves from the square at 02:15.",
};

export function addKeys(c: City) {
  const { now, db } = c;

  const key = (eventId: string, userId: string, answer: "coming" | "cant" | null, plusOnes = 0, askedAgo?: number, answeredAgo = 35 * MIN) =>
    db.keys.push({
      id: `${eventId}_${userId}`,
      eventId,
      userId,
      answer,
      plusOnes,
      answeredAt: answer && now - answeredAgo,
      askedAgainAt: askedAgo ? now - askedAgo : null,
    });

  const invite = (
    code: string,
    eventId: string,
    fromId: string,
    extra: Partial<(typeof db.invites)[number]> = {},
  ) =>
    db.invites.push({
      id: code,
      code,
      eventId,
      kind: "host",
      fromId,
      fromName: c.user(fromId).displayName.split(" ")[0],
      guestId: null,
      label: null,
      maxUses: 1,
      usedBy: [],
      closed: false,
      createdAt: now - DAY,
      ...extra,
    });

  /** Gives a guest the job they asked for. */
  const give = (eventId: string, userId: string) => {
    const id = `${eventId}_${userId}`;
    const request = db.requests.find((r) => r.id === id)!;
    request.jobGiven = true;
    db.members.find((m) => m.id === id)!.job = jobTimes(c.party(eventId), request.job!);
  };

  const ring = (
    eventId: string,
    userId: string,
    ago: number,
    extra: Partial<(typeof db.rings)[number]> = {},
  ) =>
    db.rings.push({
      id: `${eventId}_${userId}`,
      eventId,
      userId,
      plusOnes: 0,
      knock: null,
      at: now - ago,
      count: 1,
      status: "waiting",
      takenBy: null,
      ...extra,
    });

  const liftNote = (token: string, eventId: string, extra: Partial<(typeof db.liftNotes)[number]> = {}) => {
    const { startsAt, endsAt } = c.party(eventId);
    db.liftNotes.push({
      id: token,
      token,
      eventId,
      startsAt,
      endsAt,
      answer: null,
      seenAt: null,
      mutedUntil: null,
      closed: false,
      ...extra,
    });
  };

  const usual = { opensBefore: 300, locksAfter: 120 };

  // -- a guest and their key ------------------------------------------------------------
  c.addParty("e_key_open", "u_dimitris", {
    title: "Moonlight on the Roof",
    description: "Blankets, a projector and far too much popcorn.",
    category: "rooftop",
    coverUrl: photo("1517457373958-b7bdd4587205"),
    startsAt: now + 3 * HOUR,
    endsAt: now + 9 * HOUR,
    capacity: 20,
    keyHour: usual,
    jobs: { music: 0, introducer: 60 },
    exact: { latitude: 37.9715, longitude: 23.7201 },
    address: "Apostolou Pavlou 12, Thissio",
    areaLabel: "Thissio",
  });
  c.ask("e_key_open", ME, "approved", {
    message: "Popcorn is my love language.",
    plusOnes: 2,
    ago: 2 * DAY,
    extra: { guests: [friend(0, "Mara"), friend(1, "Jonas", "keySent", "JQNA57")], job: "music" },
  });
  give("e_key_open", ME);
  key("e_key_open", ME, null, 0, 20 * MIN);
  invite("JQNA57", "e_key_open", ME, { kind: "plusOne", guestId: "g1", label: "Jonas" });
  db.entries.push({ id: "e_key_open", bell: "D. Pappas", floor: "5th, then the small stairs", hint: "The blue door, not the green one", exit: null });

  c.addParty("e_key_yes", "u_giannis", {
    title: "Courtyard Cinema",
    description: "One film, one wall, one lemon tree.",
    category: "outdoor",
    coverUrl: photo("1528605248644-14dd04022da1"),
    startsAt: now + 50 * MIN,
    endsAt: now + 9 * HOUR,
    capacity: 18,
    keyHour: usual,
    jobs: { door: 0 },
    exact: { latitude: 37.9763, longitude: 23.7489 },
    address: "Ymittou 88, Pangrati",
    areaLabel: "Pangrati",
  });
  c.ask("e_key_yes", ME, "approved", { ago: 3 * DAY });
  c.ask("e_key_yes", "u_faye", "approved", { ago: 3 * DAY });
  key("e_key_yes", ME, "coming");
  key("e_key_yes", "u_faye", "coming");
  db.entries.push({ id: "e_key_yes", bell: "Giannis & Co", floor: "Ground floor", hint: "Walk through to the back", exit: "Push the button on the left" });
  // The host chose Alex for the door, and Faye is early.
  db.doors.push({ id: "e_key_yes", people: [ME], watching: {} });
  ring("e_key_yes", "u_faye", 40_000, { knock: SHAVE_AND_A_HAIRCUT });

  c.addParty("e_key_later", "u_katerina", {
    title: "Slow Sunday Records",
    category: "house",
    startsAt: c.at(4, 18),
    endsAt: c.at(4, 23),
    capacity: 14,
    keyHour: usual,
    jobs: { door: 0, music: 0, introducer: 30 },
    exact: { latitude: 37.9689, longitude: 23.7441 },
    address: "Empedokleous 30, Pangrati",
    areaLabel: "Pangrati",
  });
  // Offered to do the door, and no answer yet.
  c.ask("e_key_later", ME, "approved", { ago: DAY, extra: { job: "door" } });

  c.addParty("e_key_back", "u_despina", {
    title: "Dumplings for Twelve",
    category: "house",
    coverUrl: photo("1504674900247-0877df9cc836"),
    startsAt: now + 4 * HOUR,
    endsAt: now + 9 * HOUR,
    capacity: 12,
    keyHour: usual,
    exact: { latitude: 37.9921, longitude: 23.7302 },
    address: "Drosopoulou 61, Kypseli",
    areaLabel: "Kypseli",
  });
  c.ask("e_key_back", ME, "cancelled", { plusOnes: 1, ago: 2 * DAY, extra: { takenBack: true } });

  // Ten minutes to go: the card changes while you look at it.
  c.addParty("e_key_ten", "u_rania", {
    title: "Lentils and Loud Records",
    category: "house",
    startsAt: now + 5 * HOUR + 10 * MIN,
    endsAt: now + 11 * HOUR,
    capacity: 16,
    keyHour: usual,
    exact: { latitude: 37.9668, longitude: 23.7262 },
    address: "Falirou 20, Koukaki",
    areaLabel: "Koukaki",
  });
  c.ask("e_key_ten", ME, "approved", { plusOnes: 1, ago: DAY });

  c.addParty("e_key_two", "u_melina", {
    title: "Pancakes at Midnight",
    category: "house",
    coverUrl: photo("1528605248644-14dd04022da1"),
    startsAt: now + 100 * MIN,
    endsAt: now + 8 * HOUR,
    capacity: 22,
    keyHour: usual,
    exact: { latitude: 37.9871, longitude: 23.7347 },
    address: "Kallidromiou 9, Exarcheia",
    areaLabel: "Exarcheia",
  });
  c.ask("e_key_two", ME, "approved", { plusOnes: 2, ago: 2 * DAY });
  key("e_key_two", ME, "coming", 2);

  // Over for an hour: the address stays one more. Over for longer: the key is back.
  for (const [id, hostId, title, ended] of [
    ["e_key_after", "u_artemis", "Matinee in the Laundry Room", HOUR],
    ["e_key_locked", "u_danae_l", "Breakfast Before Bed", 4 * HOUR],
  ] as const) {
    c.addParty(id, hostId, {
      title,
      category: "house",
      startsAt: now - ended - 6 * HOUR,
      endsAt: now - ended,
      capacity: 15,
      keyHour: usual,
      exact: { latitude: 37.9764, longitude: 23.7189 },
      address: id === "e_key_after" ? "Iraklidon 12, Thissio" : "Iraklidon 14, Thissio",
      areaLabel: "Thissio",
    });
    c.ask(id, ME, "approved", { ago: 2 * DAY, checkedInAt: now - ended - 5 * HOUR });
    key(id, ME, "coming", 0, undefined, ended + 7 * HOUR);
  }

  // -- codes ------------------------------------------------------------------------------
  c.addParty("e_secret", "u_luna", {
    title: "The Room Behind the Fridge",
    description: "You need a key. You know who has one.",
    category: "clubbing",
    coverUrl: photo("1566417713940-fe7c737a9ef2"),
    startsAt: c.at(2, 23),
    endsAt: c.at(3, 5),
    capacity: 30,
    visibility: "inviteOnly",
    exact: { latitude: 37.9806, longitude: 23.7121 },
    address: "Iera Odos 40, Kerameikos",
    areaLabel: "Kerameikos",
  });
  invite("DEMKEY", "e_secret", "u_luna", { maxUses: 10, usedBy: ["u_maria", "u_nikos"], label: "Friends of the fridge" });
  c.join("e_secret", "u_maria");
  c.join("e_secret", "u_nikos");
  invite("SPLASH", "e_pool_sat", "u_sofia", { label: "Alex" });
  invite("PACKED", "e_full", "u_christina_a", { maxUses: 5 });
  invite("USEDUP", "e_open_air", "u_maria", { usedBy: ["u_jun"] });
  invite("CLOSED", "e_open_air", "u_maria", { closed: true });
  invite("PASTED", "e_past_unanswered", "u_ryan_c");
  invite("INSIDE", "e_soon_in", "u_petros");
  invite("BANNED", "e_blocked_host", "u_rea"); // she blocked me

  // Everything a friend can be, on one list of mine.
  c.addParty("e_people", "u_maria", {
    title: "Balcony Aperitivo",
    category: "cocktail",
    startsAt: c.at(3, 21),
    endsAt: c.at(4, 2),
    capacity: 20,
    exact: { latitude: 37.9672, longitude: 23.7281 },
    address: "Dimitrakopoulou 88, Koukaki",
    areaLabel: "Koukaki",
  });
  c.ask("e_people", ME, "approved", {
    ago: DAY,
    plusOnes: 2,
    extra: { guests: [friend(0, "Eleni"), friend(1, "Petros", "keySent", "PETRQS"), friend(2, "Δανάη", "keyUsed", "DANAE7"), friend(3, "Nikos", "cant")] },
  });
  invite("PETRQS", "e_people", ME, { kind: "plusOne", guestId: "g1", label: "Petros" });
  invite("DANAE7", "e_people", ME, { kind: "plusOne", guestId: "g2", label: "Δανάη", usedBy: ["u_danae_l"] });
  c.ask("e_people", "u_danae_l", "approved", { ago: 20 * HOUR, extra: { byKey: true, invitedBy: { userId: ME, displayName: "Alex" } } });
  invite("K7F2QM", "e_people", "u_maria", { maxUses: 10 });

  // -- a host counting heads ------------------------------------------------------------------
  const host = "e_host_keys";
  c.addParty(host, ME, {
    title: "Four Friends and a Stockpot",
    description: "I cook, you talk. Nobody leaves hungry.",
    category: "house",
    coverUrl: photo("1543007630-9710e4a00a20"),
    startsAt: now + 2 * HOUR,
    endsAt: now + 9 * HOUR,
    capacity: 24,
    minAge: 21,
    keyHour: usual,
    jobs: { door: 0, music: 15, introducer: 60 },
    exact: { latitude: 37.9702, longitude: 23.7295 },
    address: "Veikou 41, 3rd floor, Koukaki",
    areaLabel: "Koukaki",
  });
  db.entries.push({ id: host, bell: "Alex M.", floor: "3rd", hint: null, exit: null });
  const comes = (userId: string, plusOnes = 0, extra: Partial<EventRequest> = {}) =>
    c.ask(host, userId, "approved", { plusOnes, ago: 3 * DAY, extra });
  comes("u_zoe", 1, { guests: [friend(0, "Danai")] });
  key(host, "u_zoe", "coming", 1);
  comes("u_nikos", 2, { job: "door" });
  give(host, "u_nikos");
  key(host, "u_nikos", "coming", 1); // brings one friend fewer
  comes("u_yannis_v", 0, { job: "music" });
  key(host, "u_yannis_v", "coming");
  comes("u_vaggelis", 0, { job: "music" }); // two offers for one job
  comes("u_elena"); // silent
  comes("u_hari", 1); // silent, asked again
  key(host, "u_hari", null, 0, 25 * MIN);
  comes("u_ilias", 2, {
    guests: [
      friend(0, "Tomek", "keyUsed", "TQMEK4"),
      friend(1, "Eva", "keySent", "EVA777"),
      friend(2, "Io", "cant"),
      friend(3, "Stathis"),
    ],
  });
  invite("TQMEK4", host, "u_ilias", { kind: "plusOne", guestId: "g0", label: "Tomek", usedBy: ["u_tomek"] });
  invite("EVA777", host, "u_ilias", { kind: "plusOne", guestId: "g1", label: "Eva" });
  comes("u_tomek", 0, { byKey: true, invitedBy: { userId: "u_ilias", displayName: "Ilias" } });
  comes("u_kwame", 0, { byKey: true, invitedBy: { userId: ME, displayName: "Alex" } });
  key(host, "u_kwame", "coming");
  c.ask(host, "u_petros", "cancelled", { ago: 2 * DAY, extra: { left: true } });
  key(host, "u_petros", "cant");
  c.ask(host, "u_odysseas", "cancelled", { plusOnes: 1, ago: 2 * DAY, extra: { takenBack: true } });
  // How people knock, and whom they bring.
  c.ask(host, "u_jun", "pending", { ago: 9 * MIN, extra: { knock: [] } });
  c.ask(host, "u_bo", "pending", {
    ago: 20 * MIN,
    plusOnes: 2,
    extra: { knock: SHAVE_AND_A_HAIRCUT, guests: [friend(0, "Ada"), friend(1, "Finn")], guestsOldEnough: false },
  });
  c.ask(host, "u_despina", "pending", {
    message: "I know everyone's name after ten minutes.",
    ago: HOUR,
    plusOnes: 1,
    extra: { guests: [friend(0, "Lia")], guestsOldEnough: true, job: "introducer", seenAt: now - 50 * MIN },
  });
  c.ask(host, "u_long", "pending", {
    message: "We are six, we are punctual, and one of us can juggle.",
    ago: 2 * HOUR,
    plusOnes: 5,
    extra: {
      knock: LONGEST_KNOCK,
      guests: [
        friend(0, "Konstantinos-Alexandros"),
        friend(1, "Maria-Magdalini Papadopo"),
        friend(2, "Ελευθερία"),
        friend(3, "J"),
        friend(4, "Anna Anna Anna Anna Anna"),
      ],
    },
  });
  invite("KWAMEE", host, ME, { label: "Kwame", usedBy: ["u_kwame"] });
  invite("STQCKS", host, ME, { maxUses: 10, usedBy: [], label: "The whole choir, all of" });
  invite("NQTNQW", host, ME, { closed: true });
  // For tonight, and nobody can send anything yet.
  liftNote("Lift2demoHostKeys001", host);

  // Twelve come with four friends, nine are silent, five can't. While the list is
  // open the silent ones answer, one every six seconds.
  const heads = "e_host_heads";
  const mine = { category: "house", exact: { latitude: 37.9702, longitude: 23.7295 }, address: "Veikou 41, 3rd floor, Koukaki", areaLabel: "Koukaki", keyHour: usual } as const;
  c.addParty(heads, ME, {
    ...mine,
    title: "Soup for a Small Army",
    description: "Three pots, two ladles, bring a bowl.",
    coverUrl: photo("1504674900247-0877df9cc836"),
    startsAt: now + 3 * HOUR,
    endsAt: now + 9 * HOUR,
    capacity: 40,
  });
  CROWD_IDS.slice(0, 26).forEach((userId, i) => {
    const plusOnes = i < 4 || i === 14 ? 1 : 0;
    const cant = i >= 21;
    c.ask(heads, userId, cant ? "cancelled" : "approved", { plusOnes, ago: 3 * DAY, extra: cant ? { left: true } : {} });
    if (cant) key(heads, userId, "cant");
    else if (i < 12) key(heads, userId, "coming", plusOnes);
  });

  // Nobody said anything yet, and everybody did.
  for (const [id, title, answer] of [
    ["e_host_silent", "Silent Reading, Then Dancing", null],
    ["e_host_all", "Six Spoons, One Tiramisu", "coming"],
  ] as const) {
    c.addParty(id, ME, { ...mine, title, startsAt: now + 4 * HOUR, endsAt: now + 9 * HOUR, capacity: 12 });
    CROWD_IDS.slice(30, 36).forEach((userId, i) => {
      c.ask(id, userId, "approved", { plusOnes: i === 0 ? 1 : 0, ago: DAY });
      if (answer) key(id, userId, answer, i === 0 ? 1 : 0);
    });
  }

  // -- the door ---------------------------------------------------------------------------------
  const live = "e_host_live";
  db.doors.push({ id: live, people: ["u_nikos"], watching: { u_nikos: now - 18 * MIN } });
  ring(live, "u_sofia", 22 * MIN, { status: "in", takenBy: ME });
  ring(live, "u_babis", 9 * MIN, { count: 5, plusOnes: 0 }); // rang five times
  ring(live, "u_lefteris", 6 * MIN, { status: "taken", takenBy: "u_nikos" });
  ring(live, "u_ryan_c", 3 * MIN, { status: "taken", takenBy: ME, knock: [] });
  ring(live, "u_manos", MIN, { plusOnes: 2, knock: LONGEST_KNOCK });
  db.doorAlerts.push({ id: `${live}_u_lefteris`, eventId: live, userId: "u_lefteris", by: "u_nikos", at: now - 4 * MIN });

  // Jobs: Alex has the door right now and somebody knocks, has the music in ten minutes,
  // and is at a party where only one is left.
  for (const [id, hostId, title, startsAt, jobs] of [
    ["e_job_now", "u_maria", "Somebody Get the Door", now - 5 * MIN, { door: 0 }],
    ["e_job_soon", "u_nikos", "First Song Is Yours", now + 10 * MIN, { music: 0, introducer: 30 }],
  ] as const) {
    c.addParty(id, hostId, {
      title,
      category: "house",
      startsAt,
      endsAt: now + 9 * HOUR,
      status: startsAt < now ? "live" : "upcoming",
      capacity: 30,
      jobs,
      exact: { latitude: 37.9741, longitude: 23.7302 },
      address: id === "e_job_now" ? "Nikis 14, Syntagma" : "Nikis 16, Syntagma",
      areaLabel: "Syntagma",
    });
    c.ask(id, ME, "approved", { ago: DAY, checkedInAt: startsAt < now ? now - 4 * MIN : null, extra: { job: id === "e_job_now" ? "door" : "music" } });
    give(id, ME);
  }
  c.ask("e_job_now", "u_faye", "approved", { ago: DAY });
  ring("e_job_now", "u_faye", 40_000, { plusOnes: 1, knock: SHAVE_AND_A_HAIRCUT });

  // Alex stands on the street. At the first door Kwame watches, at the second nobody does,
  // and there is no name on the bell.
  for (const [id, hostId, title] of [
    ["e_door_live", "u_kwame", "Fourth Floor, No Lift"],
    ["e_door_silent", "u_petros", "Loud Music, Deaf Host"],
  ] as const) {
    c.addParty(id, hostId, {
      title,
      category: "house",
      startsAt: now - 40 * MIN,
      endsAt: now + 10 * HOUR,
      status: "live",
      capacity: 30,
      exact: { latitude: 37.9868, longitude: 23.7352 },
      address: id === "e_door_live" ? "Themistokleous 70, Exarcheia" : "Themistokleous 72, Exarcheia",
      areaLabel: "Exarcheia",
    });
    c.ask(id, ME, "approved", { ago: DAY, plusOnes: 1, extra: { knock: SHAVE_AND_A_HAIRCUT } });
  }
  db.entries.push({ id: "e_door_live", bell: "Papadakis", floor: "4th floor", hint: "The lift sticks, take the stairs", exit: "Green button, left wall" });
  db.doors.push({ id: "e_door_live", people: [], watching: { u_kwame: now + 8 * HOUR } });

  // -- kept simple: no photos, games, bell or knocks, and hardly a word about it -------------------
  for (const [id, hostId, title, off] of [
    ["e_simple_in", "u_sofia", "Just Wine on the Balcony", [...PARTY_EXTRAS]],
    ["e_simple_bell", "u_nikos", "Football, Then Food", ["wall", "games", "knock"]],
    ["e_host_simple", ME, "Coffee and Cards", [...PARTY_EXTRAS]],
  ] as const) {
    c.addParty(id, hostId, {
      title,
      category: id === "e_simple_bell" ? "bbq" : "house",
      startsAt: now - 30 * MIN,
      endsAt: now + 10 * HOUR,
      status: "live",
      capacity: 12,
      exact: { latitude: 37.9644, longitude: 23.7281 },
      address: "Falirou 21, Koukaki",
      areaLabel: "Koukaki",
      off: [...off],
    });
    if (hostId !== ME) c.ask(id, ME, "approved", { ago: 2 * DAY });
  }
  c.ask("e_host_simple", "u_zoe", "approved", { ago: 2 * DAY, checkedInAt: now - 12 * MIN });
  c.ask("e_host_simple", "u_petros", "approved", { ago: DAY });
  c.ask("e_host_simple", "u_elena", "pending", { ago: 2 * HOUR });

  // -- the neighbours ------------------------------------------------------------------------------
  liftNote("Lift2demoHostLive000", live, { closed: true });
  liftNote("Lift2demoHostLive001", live);
  for (const [kind, ago] of [["bit", 21 * MIN], ["far", 7 * MIN]] as const) {
    db.signals.push({
      id: `Lift2demoHostLive001_${signalSlot(now - ago)}`,
      token: "Lift2demoHostLive001",
      kind,
      at: now - ago,
    });
  }

  // -- the last three songs ----------------------------------------------------------------------------
  const end = "e_host_ending";
  c.addParty(end, ME, {
    title: "Kitchen Disco, Last Call",
    category: "house",
    coverUrl: photo("1470229722913-7c0e2dbbafd3"),
    startsAt: now - 70 * MIN,
    endsAt: now + 10 * HOUR,
    status: "live",
    capacity: 40,
    exact: { latitude: 37.9702, longitude: 23.7295 },
    address: "Veikou 41, 3rd floor, Koukaki",
    areaLabel: "Koukaki",
  });
  const dancers = ["u_emmy", "u_iris", "u_irida", "u_naomi", "u_jay", "u_fotis", "u_leo_g", "u_marcos", "u_eva_m", "u_alekos"];
  dancers.forEach((id, i) => c.join(end, id, { checkedInAt: i < 9 ? now - (60 - i) * MIN : null }));
  db.doors.push({ id: end, people: dancers.slice(0, 3), watching: {} });
  db.endings.push({
    id: end,
    songsLeft: 3,
    options: [
      { id: "s0", label: "Dancing Queen" },
      { id: "s1", label: "Ένα βράδυ που 'βρεχε" },
      { id: "s2", label: "That one song nobody knows the name of but everybody sings, the long version, yes!" .slice(0, 80) },
    ],
    line: "Last tram towards the sea is at 00:55. Taxis wait at the corner of Veikou and Dimitrakopoulou. Text me when you're home, all of you please.",
    tally: {},
    winnerId: null,
    startedAt: now - MIN,
  });
  // The first two voted before "Not yet". That ending was taken back, so they don't count.
  dancers.slice(0, 8).forEach((userId, i) =>
    db.songVotes.push({
      id: `${end}_${userId}`,
      eventId: end,
      userId,
      optionId: `s${[0, 0, 1, 0, 1, 2, 1, 1][i]}`,
      at: now - (i < 2 ? 9 * MIN : 50_000 - i * 1000),
    }),
  );
  liftNote("Lift2demoHostEnds001", end, { answer: "down", seenAt: now - 12 * MIN, mutedUntil: now + 15 * MIN });

  // Over long ago, and a night in which somebody used all six of the hour.
  liftNote("Lift2demoHostPast001", "e_house_past");
  const allSix = () => {
    liftNote("Lift2demoHostLast001", "e_host_last");
    for (let i = 0; i < 6; i++) {
      const at = now - i * 10 * MIN;
      db.signals.push({ id: `Lift2demoHostLast001_${signalSlot(at)}`, token: "Lift2demoHostLast001", kind: i % 2 ? "bit" : "far", at });
    }
  };

  // Ready to start (the guests vote by themselves), two left with as many for each, and the last song.
  for (const [id, title, songsLeft] of [
    ["e_host_late", "Nobody Is Leaving", null],
    ["e_host_tie", "One More, Everyone Says", 2],
    ["e_host_last", "Lights On in Five", 1],
  ] as const) {
    c.addParty(id, ME, {
      title,
      category: "house",
      startsAt: now - 3 * HOUR,
      endsAt: now + 9 * HOUR,
      status: "live",
      capacity: 40,
      exact: { latitude: 37.9702, longitude: 23.7295 },
      address: "Veikou 41, 3rd floor, Koukaki",
      areaLabel: "Koukaki",
    });
    const crowd = CROWD_IDS.slice(10, 24);
    crowd.forEach((userId, i) => c.join(id, userId, { checkedInAt: now - (150 - i) * MIN }));
    if (songsLeft === null) continue;
    const startedAt = now - 9 * MIN;
    db.endings.push({
      id,
      songsLeft,
      options: [
        { id: "s0", label: "Blue Monday" },
        { id: "s1", label: "Zorbas" },
      ],
      line: "Coats are in the bedroom.",
      tally: songsLeft === 1 ? { s0: 5, s1: 9 } : {},
      winnerId: songsLeft === 1 ? "s1" : null,
      startedAt,
    });
    if (songsLeft === 2)
      crowd.forEach((userId, i) => db.songVotes.push({ id: `${id}_${userId}`, eventId: id, userId, optionId: `s${i % 2}`, at: startedAt + i * 1000 }));
  }

  allSix();

  c.addParty("e_ending", "u_thaleia", {
    title: "Vinyl Until They Knock",
    category: "house",
    coverUrl: photo("1493225457124-a3eb161ffa5f"),
    startsAt: now - 75 * MIN,
    endsAt: now + 10 * HOUR,
    status: "live",
    capacity: 25,
    exact: { latitude: 37.9889, longitude: 23.7277 },
    address: "Kallidromiou 54, Exarcheia",
    areaLabel: "Exarcheia",
  });
  c.ask("e_ending", ME, "approved", { ago: DAY, checkedInAt: now - HOUR });
  c.join("e_ending", "u_grace_e", { checkedInAt: now - 50 * MIN });
  db.endings.push({
    id: "e_ending",
    songsLeft: 2,
    options: [
      { id: "s0", label: "Heroes" },
      { id: "s1", label: "This Must Be the Place" },
    ],
    line: null,
    tally: {},
    winnerId: null,
    startedAt: now - 6 * MIN,
  });
  db.songVotes.push({ id: "e_ending_u_grace_e", eventId: "e_ending", userId: "u_grace_e", optionId: "s1", at: now - 5 * MIN });
  // Written already, waiting for the morning.
  const { endsAt, timezone } = c.party("e_ending");
  db.farewells.push({
    id: `e_ending_${ME}`,
    eventId: "e_ending",
    userId: ME,
    note: "Your neighbour is right about the bass, and I danced anyway.",
    deliverAt: morningAfter(endsAt, timezone),
  });
  // Last night's, all sung.
  db.endings.push({
    id: "e_past_in",
    songsLeft: 0,
    options: [
      { id: "s0", label: "Purple Rain" },
      { id: "s1", label: "Misirlou" },
      { id: "s2", label: "Silence" },
    ],
    line: "Home safe, everyone.",
    tally: { s0: 11, s1: 14, s2: 1 },
    winnerId: "s1",
    startedAt: c.party("e_past_in").endsAt - 20 * MIN,
  });

  // -- the morning after ---------------------------------------------------------------------------------
  const morning = morningAfter(c.party("e_house_past").endsAt, "Europe/Athens");
  const notes: [string, string, boolean][] = [
    ["u_maria", "The balcony. The soup. All of it.", true],
    ["u_elena", "❤️", false],
    ["u_melina", "I met three people I want to see again and one I already have. Thank you for the introduction and for the blue lamp!", false],
    ["u_olga_k", "Ευχαριστώ για όλα!", false],
  ];
  notes.forEach(([userId, note, answered]) =>
    db.farewellNotes.push({
      id: `e_house_past_${userId}`,
      eventId: "e_house_past",
      userId,
      user: c.snap(userId),
      note,
      at: morning,
      answeredAt: answered ? morning + 2 * HOUR : null,
    }),
  );

  // Twelve at once, with the longest and a Greek one.
  const { endsAt: lateEnd } = c.party("e_host_notes");
  const twelve = ["Best soup of my life.", "🕺", "Σε ευχαριστώ, ήταν υπέροχα!", "I left my scarf and I regret nothing.", "You introduced me to Iris, and we talked on the stairs until the first metro. Thank you for the door, the soup and her.", "Same time next year?", "Thank you!", "Your neighbour can dance.", "I came alone and left with four numbers.", "That last song.", "Merci, merci, merci", "Sorry about the glass. I'll bring two."];
  CROWD_IDS.slice(10, 22).forEach((userId, i) => {
    c.join("e_host_notes", userId, { checkedInAt: lateEnd - 5 * HOUR });
    db.farewellNotes.push({
      id: `e_host_notes_${userId}`,
      eventId: "e_host_notes",
      userId,
      user: c.snap(userId),
      note: twelve[i]!,
      at: morningAfter(lateEnd, "Europe/Athens"),
      answeredAt: null,
    });
  });

  // -- on a locked phone ------------------------------------------------------------------------------------
  db.pings.push({ id: "u_ghost", tokens: [], parties: false, requests: false, messages: false });

  // -- in the inbox --------------------------------------------------------------------------------------------
  c.tell(ME, "stillComing", "Still coming?", "Dimitris is counting heads for Moonlight on the Roof. One tap is enough.", 20 * MIN, { eventId: "e_key_open" }, { imageUrl: c.party("e_key_open").coverUrl });
  c.tell(ME, "job", "You got the job", "You have the first music at Moonlight on the Roof. The time is on its page.", 5 * HOUR, { eventId: "e_key_open" }, { read: true, imageUrl: c.party("e_key_open").coverUrl });
  c.tell(ME, "guestNews", "Petros can't make it", "One spot is free again at Four Friends and a Stockpot.", 35 * MIN, { eventId: host, byId: "u_petros" }, { imageUrl: c.user("u_petros").avatarUrl });
  c.tell(ME, "doorAlert", "Someone else was at the door", "Nikos went down for Lefteris and found someone else.", 4 * MIN, { eventId: live, byId: "u_lefteris" }, { imageUrl: c.user("u_lefteris").avatarUrl });
  c.tell(ME, "farewellNotes", "4 people left you a note", "From Apartment 4B: Housewarming. Good morning!", 6 * DAY, { eventId: "e_house_past" }, { read: true, imageUrl: c.party("e_house_past").coverUrl });
}
