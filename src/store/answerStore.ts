import { create } from "zustand";
import { storage, StorageKeys } from "@/services/storage";

/** "I'm coming", said without a signal. We promised to send it. */
export interface WaitingYes {
  eventId: string;
  userId: string;
  friends: number;
}

interface AnswerState {
  waiting: WaitingYes[];
  /** From the phone, once somebody is signed in: the app may have been closed meanwhile. */
  load: () => void;
  keep: (yes: WaitingYes) => void;
  /** Hands it over to be sent. Whoever comes second gets nothing. */
  take: (eventId: string, userId: string) => WaitingYes | null;
}

export const useAnswerStore = create<AnswerState>((set, get) => {
  const save = (waiting: WaitingYes[]) => {
    storage.setObject(StorageKeys.waitingYes, waiting);
    set({ waiting });
  };
  const same = (eventId: string, userId: string) => (w: WaitingYes) => w.eventId === eventId && w.userId === userId;
  return {
    waiting: [],
    load: () => set({ waiting: storage.getObject<WaitingYes[]>(StorageKeys.waitingYes) ?? [] }),
    keep: (yes) => save([...get().waiting.filter((w) => !same(yes.eventId, yes.userId)(w)), yes]),
    take: (eventId, userId) => {
      const found = get().waiting.find(same(eventId, userId)) ?? null;
      if (found) save(get().waiting.filter((w) => w !== found));
      return found;
    },
  };
});
