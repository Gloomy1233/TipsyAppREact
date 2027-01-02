import { useMyRing } from "@/hooks/useDoor";
import { useNow } from "@/hooks/useNow";
import type { EventMember, EventRequest, Ring, TipsyEvent } from "@/types/models";
import { RING_OPENS, stageOf, type Stage } from "@/utils/journey";
import { keyLocksAt, keyOpensAt } from "@/utils/night";

/** Where I stand on the way to this party. Moves on by itself as the night comes closer. */
export function useJourney(
  event: TipsyEvent | null,
  request: EventRequest | null,
  membership: EventMember | null,
): { stage: Stage | null; ring: Ring | null } {
  const times = event ? [event.startsAt - RING_OPENS, event.startsAt, event.endsAt, keyOpensAt(event) ?? 0, keyLocksAt(event)] : [];
  const now = useNow(...times);
  const nearby = !!event && membership?.role === "guest" && now >= event.startsAt - RING_OPENS && now < event.endsAt;
  const { ring } = useMyRing(event?.id ?? "", nearby);
  return { stage: event ? stageOf({ event, request, membership, ring, now }) : null, ring };
}
