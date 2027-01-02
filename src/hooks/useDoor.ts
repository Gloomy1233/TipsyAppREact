import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { getApi } from "@/services/api";
import { AppError, reportError } from "@/services/errors";
import { storage, StorageKeys } from "@/services/storage";
import { useMyUserId } from "@/store/authStore";
import type { DoorAlert, DoorTeam, EntryInfo, EventMember, Ring, TipsyEvent } from "@/types/models";
import { isEventHost } from "@/utils/eventState";
import { keyLocksAt } from "@/utils/night";
import { useNow } from "./useNow";
import { useSubscription } from "./useSubscription";

const MINUTE = 60_000;
/** Longer ago than this, and nobody is watching. */
const WATCHED = 5 * MINUTE;
const SAY_SO_EVERY = 2 * MINUTE;
/** A ring this old doesn't knock in the hand any more when a screen opens. */
const FRESH = 90_000;
const felt = new Set<string>();

/** Whether this ring still has to be felt. Yes only once, wherever in the app it shows first. */
export function firstTimeFelt({ userId, at }: Pick<Ring, "userId" | "at">): boolean {
  const key = `${userId} ${at}`;
  if (felt.has(key) || Date.now() - at > FRESH) return false;
  felt.add(key);
  return true;
}
/** After this nobody felt it. */
export const UNHEARD = 90_000;
export { RING_OPENS } from "@/utils/journey";

const NOBODY: DoorTeam = { people: [], watching: {} };
const RINGS: Ring[] = [];
const ALERTS: DoorAlert[] = [];

export function useDoorTeam(eventId: string, inside: boolean) {
  const { data } = useSubscription<DoorTeam>(
    inside ? (cb, onError) => getApi().subscribeDoor(eventId, cb, onError) : null,
    [eventId, inside],
  );
  const team = data ?? NOBODY;
  const seen = Object.values(team.watching);
  const now = useNow(...seen.map((at) => at + WATCHED));
  return { team, known: data !== undefined, watched: seen.some((at) => at + WATCHED > now) };
}

/** Hosts, the guests they chose, and whoever has the door job right now. */
export function useIsOnDoor(event: TipsyEvent | null, membership: EventMember | null, team: DoorTeam): boolean {
  const userId = useMyUserId();
  const job = membership?.job?.kind === "door" ? membership.job : null;
  const now = useNow(job?.startsAt ?? 0, job?.endsAt ?? 0);
  if (!event || !userId) return false;
  return isEventHost(event, userId) || team.people.includes(userId) || (!!job && job.startsAt <= now && job.endsAt > now);
}

/** How many parts of the app watch a door right now. Live mode and the banner overlap for a moment. */
const watchers = new Map<string, number>();

/** Who is downstairs. While this is on the screen, guests see that somebody watches. */
export function useRings(eventId: string, onDoor: boolean, isHost: boolean) {
  const userId = useMyUserId();
  const { data, error, retry, loading } = useSubscription<Ring[]>(
    onDoor ? (cb, onError) => getApi().subscribeRings(eventId, cb, onError) : null,
    [eventId, onDoor],
  );
  const { data: alerts } = useSubscription<DoorAlert[]>(
    onDoor && isHost ? (cb, onError) => getApi().subscribeDoorAlerts(eventId, cb, onError) : null,
    [eventId, onDoor, isHost],
  );
  useEffect(() => {
    if (!onDoor || !userId) return;
    const say = (watching: boolean) =>
      getApi()
        .watchDoor(eventId, userId, watching)
        .catch((e: unknown) => {
          // Without a signal nobody watches, and the next time says it again.
          if (!(e instanceof AppError)) reportError(e, "watching the door");
        });
    const before = watchers.get(eventId) ?? 0;
    watchers.set(eventId, before + 1);
    if (before === 0) say(true);
    // Put away, nobody is looking.
    const again = setInterval(() => AppState.currentState !== "background" && say(true), SAY_SO_EVERY);
    return () => {
      clearInterval(again);
      const left = (watchers.get(eventId) ?? 1) - 1;
      watchers.set(eventId, left);
      if (left === 0) say(false);
    };
  }, [eventId, onDoor, userId]);
  return { rings: data ?? RINGS, alerts: alerts ?? ALERTS, error, retry, loading };
}

export function useMyRing(eventId: string, inside: boolean) {
  const userId = useMyUserId();
  const { data, loading } = useSubscription<Ring | null>(
    inside && userId ? (cb, onError) => getApi().subscribeMyRing(eventId, userId, cb, onError) : null,
    [eventId, inside, userId],
  );
  return { ring: data ?? null, loading };
}

interface Kept {
  info: EntryInfo;
  until: number;
}
type Shelf = Record<string, Kept>;

const readShelf = (): Shelf => {
  const shelf = storage.getObject<Shelf>(StorageKeys.entries) ?? {};
  return Object.fromEntries(Object.entries(shelf).filter(([, { until }]) => until > Date.now()));
};

/**
 * Which bell, how to get up and out again. Kept on the phone, because the
 * street door is where there is no signal, and gone when the address locks.
 * `open`: whether I may see it. Null: not known yet.
 */
export function useEntryInfo(eventId: string, open: boolean | null, event: TipsyEvent | null) {
  const userId = useMyUserId();
  const slot = `${userId}_${eventId}`;
  const [info, setInfo] = useState<EntryInfo | null>(() => readShelf()[slot]?.info ?? null);
  const [attempt, setAttempt] = useState(0);
  const until = event ? keyLocksAt(event) : 0;

  useEffect(() => {
    if (open === null || !userId) return;
    const keep = (found: EntryInfo | null) => {
      const { [slot]: _old, ...rest } = readShelf();
      storage.setObject(StorageKeys.entries, found && until ? { ...rest, [slot]: { info: found, until } } : rest);
      setInfo(found);
    };
    if (!open) return keep(null);
    let live = true;
    getApi()
      .getEntryInfo(eventId)
      .then((found) => live && keep(found))
      // What the phone has is still right.
      .catch((e: unknown) => {
        if (!(e instanceof AppError)) reportError(e, "reading which bell to ring");
      });
    return () => {
      live = false;
    };
  }, [eventId, open, userId, slot, until, attempt]);

  return { info, reload: () => setAttempt((n) => n + 1) };
}
