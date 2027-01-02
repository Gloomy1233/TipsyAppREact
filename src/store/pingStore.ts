import { Linking } from "react-native";
import { create } from "zustand";
import { getApi, isDemoBackend } from "@/services/api";
import { AppError, reportError } from "@/services/errors";
import { askPermission, canAskAgain, forgetLocal, readAccess, readToken, type PingAccess } from "@/services/notifications";
import { storage, StorageKeys } from "@/services/storage";
import { copy } from "@/copy";

/** Who we offer it to: a guest who just asked, a host who just published, somebody who looks for messages. */
export type PingOffer = "guest" | "host" | "chats";

interface PingState {
  /** What this phone allows. Null until it was looked up. */
  access: PingAccess | null;
  /** The server can reach this phone. Reminders work without it. */
  reachable: boolean;
  /** Why the server doesn't know this phone although it may ping, in one word. Null while all is well. */
  trouble: string | null;
  /** Offers that were answered. Nobody hears the same one twice. */
  answered: PingOffer[];
  /** Looks again, and tells the server about this phone if it may ping. */
  refresh: (userId: string) => Promise<void>;
  /** Opens the phone's question. */
  ask: (userId: string) => Promise<PingAccess>;
  /** Tells the server about this phone once more, and says so if that fails again. */
  connect: (userId: string) => Promise<void>;
  /** After a no: the question once more if the phone allows it, or else the phone's settings. */
  unblock: (userId: string) => Promise<void>;
  answer: (offer: PingOffer) => void;
  /** While still signed in: the server forgets this phone. */
  stop: (userId: string) => Promise<void>;
  /** Afterwards: the phone forgets this person. */
  clear: () => void;
}

/** There is no server behind the demo city, and it reaches every phone. */
const DEMO_TOKEN = "demo-phone";

/** Rises when someone leaves, so a slow registration doesn't finish for the next person. */
let visit = 0;
let adding: Promise<void> = Promise.resolve();

export const usePingStore = create<PingState>((set, get) => {
  const register = async (userId: string) => {
    const mine = visit;
    try {
      const token = isDemoBackend() ? DEMO_TOKEN : await readToken();
      if (mine !== visit) return;
      if (token) {
        // Written down first: signing out halfway must take it back too.
        storage.set(StorageKeys.pushToken, token);
        adding = getApi().addPushToken(userId, token);
        await adding;
      }
      if (mine === visit) set({ reachable: !!token, trouble: null });
    } catch (e) {
      const code = (e as { code?: unknown } | null)?.code;
      if (mine === visit) set({ reachable: false, trouble: typeof code === "string" ? code : "unknown" });
      // Without a signal it is tried again when the app comes back to the front.
      if (!(e instanceof AppError)) reportError(e, "registering for pings");
    }
  };

  return {
    access: null,
    reachable: false,
    trouble: null,
    answered: [],

    refresh: async (userId) => {
      const access = await readAccess();
      set({ access, answered: storage.getObject<PingOffer[]>(StorageKeys.pingOffers) ?? [] });
      if (access === "granted" && !get().reachable) await register(userId);
    },

    ask: async (userId) => {
      const access = await askPermission();
      set({ access });
      if (access === "granted") await register(userId);
      return access;
    },

    connect: async (userId) => {
      await register(userId);
      if (get().trouble) throw new AppError(copy.pings.stillNotConnected);
    },

    unblock: async (userId) => {
      if (await canAskAgain()) await get().ask(userId);
      else await Linking.openSettings();
    },

    answer: (offer) => {
      const answered = [...new Set([...get().answered, offer])];
      storage.setObject(StorageKeys.pingOffers, answered);
      set({ answered });
    },

    stop: async (userId) => {
      visit++;
      await adding.catch(() => undefined);
      const token = storage.getString(StorageKeys.pushToken);
      if (!token) return;
      try {
        await getApi().removePushToken(userId, token);
      } catch (e) {
        // Leaving now would send this person's pings to whoever uses the phone next.
        if (e instanceof AppError && (e.code === "offline" || e.code === "slow"))
          throw new AppError(copy.pings.signOutNeedsSignal, "offline");
        reportError(e, "taking this phone off the pings");
      }
      storage.delete(StorageKeys.pushToken);
      set({ reachable: false });
    },

    clear: () => {
      visit++;
      storage.delete(StorageKeys.pushToken);
      storage.delete(StorageKeys.pingOffers);
      set({ reachable: false, trouble: null, answered: [] });
      forgetLocal().catch((e) => reportError(e, "clearing reminders"));
    },
  };
});
