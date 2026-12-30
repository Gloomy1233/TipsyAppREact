import { getApi } from "@/services/api";
import { useMyUserId } from "@/store/authStore";
import type { Ending, SongVote } from "@/types/models";
import { useSubscription } from "./useSubscription";

const NONE: SongVote[] = [];

export function useEnding(eventId: string, inside: boolean) {
  const { data } = useSubscription<Ending | null>(
    inside ? (cb, onError) => getApi().subscribeEnding(eventId, cb, onError) : null,
    [eventId, inside],
  );
  return data ?? null;
}

/** My own vote. One from before "Not yet" belongs to an ending that was taken back. */
export function useMySongVote(eventId: string, ending: Ending | null): string | null {
  const userId = useMyUserId();
  const voting = !!ending && ending.songsLeft > 1;
  const { data } = useSubscription<SongVote | null>(
    voting && userId ? (cb, onError) => getApi().subscribeMySongVote(eventId, userId, cb, onError) : null,
    [eventId, voting, userId],
  );
  return data && ending && data.at >= ending.startedAt ? data.optionId : null;
}

/** The host's phone does the counting. */
export function useSongVotes(eventId: string, counting: boolean): SongVote[] {
  const { data } = useSubscription<SongVote[]>(
    counting ? (cb, onError) => getApi().subscribeSongVotes(eventId, cb, onError) : null,
    [eventId, counting],
  );
  return data ?? NONE;
}
