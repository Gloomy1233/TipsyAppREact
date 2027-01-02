/**
 * The demo city: a full copy of the app's data in which every state of every
 * feature can be opened by hand. Times are relative to `now`, so there is
 * always a party live, one about to start and one that ended last night.
 *
 * Add the cases of a new feature here, list them in docs/renewal/DEMO.md, and
 * run `npm run demo:check`.
 */
import { City, syncCounts, type DemoDb } from "./city";
import { addGames } from "./games";
import { addGuests } from "./guests";
import { addKeys } from "./keys";
import { addMeetings } from "./meet";
import { addNights } from "./nights";
import { addParties } from "./parties";
import { addPeople } from "./people";
import { addReviews } from "./reviews";
import { addSocial } from "./social";
import { addTalk } from "./talk";

export { DEMO_USER_ID, HALFWAY_USER_ID, NOTHING_EXTRA, cameTo, syncCounts, type DemoDb } from "./city";

/** Raise this when the seed changes, so installed copies are rebuilt. */
export const SEED_VERSION = 24;

export function buildDemoCity(now: number = Date.now()): DemoDb {
  const city = new City(now);
  addPeople(city);
  addParties(city);
  addGuests(city);
  addTalk(city);
  addNights(city);
  addSocial(city);
  addKeys(city);
  addGames(city);
  addMeetings(city);
  addReviews(city);
  syncCounts(city.db);
  return city.db;
}
