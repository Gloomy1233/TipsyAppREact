/** Friendships and the inbox. */
import { CROWD_IDS } from "./people";
import { DAY, HOUR, ME, MIN, face, photo, type City } from "./city";

export function addSocial(c: City) {
  // -- friends (18), waiting for Alex (7), waiting for them (3) ------------------------
  ["u_maria", "u_nikos", "u_zoe", "u_petros", "u_long", "u_thodoris", ...CROWD_IDS.slice(0, 12)].forEach(
    (id, i) => c.befriend(i % 2 ? ME : id, i % 2 ? id : ME, "accepted", (20 + i) * DAY),
  );
  ["u_elena", "u_dimitris", "u_kim", "u_eleni_gr", ...CROWD_IDS.slice(12, 15)].forEach((id, i) =>
    c.befriend(id, ME, "pending", (i + 1) * 9 * HOUR),
  );
  ["u_katerina", "u_luna", CROWD_IDS[20]].forEach((id, i) => c.befriend(ME, id, "pending", (i + 1) * DAY));
  // Sofia and Giannis are strangers. Friends of friends:
  c.befriend("u_maria", "u_sofia", "accepted", 90 * DAY);
  c.befriend("u_maria", "u_nikos", "accepted", 80 * DAY);
  c.befriend("u_nikos", "u_luna", "accepted", 70 * DAY);

  // -- Alex's inbox: one of every kind, 13 unread ---------------------------------------
  const cover = (id: string) => ({ imageUrl: c.party(id).coverUrl });
  // As the real backend does: a like shows the photo it is about, not who liked it.
  const shot = (id: string) => ({ imageUrl: c.db.media.find((m) => m.id === id)?.thumbUrl ?? null });
  const from = (id: string) => ({ imageUrl: c.user(id).avatarUrl });
  c.tell(ME, "newRequest", "New join request", "Jay Mensah wants to join Afterwork Sundowner.", 3 * MIN, { eventId: "e_host_live", requestId: "e_host_live_u_jay" }, from("u_jay"));
  c.tell(ME, "newRequest", "New join request", "Petros Georgiou wants to join Alex's Birthday: The Big One.", 4 * MIN, { eventId: "e_host_busy", requestId: "e_host_busy_u_petros" }, from("u_petros"));
  c.tell(ME, "announcement", "📢 Golden Hour Rooftop Sessions", "🎂 It's Lydia's birthday in ten minutes. Act normal.", 6 * MIN, { eventId: "e_rooftop_live" }, cover("e_rooftop_live"));
  c.tell(ME, "message", "Kim Holm", "Hi! Is it weird if I come alone?", 14 * MIN, { chatId: "c_dm_kim" });
  c.tell(ME, "mediaComment", "Konstantinos-Alexandros Papadimitrakopoulos-Hatzigiannakis commented", "I would like to add, for the record, that I was standing exactly there, that the cable was not mine, and that the lamp was already broken when I arrived.", 10 * MIN, { mediaId: "md_talked", eventId: "e_past_in" }, shot("md_talked"));
  c.tell(ME, "eventReminder", "Starts in 95 minutes ⏰", "Courtyard Vinyl & Vermouth. The address is unlocked.", 25 * MIN, { eventId: "e_soon_in" }, cover("e_soon_in"));
  c.tell(ME, "hostedAgain", "Artemis is hosting again", "You were at Kypseli Courtyard Disco, so you hear it first: Kypseli Courtyard Disco, Round Two. Its guests can see your album too.", 90 * MIN, { eventId: "e_again_out" }, { ...cover("e_again_out"), read: true });
  c.tell(ME, "eventLive", "Golden Hour Rooftop Sessions is live 🎉", "The rooftop is officially open.", 2 * HOUR, { eventId: "e_rooftop_live" }, cover("e_rooftop_live"));
  c.tell(ME, "requestRejected", "Request declined", "The host couldn't fit you into Saronic Sunset Sail & Swim this time.", 2.2 * HOUR, { eventId: "e_boat_sat" }, cover("e_boat_sat"));
  c.tell(ME, "newRequest", "New join request", "Elena Vasili wants to join Neon Nights: Balcony Edition (+1).", 3 * HOUR, { eventId: "e_house_next", requestId: "e_house_next_u_elena" }, from("u_elena"));
  c.tell(ME, "eventCancelled", "Event cancelled", "Storm-Watching on the Terrace was cancelled by the host.", 7 * HOUR, { eventId: "e_cancelled_in" }, cover("e_cancelled_in"));
  c.tell(ME, "friendRequest", "Friend request", "Elena Vasili wants to be friends.", 9 * HOUR, { userId: "u_elena" }, from("u_elena"));
  c.tell(ME, "requestApproved", "You're in! 🎊", "Your request for VOLT: Warehouse Techno Night was approved. Address unlocked.", 21 * HOUR, { eventId: "e_techno_wh" }, cover("e_techno_wh"));
  c.tell(ME, "mention", "Melina mentioned you", "“@alexp please tell them about the lamp”", 22 * HOUR, { chatId: "c_event_e_past_in" }, from("u_melina"));
  const read = (id: string) => ({ ...from(id), read: true });
  c.tell(ME, "mediaLike", "Maria Katsarou liked your photo", "Your event memory is getting love.", 50 * MIN, { mediaId: "md3", eventId: "e_rooftop_live" }, { ...shot("md3"), read: true });
  c.tell(ME, "eventUpdated", "Details changed", "Courtyard Vinyl & Vermouth now starts 30 minutes later.", 26 * HOUR, { eventId: "e_soon_in" }, { ...cover("e_soon_in"), read: true });
  c.tell(ME, "nearbyEvent", "New party near you 📍", "Vinyl Picnic at Philopappou, 1.2 km away.", 2 * DAY, { eventId: "e_open_air" }, { ...cover("e_open_air"), read: true });
  c.tell(ME, "newFollower", "New follower", "DJ Luna 🌙 started following you.", 3 * DAY, { userId: "u_luna" }, read("u_luna"));
  c.tell(ME, "friendAccepted", "Friend request accepted", "You and Zoe Manou are now friends.", 20 * DAY, { userId: "u_zoe" }, read("u_zoe"));
  CROWD_IDS.slice(0, 12).forEach((id, i) =>
    c.tell(ME, "mediaLike", `${c.user(id).displayName} liked your photo`, "Your event memory is getting love.", (30 + i * 9) * HOUR, { mediaId: "md_liked", eventId: "e_past_in" }, { ...shot("md_liked"), read: true }),
  );

  // -- other accounts worth signing in as. `newbie` has nothing on purpose ---------------------
  c.tell("u_maria", "newRequest", "New join request", "Yannis Violaris wants to join Golden Hour Rooftop Sessions.", 16 * MIN, { eventId: "e_rooftop_live", requestId: "e_rooftop_live_u_yannis_v" }, { imageUrl: face(55) });
  c.tell("u_sofia", "newRequest", "New join request", "Alex Papadopoulos wants to join Splash! Saturday Pool Party (+1).", 5 * HOUR, { eventId: "e_pool_sat", requestId: "e_pool_sat_u_me" }, { imageUrl: face(12) });
  c.tell("u_nikos", "nearbyEvent", "New party near you 📍", "Basement Session 09 is on tonight.", 4 * HOUR, { eventId: "e_live_full" }, { imageUrl: photo("1574391884720-bbc3740c59d1", 400) });
}
