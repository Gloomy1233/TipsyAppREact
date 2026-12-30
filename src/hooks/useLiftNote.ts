import { getApi } from "@/services/api";
import type { NeighbourNote, NeighbourSignal } from "@/types/models";
import { useSubscription } from "./useSubscription";

const NONE: NeighbourSignal[] = [];

/** The host's side: the note that hangs now, and what came in through it. */
export function useLiftNote(eventId: string, isHost: boolean) {
  const { data: note, ...rest } = useSubscription<NeighbourNote | null>(
    isHost ? (cb, onError) => getApi().subscribeLiftNote(eventId, cb, onError) : null,
    [eventId, isHost],
  );
  return { note: note ?? null, signals: useSignals(note?.token), ...rest };
}

/** Hosts only. Newest first. */
export function useSignals(token: string | undefined): NeighbourSignal[] {
  const { data } = useSubscription<NeighbourSignal[]>(
    token ? (cb, onError) => getApi().subscribeNeighbourSignals(token, cb, onError) : null,
    [token],
  );
  return data ?? NONE;
}
