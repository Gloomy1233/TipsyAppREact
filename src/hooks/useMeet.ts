import { useCallback, useEffect, useRef, useState } from "react";
import { copy } from "@/copy";
import { getApi } from "@/services/api";
import { AppError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import type { MyMeeting } from "@/types/models";
import type { Meet, MeetMove, MeetStreet } from "@/utils/meetRoom";
import { useAction } from "./useAction";
import { useNow } from "./useNow";
import { useSubscription } from "./useSubscription";

const NONE: Meet[] = [];

/** Everything about meeting people at one party. Only for who is in it. */
export function useMeet(eventId: string, inside: boolean) {
  const userId = useMyUserId();
  const on = inside && !!userId;
  const street = useSubscription<MeetStreet | null>(on ? (cb, onError) => getApi().subscribeStreet(eventId, cb, onError) : null, [eventId, on]);
  // The backend is older than this feature. Asking it for more only makes noise.
  const missing = street.error instanceof AppError && street.error.code === "forbidden";
  const known = on && !street.loading && !street.error;
  const me = useSubscription<MyMeeting | null>(known ? (cb, onError) => getApi().subscribeMyMeeting(eventId, userId, cb, onError) : null, [eventId, known, userId]);
  const { meets, retry: retryMeets, ...list } = useMeets(eventId, known);
  const now = useNow(...meets.map((m) => m.endsAt));
  return {
    missing,
    me: me.data ?? null,
    meets,
    street: street.data ?? null,
    now,
    loading: on && !missing && (street.loading || me.loading || list.loading),
    error: missing ? null : (street.error ?? me.error ?? list.error),
    retry: () => [street.retry, me.retry, retryMeets].forEach((again) => again()),
  };
}

/** What is going on between me and others, and what came of it. Also the days after. */
export function useMeets(eventId: string, inside: boolean) {
  const userId = useMyUserId();
  const { data = NONE, ...rest } = useSubscription<Meet[]>(
    inside && userId ? (cb, onError) => getApi().subscribeMeets(eventId, userId, cb, onError) : null,
    [eventId, inside, userId],
  );
  return { meets: data, ...rest };
}

/** `inline`: the screen shows `error` itself, next to what was tapped. */
export function useMeetMove(eventId: string, inline = false) {
  const userId = useMyUserId();
  return useAction(async (move: MeetMove) => userId && getApi().meet(eventId, userId, move), { title: copy.meet.failed, inline });
}

/** What has just come to a good end while I was looking. What was there before doesn't count. */
export function useJustDone(meets: Meet[], loading: boolean) {
  const seen = useRef<Set<string> | null>(null);
  const [latest, setLatest] = useState<Meet | null>(null);
  useEffect(() => {
    if (loading) return;
    const over = meets.filter((m) => m.state === "done");
    const known = seen.current;
    seen.current = new Set(over.map((m) => m.id));
    const fresh = known && over.find((m) => !known.has(m.id));
    if (fresh) setLatest(fresh);
  }, [meets, loading]);
  return [latest, useCallback(() => setLatest(null), [])] as const;
}
