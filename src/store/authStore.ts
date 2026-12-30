import { create } from "zustand";
import { getApi, isDemoBackend, isFirebaseConfigured, setPreferDemoBackend, type SignUpInput } from "@/services/api";
import { reportError } from "@/services/errors";
import { queryClient } from "@/services/queryClient";
import { useAnswerStore } from "./answerStore";
import { storage, StorageKeys } from "@/services/storage";
import type { UserProfile } from "@/types/models";
import { useLocationStore } from "./locationStore";
import { usePingStore } from "./pingStore";

interface AuthState {
  /** undefined = still finding out who is signed in */
  userId: string | null | undefined;
  profile: UserProfile | null;
  /** The account exists and its profile doesn't: sign-up was cut off halfway. */
  profileMissing: boolean;
  initialized: boolean;
  start: (force?: boolean) => void;
  restart: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (input: SignUpInput) => Promise<void>;
  signInAsDemo: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Then signs out. */
  deleteAccount: () => Promise<void>;
}

let profileUnsub: (() => void) | null = null;
let authUnsub: (() => void) | null = null;
/** While an account is being made, its profile isn't missing, just not there yet. */
let signingUp = false;

const SIGNED_OUT = { userId: null, profile: null, profileMissing: false };

export const useAuthStore = create<AuthState>((set, get) => {
  const enter = (userId: string | null) => {
    profileUnsub?.();
    profileUnsub = null;
    const before = get().userId;
    // Nothing of one person, or of the demo, may show up for the next.
    if (before && before !== userId) {
      queryClient.clear();
      usePingStore.getState().clear();
    }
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
      ...(before !== userId && { profile: null, profileMissing: false }),
    });
    profileUnsub = getApi().subscribeProfile(
      userId,
      (profile) => set({ profile, profileMissing: !profile }),
      (e) => reportError(e, "own profile"),
    );
  };

  const chooseBackend = (demo: boolean) => {
    if (!isFirebaseConfigured || isDemoBackend() === demo) return;
    // Someone who is signed out stays on the screen they are on, also when
    // what they typed there turns out to be wrong.
    const signedOut = get().userId === null;
    setPreferDemoBackend(demo);
    queryClient.clear();
    get().restart();
    if (signedOut && get().userId === undefined) set({ userId: null });
  };

  /** The next person on this phone starts clean. */
  const leave = () => {
    useLocationStore.getState().forget();
    storage.deleteAll(StorageKeys.draftEvent);
    storage.delete(StorageKeys.waitingYes);
    useAnswerStore.getState().load();
    enter(null);
    // A visit to the demo city ends here: what comes next is a real account.
    chooseBackend(false);
  };

  return {
    userId: undefined,
    profile: null,
    profileMissing: false,
    initialized: false,

    start: (force = false) => {
      if (get().initialized && !force) return;
      set({ initialized: true });
      // On a slow connection Firebase takes long to say who this is. It is
      // almost always who it was, so open the app for them meanwhile.
      const last = isDemoBackend() ? undefined : storage.getString(StorageKeys.lastUser);
      if (last) set({ userId: last });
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

    sendPasswordReset: async (email) => {
      chooseBackend(false);
      await getApi().sendPasswordReset(email);
    },

    signOut: async () => {
      const { userId } = get();
      if (userId) await usePingStore.getState().stop(userId);
      await getApi().signOut();
      leave();
    },

    deleteAccount: async () => {
      const { userId } = get();
      if (!userId) return;
      await getApi().deleteAccount(userId);
      leave();
    },
  };
});

/** Convenience selectors */
export const useMyUserId = () => useAuthStore((s) => s.userId);
export const useMyProfile = () => useAuthStore((s) => s.profile);
