/** What guests say about hosts, and who shows up. Counted numbers, as the server writes them. */
import type { HostScore } from "@/types/models";
import { DAY, HOUR, ME, type City } from "./city";

const score = (again: number, of: number, [safe, warm, music, people, described]: number[]): HostScore => ({
  again,
  of,
  liked: { safe: safe!, warm: warm!, music: music!, people: people!, described: described! },
});

export function addReviews(city: City) {
  const { db, now } = city;
  const host = (id: string, value: HostScore) => (city.user(id).hostScore = value);
  // Loved, by many and by thousands, and mine.
  host("u_maria", score(79, 87, [61, 48, 70, 22, 30]));
  host("u_nikos", score(81, 102, [20, 33, 88, 41, 12]));
  host("u_long", score(1180, 1204, [900, 1000, 1100, 310, 702]));
  host(ME, score(37, 41, [30, 35, 9, 20, 11]));
  // Just enough voices to show, and nothing that many agree on.
  host("u_ryan_c", score(3, 5, [1, 1, 1, 1, 1]));
  // Most wouldn't come again. Guests should know that.
  host("u_luna", score(4, 19, [2, 3, 1, 5, 1]));
  // Everybody else has too few voices, or none: "New host", or how often they hosted.

  // Courtyard Disco last night is open. One I answered, one is too late, one is a friend's.
  const last = (id: string, hostId: string, title: string, days: number) => {
    const startsAt = now - days * DAY;
    city.addParty(id, hostId, {
      title,
      description: "Over, and the neighbours are still friends.",
      category: "house",
      startsAt,
      endsAt: startsAt + 5 * HOUR,
      status: "ended",
      capacity: 20,
      exact: { latitude: 37.9838, longitude: 23.7275 },
      address: "Athinas 12",
      areaLabel: "Psyrri",
    });
    city.ask(id, ME, "approved", { ago: (days + 2) * DAY, checkedInAt: startsAt + HOUR });
  };
  last("e_past_said", "u_giannis", "Grill Till We Drop", 2);
  last("e_past_late", "u_luna", "Open Format Friday", 7);
  last("e_past_friend", "u_petros", "Catan World Cup", 2);
  db.reviews.push({ id: `e_past_said_${ME}`, eventId: "e_past_said", userId: ME, again: "yes", good: ["warm", "music"], at: now - DAY });

  // Nights from before the demo city: always there, half of the time, and too few to say anything.
  // Petros and Eleni are at the top of Alex' longest list, where somebody trying it looks first.
  db.records.push({ id: "u_petros", came: 8, of: 8 }, { id: "u_eleni_gr", came: 3, of: 9 });
  db.records.push({ id: "u_jay", came: 6, of: 6 }, { id: "u_emmy", came: 1, of: 4 }, { id: "u_kim", came: 2, of: 2 });
}
