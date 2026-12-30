import { useCallback, useEffect, useRef, useState } from "react";
import { storage, StorageKeys } from "@/services/storage";
import type { GeoPointLite, TipsyEvent } from "@/types/models";
import { draftFrom, newDraft, type EventDraft } from "@/utils/eventDraft";
import { reverseGeocode, type AddressSuggestion } from "@/utils/geocoding";

const SAVE_AFTER_MS = 500;

/**
 * The wizard's draft. Saved while typing, so a closed app loses nothing.
 * Hosting a past party again has a draft of its own.
 */
export function useEventDraft(from?: TipsyEvent) {
  const [key] = useState(() => (from ? `${StorageKeys.draftEvent}.${from.id}` : StorageKeys.draftEvent));
  const [start] = useState<EventDraft>(() => ({
    ...(from ? draftFrom(from) : newDraft()),
    ...storage.getObject<Partial<EventDraft>>(key),
  }));
  const { draft, set, ...place } = useDraftFields(start);
  const [touched, setTouched] = useState(() => !!storage.getString(key));

  useEffect(() => {
    if (!touched) return;
    const timer = setTimeout(() => storage.setObject(key, draft), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [draft, key, touched]);

  useEffect(() => {
    if (draft !== start) setTouched(true);
  }, [draft, start]);

  /** Leaves nothing behind. Also after publishing. */
  const discard = useCallback(() => {
    setTouched(false);
    storage.delete(key);
  }, [key]);

  const keep = useCallback(() => {
    if (touched) storage.setObject(key, draft);
  }, [draft, key, touched]);

  return { draft, touched, set, discard, keep, ...place };
}

/** The fields of a party being written or changed. Address and pin stay together. */
export function useDraftFields(start: EventDraft) {
  const [draft, setDraft] = useState(start);
  const lookup = useRef<AbortController | null>(null);
  useEffect(() => () => lookup.current?.abort(), []);

  const set = useCallback((patch: Partial<EventDraft>) => setDraft((d) => ({ ...d, ...patch })), []);

  const typeAddress = useCallback(
    (address: string) => {
      lookup.current?.abort();
      set({ address, addressTyped: address.trim().length > 0, pinChecked: false });
    },
    [set],
  );

  /** From the search: address and pin belong together. */
  const chooseAddress = useCallback(
    (hit: AddressSuggestion) => {
      // A slow lookup of the pin's old place must not overwrite this.
      lookup.current?.abort();
      set({
        address: hit.address,
        addressTyped: false,
        city: hit.city,
        postalCode: hit.postalCode,
        ...(hit.areaLabel && { areaLabel: hit.areaLabel }),
        pin: { latitude: hit.latitude, longitude: hit.longitude },
        pinChecked: true,
      });
    },
    [set],
  );

  /** The host put the pin there. Fills in the address, except what they typed. */
  const placePin = useCallback(
    async (pin: GeoPointLite) => {
      lookup.current?.abort();
      const control = new AbortController();
      lookup.current = control;
      set({ pin, pinChecked: true });
      const hit = await reverseGeocode(pin, control.signal).catch(() => null);
      if (!hit || control.signal.aborted) return;
      setDraft((d) => ({
        ...d,
        address: d.addressTyped || !hit.address ? d.address : hit.address,
        city: hit.city || d.city,
        postalCode: hit.postalCode || d.postalCode,
        areaLabel: hit.areaLabel || d.areaLabel,
      }));
    },
    [set],
  );

  return { draft, set, typeAddress, chooseAddress, placePin };
}
