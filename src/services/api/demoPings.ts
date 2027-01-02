/**
 * What the server's pings do, for the demo city. The phone sets them as
 * reminders some seconds ahead: a timer in the app stops when it is closed.
 * Words and rules are those of `firebase/functions/src/`.
 */
import type { IconName } from "@/components/icons/Icon";
import { copy } from "@/copy";
import type { AppNotification, PingSettings, TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { wanted } from "@/utils/news";
import { inKeyHour } from "@/utils/night";
import { dayAndArea } from "@/utils/pings";
import { cancelLocal, scheduleLocal, type PingData, type PingText } from "../notifications";
import { reportError } from "../errors";
import type { DemoDb } from "./seed";

interface DemoPing extends PingText {
  key: string;
  at: number;
  userId: string;
  kind: keyof PingSettings;
  data: PingData & { type?: AppNotification["type"] };
}

/** Like `expoPush`: only to a registered phone, and not about what somebody switched off. */
export function demoPing(db: DemoDb, me: string | null, { key, at, userId, kind, title, body, data }: DemoPing): void {
  const device = db.pings.find((p) => p.id === userId);
  // Everybody lives on this one phone. It belongs to whoever is signed in.
  if (userId !== me || !device?.tokens.length || !device[kind]) return;
  const quiet = db.users.find((u) => u.id === userId)?.settings.quiet ?? [];
  if (data.type && !wanted({ type: data.type }, quiet)) return;
  scheduleLocal(key, at, { title, body }, data).catch((e) => reportError(e, "a ping of the demo city"));
}

export const takeBackPing = (key: string): void => {
  cancelLocal(key).catch((e) => reportError(e, "taking back a ping of the demo city"));
};

export interface TestPing extends PingText {
  icon: IconName;
  data: PingData;
}

/** One of each that could arrive for this person, about their own parties and chats. */
export function testPings(db: DemoDb, me: string | null): TestPing[] {
  const party = (icon: IconName, type: string, title: (e: TipsyEvent) => string, event?: TipsyEvent): TestPing[] =>
    event ? [{ icon, title: title(event), body: dayAndArea(event), data: { eventId: event.id, type } }] : [];

  const going = (e: TipsyEvent) => db.members.some((m) => m.eventId === e.id && m.userId === me && m.role === "guest");
  const mine = db.events.filter((e) => e.hostId === me && deriveEventState(e) !== "ended");
  const next = db.events.find((e) => going(e) && ["upcoming", "startingSoon"].includes(deriveEventState(e)));
  const asked = db.events.find((e) => going(e) && deriveEventState(e) !== "ended" && inKeyHour(e));
  const off = db.events.find((e) => going(e) && e.status === "cancelled");
  const one = mine.find((e) => e.counts.pending === 1);
  const many = [...mine].sort((a, b) => b.counts.pending - a.counts.pending).find((e) => e.counts.pending > 1);
  const chat = db.chats.find((c) => c.type === "dm" && !!me && c.participantIds.includes(me));
  const friend = chat && chat.participants[chat.participantIds.find((id) => id !== me)!];

  return [
    ...party("doorOpen", "requestApproved", () => "You're in", next ?? db.events.find((e) => e.id === "e_open_air")),
    ...party("clock", "eventReminder", () => copy.pings.doorsInTwoHours, next),
    ...party("key", "stillComing", () => copy.keyHour.stillComing, asked),
    ...party("close", "eventCancelled", () => "Party called off", off),
    ...party("addPerson", "newRequest", () => "Someone wants to come", one),
    ...party("people", "newRequest", (e) => `${e.counts.pending} people are waiting`, many),
    ...(chat && friend
      ? [{ icon: "chats" as const, ...messageFrom(friend.displayName), data: { chatId: chat.id } }]
      : []),
  ];
}

export const messageFrom = (name: string): PingText => ({
  title: `${name.split(" ")[0]} sent you a message`,
  body: "Open Tipsy to read it.",
});

export const sendTestPing = ({ title, body, data }: TestPing): Promise<void> =>
  scheduleLocal(`test:${title}`, Date.now() + 5000, { title, body }, data);
