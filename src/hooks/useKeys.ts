import { useEffect, useState } from "react";
import { useReducedMotion } from "react-native-reanimated";
import { useToast } from "@/components/ui/Toast";
import { copy } from "@/copy";
import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import { duration } from "@/theme/motion";
import type { EventMember, GuestKey, TipsyEvent } from "@/types/models";
import { deriveEventState } from "@/utils/eventState";
import { inKeyHour, keyLocksAt, keyOpensAt } from "@/utils/night";
import { useAction } from "./useAction";
import { useNow } from "./useNow";
import { useOnline } from "./useOnline";
import { useSubscription } from "./useSubscription";

const NONE: GuestKey[] = [];

/** Everyone's answers to "Still coming?". Hosts only. */
export function useEventKeys(eventId: string | undefined) {
  const { data, ...rest } = useSubscription<GuestKey[]>(
    eventId ? (cb, onError) => getApi().subscribeKeys(eventId, cb, onError) : null,
    [eventId],
  );
  return { keys: data ?? NONE, ...rest };
}

/** Of these parties, the ones that wait for me to say whether I'm still coming. */
export function useUnanswered(events: TipsyEvent[]): Set<string> {
  const userId = useMyUserId();
  const turns = events.flatMap((e) => (e.keyHour ? [keyOpensAt(e)!, keyLocksAt(e)] : []));
  const now = useNow(...turns);
  const ids = events
    .filter((e) => inKeyHour(e, now) && !["ended", "cancelled"].includes(deriveEventState(e, now)))
    .map((e) => e.id)
    .sort()
    .join();
  const [silent, setSilent] = useState<Set<string>>(new Set());
  useEffect(() => {
    setSilent(new Set());
    if (!userId || !ids) return;
    const stops = ids.split(",").map((id) =>
      getApi().subscribeMyKey(id, userId, (key) =>
        setSilent((before) => {
          const after = new Set(before);
          if (key?.answer === "coming") after.delete(id);
          else after.add(id);
          return after;
        }),
      ),
    );
    return () => stops.forEach((stop) => stop());
  }, [userId, ids]);
  return silent;
}

/** The key slides in, then goes round once. */
export const TURN_MS = duration.quick + duration.door;
/** After a yes the address takes a moment. Longer than this, something is wrong. */
const PATIENCE_MS = 6000;

/**
 * - `early`: it doesn't open yet.
 * - `ask`: it opens with a yes.
 * - `turning`: the yes arrived, and the key goes round.
 * - `opening`: the address is on its way.
 * - `coming`: said yes. The address is there, or didn't load.
 * - `back`: locked again.
 * - `plain`: a party without a key hour, or one that was called off.
 */
export type KeyStage = "early" | "ask" | "turning" | "opening" | "coming" | "back" | "plain";

/** A guest's side of the key hour: how the key stands, and what can be done with it. */
export function useGuestKey(event: TipsyEvent | null, membership: EventMember | null) {
  const userId = useMyUserId();
  const online = useOnline();
  const toast = useToast();
  const reduced = useReducedMotion();
  const id = event?.id ?? "";
  const isGuest = membership?.role === "guest";
  const hasHour = !!event?.keyHour;

  const { data: key, loading, error, retry } = useSubscription<GuestKey | null>(
    isGuest && hasHour && userId ? (cb, onError) => getApi().subscribeMyKey(id, userId, cb, onError) : null,
    [id, isGuest, hasHour, userId],
  );

  const [turning, setTurning] = useState(false);
  const [saidAt, setSaidAt] = useState(0);
  /** Said without a signal: how many friends. Sent as soon as there is one. */
  const [unsent, setUnsent] = useState<number | null>(null);

  const now = useNow(
    ...(event && hasHour ? [keyOpensAt(event)!, event.endsAt, keyLocksAt(event)] : []),
    saidAt + PATIENCE_MS,
  );

  const sayYes = useAction(
    async (friends: number) => {
      await getApi().confirmComing(id, userId!, friends);
      // The server agreed. Only now does the key turn, and the door waits for it.
      setTurning(true);
      setSaidAt(Date.now());
      await new Promise((r) => setTimeout(r, reduced ? 0 : TURN_MS));
      setTurning(false);
    },
    { title: copy.keyHour.couldntOpenIt },
  );
  const { run } = sayYes;
  useEffect(() => {
    if (!online || unsent === null) return;
    setUnsent(null);
    run(unsent);
  }, [online, unsent, run]);

  const change = useAction(
    async (friends: number) => {
      await getApi().confirmComing(id, userId!, friends);
      toast.show("success", copy.keyHour.savedYourAnswer);
    },
    { title: copy.keyHour.couldntSaveThat },
  );

  const host = event?.host.displayName.split(" ")[0] ?? "";
  const leave = useAction(
    async () => {
      await getApi().leaveParty(id, userId!);
      toast.show("info", copy.keyHour.thanksForTelling(host), copy.keyHour.someoneElseCanCome);
    },
    { title: copy.keyHour.couldntTellThem },
  );

  if (!event || !isGuest) return null;

  const state = deriveEventState(event, now);
  const over = state === "ended" || state === "cancelled";
  const coming = key?.answer === "coming";
  const stage = ((): KeyStage => {
    if (!hasHour || state === "cancelled") return "plain";
    if (now >= keyLocksAt(event)) return "back";
    if (now < keyOpensAt(event)!) return "early";
    // The answer can be here before the call returns. The key hasn't turned yet.
    if (turning || (sayYes.busy && coming)) return "turning";
    if (coming) return !event.location.address && now < saidAt + PATIENCE_MS ? "opening" : "coming";
    return over ? "back" : "ask";
  })();

  return {
    stage,
    key: key ?? null,
    /** The answer isn't known yet, or couldn't be read. */
    loading: hasHour && loading,
    error: hasHour ? error : null,
    retry,
    host,
    /** How many friends were let in with me. */
    most: membership.plusOnes,
    unsent: unsent !== null,
    say: (friends: number) => (online ? run(friends) : setUnsent(friends)),
    sending: sayYes.busy,
    change,
    leave,
    canLeave: !over && !membership.checkedInAt,
  };
}

export type GuestKeyState = NonNullable<ReturnType<typeof useGuestKey>>;
