/** Pings: Expo's push service, and one at a time to a host whose list fills up. */
import {
  FieldValue,
  Timestamp,
  type DocumentData,
  type Firestore,
} from "firebase-admin/firestore";
import { dayAndArea, hostsOf, isOver, millis, MINUTE, type Ping, type Push } from "./core";
import { wanted } from "./news";

const EXPO = "https://exp.host/--/api/v2/push/send";
const GAP = 15 * MINUTE;

interface Ticket {
  status: "ok" | "error";
  message?: string;
  details?: { error?: string };
}

/**
 * Tokens and switches live in the owner-only `users/{id}/private/push`.
 * A ping that fails is told to `failed` and never stops what it was about.
 */
export const expoPush =
  (db: Firestore, failed: (error: unknown) => void, send: typeof fetch = fetch): Push =>
  async ({ userId, kind, title, body, type, data }: Ping) => {
    try {
      const [user, device] = await db.getAll(
        db.doc(`users/${userId}`),
        db.doc(`users/${userId}/private/push`),
      );
      const push = device.data();
      const tokens: string[] = push?.tokens ?? [];
      if (tokens.length === 0 || push?.[kind] === false) return;
      if (type && !wanted(type, user.data()?.settings?.quiet)) return;

      const res = await send(EXPO, {
        method: "POST",
        headers: { accept: "application/json", "content-type": "application/json" },
        body: JSON.stringify(
          tokens.map((to) => ({
            to,
            title,
            body,
            data: { ...data, ...(type ? { type } : {}) },
            sound: "default",
            priority: "high",
            channelId: "default",
          })),
        ),
      });
      if (!res.ok) throw new Error(`Expo push answered ${res.status}`);
      const tickets = ((await res.json()) as { data?: Ticket[] }).data ?? [];
      const gone = tokens.filter((_, i) => tickets[i]?.details?.error === "DeviceNotRegistered");
      if (gone.length > 0) await device.ref.update({ tokens: FieldValue.arrayRemove(...gone) });
      const other = tickets.find((t) => t.status === "error" && t.details?.error !== "DeviceNotRegistered");
      if (other) throw new Error(`Expo push refused: ${other.message}`);
    } catch (e) {
      failed(e);
    }
  };

const pingHosts = (push: Push, eventId: string, event: DocumentData, title: string) =>
  Promise.all(
    hostsOf(event).map((userId) =>
      push({
        userId,
        kind: "requests",
        type: "newRequest",
        title,
        body: dayAndArea(event),
        data: { eventId },
      }),
    ),
  );

/** The first request pings at once. Those within 15 minutes wait for `pingWaiting`. */
export async function pingRequest(
  db: Firestore,
  push: Push,
  eventId: string,
  event: DocumentData,
  now = Date.now(),
): Promise<void> {
  const ref = db.doc(`pings/${eventId}`);
  const atOnce = await db.runTransaction(async (tx) => {
    const last = (await tx.get(ref)).data();
    const free = millis(last?.lastAt) + GAP;
    if (free > now) {
      if (!last?.dueAt) tx.update(ref, { dueAt: Timestamp.fromMillis(free) });
      return false;
    }
    tx.set(ref, { eventId, lastAt: Timestamp.fromMillis(now), dueAt: null });
    return true;
  });
  if (atOnce) await pingHosts(push, eventId, event, "Someone wants to come");
}

/** "5 people are waiting." Part of the job that runs every 5 minutes. */
export async function pingWaiting(db: Firestore, push: Push, now = Date.now()): Promise<number> {
  const due = await db.collection("pings").where("dueAt", "<=", Timestamp.fromMillis(now)).limit(100).get();
  let sent = 0;
  for (const d of due.docs) {
    const event = (await db.doc(`events/${d.id}`).get()).data();
    const waiting = event && !isOver(event, now) ? event.counts?.pending ?? 0 : 0;
    // First, so that a run that stops halfway doesn't ping twice.
    await d.ref.update({ dueAt: null, ...(waiting ? { lastAt: Timestamp.fromMillis(now) } : {}) });
    if (!waiting) continue;
    await pingHosts(push, d.id, event!, waiting === 1 ? "1 person is waiting" : `${waiting} people are waiting`);
    sent++;
  }
  return sent;
}
