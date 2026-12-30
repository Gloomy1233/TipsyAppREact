import { create } from "zustand";
import { getApi, isDemoBackend, setPreferDemoBackend, type SignUpInput } from "@/services/api";
import { reportError } from "@/services/errors";
import { queryClient } from "@/services/queryClient";
import { storage, StorageKeys } from "@/services/storage";
import type { UserProfile } from "@/types/models";
import { useLocationStore } from "./locationStore";

interface AuthState {
  /** undefined = still finding out who is signed in */
  userId: string | null | undefined;
  profile: UserProfile | null;
  /** The account exists and its profile doesn't: sign-up was cut off halfway. */
  profileMissing: boolean;
  onboarded: boolean;
  initialized: boolean;
  start: (force?: boolean) => void;
  restart: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signInAsDemo: () => Promise<void>;
  finishOnboarding: () => void;
  signOut: () => Promise<void>;
}

let profileUnsub: (() => void) | null = null;
let authUnsub: (() => void) | null = null;
/** While an account is being made, its profile isn't missing, just not there yet. */
let signingUp = false;

const onboardedIds = (): string[] => {
  const saved = storage.getObject<unknown>(StorageKeys.onboardingDone);
  return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
};

/** Before step 06 this was one "1" for the whole phone. It belongs to whoever is signed in. */
const wasOnboarded = (userId: string): boolean => {
  if (storage.getString(StorageKeys.onboardingDone) === "1") {
    storage.setObject(StorageKeys.onboardingDone, [userId]);
  }
  return onboardedIds().includes(userId);
};

const SIGNED_OUT = { userId: null, profile: null, profileMissing: false, onboarded: false };

export const useAuthStore = create<AuthState>((set, get) => {
  const enter = (userId: string | null) => {
    profileUnsub?.();
    profileUnsub = null;
    const before = get().userId;
    // Nothing of one person, or of the demo, may show up for the next.
    if (before && before !== userId) queryClient.clear();
    if (!isDemoBackend()) {
      if (userId) storage.set(StorageKeys.lastUser, userId);
      else storage.delete(StorageKeys.lastUser);
    }
    if (!userId) {
      set(SIGNED_OUT);
      return;
    }
    set({
      userId,
      onboarded: wasOnboarded(userId),
      ...(before !== userId && { profile: null, profileMissing: false }),
    });
    profileUnsub = getApi().subscribeProfile(
      userId,
      (profile) => set({ profile, profileMissing: !profile }),
      (e) => reportError(e, "own profile"),
    );
  };

  const chooseBackend = (demo: boolean) => {
    if (isDemoBackend() === demo) return;
    setPreferDemoBackend(demo);
    queryClient.clear();
    get().restart();
  };

  return {
    userId: undefined,
    profile: null,
    profileMissing: false,
    onboarded: false,
    initialized: false,

    start: (force = false) => {
      if (get().initialized && !force) return;
      set({ initialized: true });
      // On a slow connection Firebase takes long to say who this is. It is
      // almost always who it was, so open the app for them meanwhile.
      const last = isDemoBackend() ? undefined : storage.getString(StorageKeys.lastUser);
      if (last) set({ userId: last, onboarded: wasOnboarded(last) });
      authUnsub?.();
      authUnsub = getApi().onAuthChanged((userId) => {
        if (!signingUp) enter(userId);
      });
    },

    restart: () => {
      authUnsub?.();
      authUnsub = null;
      profileUnsub?.();
      profileUnsub = null;
      set({ ...SIGNED_OUT, initialized: false, userId: undefined });
      get().start(true);
    },

    signIn: async (email, password) => {
      chooseBackend(false);
      await getApi().signIn(email, password);
    },

    signUp: async (input) => {
      chooseBackend(false);
      signingUp = true;
      try {
        enter(await getApi().signUp(input));
      } finally {
        signingUp = false;
      }
    },

    signInAsDemo: async () => {
      chooseBackend(true);
      await getApi().signInAsDemo();
    },

    finishOnboarding: () => {
      const { userId } = get();
      if (!userId) return;
      storage.setObject(StorageKeys.onboardingDone, [...new Set([...onboardedIds(), userId])]);
      set({ onboarded: true });
    },

    signOut: async () => {
      await getApi().signOut();
      useLocationStore.getState().forget();
      storage.deleteAll(StorageKeys.draftEvent);
      enter(null);
    },
  };
});

/** Convenience selectors */
export const useMyUserId = () => useAuthStore((s) => s.userId);
export const useMyProfile = () => useAuthStore((s) => s.profile);
