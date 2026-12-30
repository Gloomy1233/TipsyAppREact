import { storage, StorageKeys } from "@/services/storage";
import type { EventRequest } from "@/types/models";

/** An older yes is no news, for instance on a new phone. */
const NEWS_FOR_MS = 7 * 24 * 3_600_000;

type Answered = Pick<EventRequest, "id" | "status" | "answeredAt" | "byKey">;
type Seen = Record<string, number>;

const seen = () => storage.getObject<Seen>(StorageKeys.yesSeen) ?? {};
const isNews = (answeredAt: number) => answeredAt > Date.now() - NEWS_FOR_MS;

/** The host said yes to a knock, and on this phone the door hasn't opened for it yet. */
export const isNewYes = (r: Answered) =>
  r.status === "approved" && !r.byKey && !!r.answeredAt && isNews(r.answeredAt) && seen()[r.id] !== r.answeredAt;

/** The door opens once for every yes. */
export function markYesSeen(requests: Answered[]) {
  const all = { ...seen(), ...Object.fromEntries(requests.map((r) => [r.id, r.answeredAt ?? 0])) };
  storage.setObject(StorageKeys.yesSeen, Object.fromEntries(Object.entries(all).filter(([, at]) => isNews(at))));
}
