import { create } from "zustand";
import { getApi } from "@/services/api";
import type { UserProfile } from "@/types/models";

interface AuthState {
  /** undefined = still resolving persisted session */
  userId: string | null | undefined;
  profile: UserProfile | null;
  initialized: boolean;
  start: (force?: boolean) => void;
  restart: () => void;
  signOut: () => Promise<void>;
}

let profileUnsub: (() => void) | null = null;
let authUnsub: (() => void) | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  userId: undefined,
  profile: null,
  initialized: false,

  start: (force = false) => {
    if (get().initialized && !force) return;
    set({ initialized: true });
    authUnsub?.();
    authUnsub = getApi().onAuthChanged((userId) => {
      profileUnsub?.();
      profileUnsub = null;
      if (!userId) {
        set({ userId: null, profile: null });
        return;
      }
      set({ userId });
      profileUnsub = getApi().subscribeProfile(userId, (profile) => {
        set({ profile });
      });
    });
  },

  restart: () => {
    authUnsub?.();
    authUnsub = null;
    profileUnsub?.();
    profileUnsub = null;
    set({ initialized: false, userId: undefined, profile: null });
    get().start(true);
  },

  signOut: async () => {
    await getApi().signOut();
    profileUnsub?.();
    profileUnsub = null;
    set({ userId: null, profile: null });
  },
}));

/** Convenience selectors */
export const useMyUserId = () => useAuthStore((s) => s.userId);
export const useMyProfile = () => useAuthStore((s) => s.profile);
