import { getApi } from "@/services/api";
import type { GuestRecord } from "@/types/models";
import { useSubscription } from "./useSubscription";

/** Host: to how many parties everybody who asked really came. Empty on a backend that doesn't count it. */
export function useRecords(eventId: string | undefined, hosting: boolean): Record<string, GuestRecord> | undefined {
  const on = !!eventId && hosting;
  return useSubscription<Record<string, GuestRecord>>(
    on ? (cb, onError) => getApi().subscribeRecords(eventId, cb, onError) : null,
    [eventId, on],
  ).data;
}
