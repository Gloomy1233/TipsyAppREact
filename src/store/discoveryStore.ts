import { create } from "zustand";
import type { DiscoveryFilters } from "@/services/api";
import { storage, StorageKeys } from "@/services/storage";

interface DiscoveryState {
  filters: DiscoveryFilters;
  view: "list" | "map";
  setView: (view: "list" | "map") => void;
  setFilters: (patch: Partial<DiscoveryFilters>) => void;
  resetFilters: () => void;
  activeFilterCount: () => number;
}

const DEFAULT_FILTERS: DiscoveryFilters = {
  maxDistanceKm: 50,
  visibility: "all",
};

export const useDiscoveryStore = create<DiscoveryState>((set, get) => ({
  filters:
    storage.getObject<DiscoveryFilters>(StorageKeys.discoveryFilters) ??
    DEFAULT_FILTERS,
  view: "list",

  setView: (view) => set({ view }),

  setFilters: (patch) => {
    const filters = { ...get().filters, ...patch };
    set({ filters });
    storage.setObject(StorageKeys.discoveryFilters, filters);
  },

  resetFilters: () => {
    set({ filters: DEFAULT_FILTERS });
    storage.setObject(StorageKeys.discoveryFilters, DEFAULT_FILTERS);
  },

  activeFilterCount: () => {
    const f = get().filters;
    let n = 0;
    if (f.categories?.length) n++;
    if (f.music?.length) n++;
    if (f.maxDistanceKm !== DEFAULT_FILTERS.maxDistanceKm) n++;
    if (f.visibility && f.visibility !== "all") n++;
    if (f.freeOnly) n++;
    if (f.friendsAttending) n++;
    if (f.from || f.to) n++;
    return n;
  },
}));
