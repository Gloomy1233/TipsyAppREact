/** Chats: a silent one, a short one, a very long one, and every message kind. */
import { CROWD_IDS } from "./people";
import { DAY, HOUR, ME, MIN, SHOTS, photo, pick, type City } from "./city";

const CHATTER = [
  "Who has the aux?",
  "This song again 😭",
  "Found a blue jacket by the stairs, whose is it?",
  "There are olives in the kitchen, go go go",
  "Is anyone sharing a taxi towards Kypseli later?",
  "best crowd in months honestly",
  "Can someone let me in, the buzzer is broken",
  "Coming down!",
  "The neighbour just joined. He brought raki.",
  "Lost: one earring, silver, tiny moon",
  "FOUND IT",
  "who is the person in the yellow shirt, we need to be friends",
  "that's me 👋",
  "We're on the left side of the balcony",
  "Water is in the second fridge, please drink some",
  "Somebody dance with Babis, he's asking everyone",
  "Photos are going up on the wall 📸",
  "I'm leaving, thank you for having me ❤️",
  "Text when you're home",
  "Home ✅",
];

const EVERYONE = (emoji: string[], people: string[]) =>
  Object.fromEntries(emoji.map((e, i) => [e, people.slice(0, people.length - i * 2)]));

export function addTalk(c: City) {
  // -- live rooftop: announcement, system lines, photo, reply, reactions, 3 unread
  const roof = "c_event_e_rooftop_live";
  c.say(roof, "u_maria", "Doors are open people! Elevator code is 2580, 5th floor 🚪", 3 * HOUR, { type: "announcement" });
  c.say(roof, "u_sofia", "Sofia joined the party", 2.6 * HOUR, { type: "system" });
  c.say(roof, "u_sofia", "omw with 2 friends, save us sunbeds 🙏", 2.5 * HOUR);
  const warm = c.say(roof, "u_nikos", "Sound system is warm. Opening with some slow disco 🎚️", 2 * HOUR, {
    reactions: { "🔥": ["u_maria", "u_sofia", ME] },
  });
  c.say(roof, ME, "That sunset view already 😍 heading up in 10", 100 * MIN);
  c.say(roof, "u_elena", "", 90 * MIN, {
    type: "image",
    mediaUrl: photo(SHOTS[23], 700),
    mediaAspectRatio: 1.4,
    reactions: { "😍": CROWD_IDS.slice(0, 12) },
  });
  c.say(roof, "u_long", "If anyone hears a hum from the left speaker, that is a ground loop and not a feature. I have a cable in my bag, I always have a cable in my bag, but I need someone tall to hold the lamp while I crawl behind the bar. Volunteers will be paid in olives.", 75 * MIN);
  c.say(roof, "u_maria", "Aperol station restocked, second fridge on the left 🍹", HOUR);
  c.say(roof, "u_ghost", "slow disco was the right call", 40 * MIN, {
    replyTo: { messageId: warm.id, text: warm.text, senderName: "Nikos Vlahos" },
  });
  c.say(roof, "u_eleni_gr", "Ανεβαίνω! 🌇", 12 * MIN);
  c.say(roof, "u_katerina", "The sax guy is BACK 🎷", 4 * MIN, {
    reactions: { "🎉": ["u_maria"], "😂": ["u_sofia", "u_nikos"] },
  });
  c.chat(roof).unread = { [ME]: 3 };
  c.chat(roof).readAt = { u_maria: c.now - 90 * MIN, u_sofia: c.now - 95 * MIN };

  // -- last night's party: 260 messages over a week, 128 unread
  const past = "c_event_e_past_in";
  const guests = c.chat(past).participantIds.filter((id) => id !== ME);
  for (let i = 0; i < 260; i++) {
    const ago = 5 * HOUR + (259 - i) * 38 * MIN;
    c.say(past, i % 17 === 5 ? ME : pick(guests, i * 7), pick(CHATTER, i * 3), ago);
  }
  c.chat(past).unread = { [ME]: 128 };

  // -- the party Alex hosts next
  const neon = "c_event_e_house_next";
  c.say(neon, ME, "Team! Blacklights arrived today. This balcony is about to glow 💜", 5 * HOUR);
  c.say(neon, "u_maria", "I can co-host the door for the first hour", 4 * HOUR);
  c.say(neon, "u_zoe", "Do we have enough UV paint for 30 people though 😅", 3 * HOUR);

  c.say(neon, "u_maria", "💜💜", 2.9 * HOUR);

  c.chat(neon).readAt = { u_maria: c.now - 4 * HOUR, u_zoe: c.now - 3 * HOUR };

  // -- a cancelled party still has its chat, muted by Alex
  const storm = "c_event_e_cancelled_in";
  c.say(storm, "u_aris", "Forecast says 90 km/h on the terrace. I'm calling it, sorry everyone 🌩️", 7 * HOUR, { type: "announcement" });
  c.say(storm, "u_melina", "Right decision ❤️", 6.5 * HOUR);
  c.chat(storm).mutedBy = [ME];

  c.say("c_event_e_techno_wh", "u_nikos", "Set times go up here on the day. Not before. Don't ask.", 9 * HOUR);
  // e_soon_in, e_afterparty, e_host_empty and others have a chat nobody wrote in yet.

  // -- direct messages ----------------------------------------------------------------
  // `readAt` is what turns the ticks blue.
  c.addDm("c_dm_maria", ME, "u_maria", { unread: { [ME]: 1 }, readAt: { u_maria: c.now - 40 * MIN } });
  c.say("c_dm_maria", ME, "Tonight is going to be a movie. Need me to bring anything?", HOUR);
  c.say("c_dm_maria", "u_maria", "Bring your camera tonight, the light is going to be unreal", 40 * MIN);

  c.addDm("c_dm_nikos", ME, "u_nikos", { readAt: { u_nikos: c.now - 10 * HOUR } });
  c.say("c_dm_nikos", ME, "Yo! Am I approved for VOLT? Asking for my whole personality", 11 * HOUR);
  c.say("c_dm_nikos", "u_nikos", "You're on the list for VOLT ✅ doors 23:00", 10 * HOUR, {
    reactions: { "🙌": [ME] },
  });

  // Two weeks of history: photos in both shapes, a caption, replies, all reactions, a link.
  c.addDm("c_dm_zoe", ME, "u_zoe", { readAt: { u_zoe: c.now - 8.5 * HOUR } });
  for (let i = 0; i < 70; i++) {
    c.say("c_dm_zoe", i % 3 === 0 ? ME : "u_zoe", pick(CHATTER, i * 5 + 2), DAY + (69 - i) * 4.6 * HOUR);
  }
  c.say("c_dm_zoe", "u_zoe", "", 9 * HOUR, { type: "image", mediaUrl: photo(SHOTS[16], 700), mediaAspectRatio: 0.7 });
  const pic = c.say("c_dm_zoe", ME, "us, basically", 8.8 * HOUR, { type: "image", mediaUrl: photo(SHOTS[7], 700), mediaAspectRatio: 1.8 });
  c.say("c_dm_zoe", "u_zoe", "I'm framing this", 8.7 * HOUR, {
    replyTo: { messageId: pic.id, text: "📷 Photo", senderName: "Alex Papadopoulos" },
    reactions: EVERYONE(["🔥", "🎉", "😍", "🤩", "🍻", "💜", "😂", "🙌"], [ME, "u_zoe"]),
  });
  c.say("c_dm_zoe", "u_zoe", "https://open.spotify.com/playlist/37i9dQZF1DX1MUPbVKMgJE this for Friday", 8.5 * HOUR);

  // Sent, never read.
  c.addDm("c_dm_sofia", ME, "u_sofia");
  c.say("c_dm_sofia", ME, "Hey Sofia! Any news about Saturday? 🏊", 2 * HOUR);
  // Someone who is always typing. The time is far ahead, so it never runs out.
  c.addDm("c_dm_katerina", ME, "u_katerina", { typing: { u_katerina: c.now + 30 * DAY } });
  c.say("c_dm_katerina", "u_katerina", "So about the salsa lesson…", 3.2 * HOUR);
  // Opened, nothing written yet.
  c.addDm("c_dm_petros", ME, "u_petros");
  // No photo, long name, only emoji, and a stranger.
  c.addDm("c_dm_kim", "u_kim", ME, { unread: { [ME]: 1 } });
  c.say("c_dm_kim", "u_kim", "Hi! Is it weird if I come alone?", 14 * MIN);
  c.addDm("c_dm_long", ME, "u_long", { unread: { [ME]: 12 } });
  for (let i = 0; i < 12; i++) {
    c.say("c_dm_long", "u_long", pick(CHATTER, i + 4), DAY + (12 - i) * MIN);
  }
  c.addDm("c_dm_dimitris", ME, "u_dimitris");
  c.say("c_dm_dimitris", "u_dimitris", "⛵⛵⛵", 6 * DAY);
  c.say("c_dm_dimitris", ME, "🌊", 6 * DAY - 5 * MIN, { reactions: { "😂": ["u_dimitris"] } });
}
