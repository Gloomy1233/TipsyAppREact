/**
 * Brings data written before the new security rules in line with them.
 * Run by firebase/repair.mjs, by hand, once. Not a Cloud Function.
 *
 * Running it again changes nothing: every part looks for what is still wrong.
 */
import { randomInt } from "node:crypto";
import { FieldValue, type DocumentData, type Firestore } from "firebase-admin/firestore";
import { recountHosted, refreshGuestPreview } from "./logic";
import { searchKeys } from "./search";

interface Point {
  latitude: number;
  longitude: number;
}

const METERS_PER_DEGREE = 111_320;
const toRad = (degrees: number) => (degrees * Math.PI) / 180;
const random = () => randomInt(2 ** 32) / 2 ** 32;

const isPoint = <T>(p: T): p is T & Point =>
  Number.isFinite((p as Point | null)?.latitude) && Number.isFinite((p as Point | null)?.longitude);

/** The old points lie at exactly 45% of the radius, in a direction that follows from the party's id. */
export function givesAddressAway(exact: Point, approx: Point & { radiusM: number }): boolean {
  const north = approx.latitude - exact.latitude;
  const east = (approx.longitude - exact.longitude) * Math.cos(toRad(exact.latitude));
  const meters = Math.hypot(north, east) * METERS_PER_DEGREE;
  return Math.abs(meters - approx.radiusM * 0.45) < 0.01;
}

/** The same as approximateLocation in src/utils/geo.ts. */
function newPoint(exact: Point, radiusM: number): Point {
  const angle = random() * 2 * Math.PI;
  const distance = (Math.sqrt(random()) * radiusM * 0.8) / METERS_PER_DEGREE;
  return {
    latitude: exact.latitude + Math.sin(angle) * distance,
    longitude: exact.longitude + (Math.cos(angle) * distance) / Math.cos(toRad(exact.latitude)),
  };
}

const DETAILS = { description: "", rules: [], playlistUrl: null, dressCode: null };
const hasDetails = (event: DocumentData) =>
  Object.keys(DETAILS).some((key) => (Array.isArray(event[key]) ? event[key].length > 0 : !!event[key]));

export interface Report {
  /** Parties whose public map point gave the address away. */
  points: string[];
  /** Private parties that showed their plan to everyone. */
  details: string[];
  /** People whose name wasn't reserved. */
  handles: string[];
  /** People who couldn't be found by name yet. */
  search: string[];
  /** Profiles that still hold a push token or a position, where everyone can read them. */
  exposed: string[];
  /** Needs a person: two accounts with one name. */
  handlesTaken: string[];
  /** Needs a person: a direct chat that isn't between the two people its id names. */
  chats: string[];
  /** Needs a person: documents too broken to repair. */
  broken: string[];
}

export async function repair(db: Firestore, write: boolean): Promise<Report> {
  const report: Report = {
    points: [],
    details: [],
    handles: [],
    search: [],
    exposed: [],
    handlesTaken: [],
    chats: [],
    broken: [],
  };

  const events = await db.collection("events").get();
  for (const doc of events.docs) {
    const event = doc.data();
    const location = (await doc.ref.collection("private").doc("location").get()).data();
    const approx: DocumentData | undefined = event.location?.approx;
    const exact: unknown = location?.exact;
    if (!isPoint(approx) || !isPoint(exact)) {
      report.broken.push(doc.ref.path);
      continue;
    }
    const radiusM = Number(approx.radiusM) || 600;
    const batch = db.batch();
    const change: DocumentData = {};

    if (givesAddressAway(exact, { ...approx, radiusM })) {
      report.points.push(doc.id);
      change["location.approx"] = { ...approx, ...newPoint(exact, radiusM), radiusM };
    }
    if (event.visibility === "private" && hasDetails(event)) {
      report.details.push(doc.id);
      batch.set(doc.ref.collection("private").doc("details"), {
        description: event.description ?? "",
        rules: event.rules ?? [],
        playlistUrl: event.playlistUrl ?? null,
        dressCode: event.dressCode ?? null,
      });
      Object.assign(change, DETAILS);
    }
    if (!write) continue;
    if (Object.keys(change).length > 0) await batch.update(doc.ref, change).commit();
    await refreshGuestPreview(db, doc.id);
  }

  const users = await db.collection("users").get();
  for (const doc of users.docs) {
    const { handle, displayName, ...user } = doc.data();
    if (typeof handle !== "string" || !handle || handle.includes("/")) {
      report.broken.push(doc.ref.path);
      continue;
    }
    const ref = db.doc(`handles/${handle}`);
    const owner = (await ref.get()).data()?.userId;
    if (!owner) {
      report.handles.push(handle);
      if (write) await ref.create({ userId: doc.id, createdAt: FieldValue.serverTimestamp() });
    } else if (owner !== doc.id) {
      report.handlesTaken.push(`${handle}: ${owner} has it, ${doc.id} uses it too`);
    }
    const fix: DocumentData = {};
    const keys = searchKeys(displayName, handle);
    if (JSON.stringify(user.searchKeys) !== JSON.stringify(keys)) {
      report.search.push(doc.id);
      fix.searchKeys = keys;
    }
    if (user.fcmTokens != null || user.lastLocation != null) {
      report.exposed.push(doc.id);
      fix.fcmTokens = FieldValue.delete();
      fix.lastLocation = FieldValue.delete();
    }
    if (!write) continue;
    if (Object.keys(fix).length > 0) await doc.ref.update(fix);
    await recountHosted(db, doc.id);
  }

  const direct = await db.collection("chats").where("type", "==", "dm").get();
  for (const doc of direct.docs) {
    const people = [...(doc.data().participantIds ?? [])].sort();
    if (people.length !== 2 || doc.id !== `dm_${people[0]}_${people[1]}`) report.chats.push(doc.id);
  }
  return report;
}
