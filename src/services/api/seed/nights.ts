/** What a party leaves behind: photos, likes, comments, stories, polls. */
import { CROWD_IDS } from "./people";
import { CLIP, DAY, HOUR, ME, MIN, SHOTS, pick, type City } from "./city";

const CAPTIONS = [
  "golden hour didn't disappoint ✨",
  null,
  "the decks with a view",
  "found the dance floor",
  null,
  "nobody knows whose hat this is",
  "03:40, still going",
  null,
];

const REMARKS = [
  "Frame it 😍",
  "WHO took this",
  "I'm in the background eating olives",
  "Tag me!",
  "best night",
  "😂😂😂",
  "Please delete this 🙏",
  "The light!!",
  "Send me the original",
  "That's my jacket",
  "Απίθανο ❤️",
  "I have never seen this person before in my life",
];

export function addNights(c: City) {
  const roof = "e_rooftop_live";
  const all = CROWD_IDS;
  const guestsOf = (eventId: string) =>
    c.db.members.filter((m) => m.eventId === eventId && m.userId !== ME).map((m) => m.userId);
  const roofGuests = guestsOf(roof);

  // -- live wall: 5 photos with a story, then enough to scroll -------------------------
  c.addMedia("md1", roof, "u_sofia", { shot: SHOTS[0], aspectRatio: 0.8, caption: CAPTIONS[0], likedBy: ["u_maria", ...all.slice(0, 23)], at: c.now - 90 * MIN });
  c.addMedia("md2", roof, "u_nikos", { shot: SHOTS[1], aspectRatio: 1.33, caption: CAPTIONS[2], likedBy: [ME, "u_maria", ...all.slice(4, 33)], at: c.now - 80 * MIN });
  c.addMedia("md3", roof, ME, { shot: "1519671482749-fd09be7ccebf", aspectRatio: 1.5, likedBy: ["u_maria", ...all.slice(10, 21)], at: c.now - 60 * MIN });
  c.addMedia("md4", roof, "u_katerina", { shot: SHOTS[2], aspectRatio: 0.75, caption: CAPTIONS[3], likedBy: all.slice(0, 19), at: c.now - 30 * MIN });
  c.addMedia("md5", roof, "u_maria", { shot: SHOTS[3], aspectRatio: 1, caption: "cheers from the host 🍸", likedBy: [ME, ...all.slice(0, 44)], at: c.now - 20 * MIN });
  c.comment("md1", "u_maria", REMARKS[0], 70 * MIN);
  c.comment("md5", ME, "Host of the year, no contest", 15 * MIN);
  // Posted seconds ago: no likes, no comments.
  c.addMedia("md_fresh", roof, "u_ioli", { shot: SHOTS[20], aspectRatio: 1, at: c.now - 20_000 });
  c.addMedia("md_video", roof, "u_luna", { kind: "video", url: CLIP, shot: SHOTS[12], aspectRatio: 1.78, caption: "sound on 🔊", likedBy: all.slice(3, 9), at: c.now - 25 * MIN });
  for (let i = 0; i < 18; i++) {
    c.addMedia(`md_roof_${i}`, roof, pick(roofGuests, i * 3), {
      shot: pick(SHOTS, i + 5),
      aspectRatio: [0.75, 1, 1.33, 0.8, 1.5][i % 5],
      caption: pick(CAPTIONS, i),
      likedBy: all.slice(i, i + ((i * 7) % 30)),
      at: c.now - (95 - i * 4) * MIN,
    });
  }

  // -- last night's album: every extreme, then 60 more --------------------------------------
  const past = "e_past_in";
  const night = c.party(past).startsAt;
  const pastGuests = guestsOf(past);
  c.addMedia("md_viral", past, "u_artemis", { shot: SHOTS[11], aspectRatio: 1.2, caption: "the exact second the lights went out", likedBy: [ME, ...all.slice(0, 50)], likeCount: 12_480, at: night + 5 * HOUR });
  c.addMedia("md_talked", past, ME, { shot: SHOTS[24], aspectRatio: 1, caption: "discuss.", likedBy: [], at: night + 4 * HOUR });
  c.addMedia("md_liked", past, ME, { shot: SHOTS[32], aspectRatio: 1.33, likedBy: all.slice(0, 40), likeCount: 1_284, at: night + 3.5 * HOUR });
  c.addMedia("md_tall", past, "u_long", { shot: SHOTS[17], aspectRatio: 0.4, caption: "This caption is far too long for the space it has been given, which is exactly why it is here: to see where it stops, whether it wraps, and whether anybody can still read the end of it", at: night + 3 * HOUR });
  c.addMedia("md_wide", past, "u_eleni_gr", { shot: SHOTS[8], aspectRatio: 2.6, caption: "πανόραμα", likedBy: [ME], at: night + 3 * HOUR });
  c.addMedia("md_broken", past, "u_sam", { url: "https://images.unsplash.com/photo-missing-on-purpose", caption: "this photo no longer loads", at: night + HOUR });
  for (let i = 0; i < 75; i++) {
    c.comment("md_viral", pick(all, i * 5), pick(REMARKS, i * 7), 9 * HOUR - i * 6 * MIN);
  }
  for (let i = 0; i < 9; i++) c.comment("md_talked", pick(all, i + 11), pick(REMARKS, i), (9 - i) * 25 * MIN);
  c.comment("md_talked", "u_long", "I would like to add, for the record, that I was standing exactly there, that the cable was not mine, and that the lamp was already broken when I arrived. Three people can confirm it and one of them is the host.", 10 * MIN);
  c.comment("md_talked", ME, "case closed", 5 * MIN);
  for (let i = 0; i < 60; i++) {
    c.addMedia(`md_past_${i}`, past, i % 12 === 0 ? ME : pick(pastGuests, i * 3), {
      shot: pick(SHOTS, i * 5),
      kind: "photo",
      aspectRatio: [1, 0.75, 1.5, 1.33, 0.67][i % 5],
      caption: pick(CAPTIONS, i + 2),
      likedBy: all.slice(0, (i * 11) % 25),
      at: night + (i * 5 + 10) * MIN,
    });
  }

  // -- an album Alex can only look at: he is on the list of the next one ------------------------
  const swim = c.party("e_past_missed").startsAt;
  const swimmers = guestsOf("e_past_missed");
  for (let i = 0; i < 7; i++) {
    c.addMedia(`md_swim_${i}`, "e_past_missed", i ? pick(swimmers, i * 2) : "u_sofia", {
      shot: pick(SHOTS, i * 6 + 1),
      kind: i === 2 ? "video" : "photo",
      ...(i === 2 && { url: CLIP }),
      aspectRatio: [1.33, 0.75, 1.78, 1, 1.5, 0.67, 1][i],
      caption: i === 0 ? "nobody wanted to get out" : null,
      likedBy: all.slice(0, i * 2),
      at: swim + (i * 20 + 15) * MIN,
    });
  }

  // -- a small album. e_host_live and e_host_past_empty have none -------------------------------
  const home = c.party("e_house_past").startsAt;
  c.addMedia("md6", "e_house_past", "u_elena", { shot: SHOTS[4], aspectRatio: 1.33, caption: "4B forever", likedBy: ["u_maria", ME, ...all.slice(0, 12)], at: home + 3 * HOUR });
  c.addMedia("md7", "e_house_past", "u_petros", { shot: SHOTS[21], aspectRatio: 1, likedBy: all.slice(0, 7), at: home + 4 * HOUR });

  // -- stories: mine, one, many, seen, half seen, nearly over, expired, video ---------------------
  c.addStory(ME, { shot: SHOTS[33], ago: 5 * HOUR, viewedBy: ["u_maria", "u_nikos", "u_zoe", ...all.slice(0, 20)] });
  c.addStory(ME, { shot: SHOTS[35], ago: 3 * MIN, eventId: "e_house_next" });
  c.addStory("u_maria", { shot: SHOTS[0], ago: 4 * HOUR, eventId: roof });
  c.addStory("u_nikos", { shot: SHOTS[5], ago: 2 * HOUR, eventId: roof, viewedBy: [ME] });
  for (let i = 0; i < 12; i++) {
    c.addStory("u_zoe", { shot: pick(SHOTS, i * 4 + 5), ago: 13 * HOUR - i * HOUR, viewedBy: i < 5 ? [ME] : [] });
  }
  c.addStory("u_sofia", { shot: "1530549387789-4c1017266635", ago: 6 * HOUR, eventId: "e_pool_sat" });
  c.addStory("u_long", { shot: SHOTS[17], ago: 7 * HOUR, eventId: "e_long" });
  c.addStory("u_thodoris", { shot: SHOTS[19], ago: 8 * HOUR });
  c.addStory("u_aris", { shot: "1485872299829-c673f5194813", ago: 9 * HOUR, eventId: "e_cancelled_in" });
  c.addStory("u_ryan_c", { url: "https://images.unsplash.com/photo-missing-on-purpose", ago: 10 * HOUR }); // never loads
  c.addStory("u_luna", { url: CLIP, ago: HOUR, kind: "video" });
  c.addStory("u_petros", { shot: SHOTS[25], ago: DAY - 4 * MIN }); // disappears in 4 minutes
  c.addStory("u_giannis", { shot: SHOTS[25], ago: DAY + HOUR }); // expired: must not show

  // -- announcements and polls on the live rooftop. e_host_live has none ----------------------------
  c.announce(roof, "Elevator code 2580 · 5th floor. Aperol station by the second fridge 🍹", 3 * HOUR, true);
  c.announce(roof, "Last tram towards Voula is at 00:55. If you need it, leave by 00:40 🚋", 100 * MIN, true);
  c.announce(roof, "Doors are open. Ring MARIA K. twice.", 2 * HOUR);
  c.announce(roof, "House rules, so I only say this once: shoes stay on because of the glass on the east side, the ladder is not for climbing, the plants are older than most of us, water is free and by the door, and if you need a quiet place the bedroom on the left is open and nobody will ask you why.", 95 * MIN);
  c.announce(roof, "Found: one silver earring, tiny moon. It's in the fruit bowl.", 50 * MIN);
  c.announce(roof, "Live sax set at sunset — grab a spot at the west rail 🎷", 30 * MIN);
  c.announce(roof, "🎂 It's Lydia's birthday in ten minutes. Act normal.", 6 * MIN);

  c.addPoll(roof, "u_maria", "What's the 01:00 vibe?", ["Keep the disco going 🪩", "Switch to house 🏠", "Greek hour 🇬🇷"], [all.slice(0, 14), all.slice(14, 23), all.slice(23, 34)], HOUR, c.now + 2 * HOUR);
  c.addPoll(roof, "u_maria", "One more round of toast?", ["Yes", "Obviously yes"], [[ME, "u_nikos"], all.slice(0, 27)], 85 * MIN);
  c.addPoll(roof, "u_maria", "Who should play next?", ["Nikos", "Luna", "Whoever has the aux and a questionable amount of confidence", "Babis", "Nobody, silence is also music", "Vote again in an hour"], [], 5 * MIN);
  c.addPoll(roof, "u_maria", "Balcony door open or closed?", ["Open", "Closed"], [all.slice(0, 31), [all[31]]], 110 * MIN, c.now - 20 * MIN);

  // -- the busy basement next door, seen from outside
  c.announce("e_live_full", "One in, one out. Be patient, be nice to Orestis.", 40 * MIN, true);

}
