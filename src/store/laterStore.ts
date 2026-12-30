import { create } from "zustand";
import { storage, StorageKeys } from "@/services/storage";

/** Said without a signal. We promised to send it. */
export type Later =
  | { kind: "dropJob"; eventId: string; userId: string }
  | { kind: "farewell"; eventId: string; userId: string; note: string };

interface LaterState {
  waiting: Later[];
  load: () => void;
  /** Replaces what waited for the same thing. */
  keep: (item: Later) => void;
  take: (kind: Later["kind"], eventId: string, userId: string) => Later | null;
}

export const useLaterStore = create<LaterState>((set, get) => {
  const save = (waiting: Later[]) => {
    storage.setObject(StorageKeys.later, waiting);
    set({ waiting });
  };
  const same = (kind: Later["kind"], eventId: string, userId: string) => (w: Later) =>
    w.kind === kind && w.eventId === eventId && w.userId === userId;
  return {
    waiting: [],
    load: () => set({ waiting: storage.getObject<Later[]>(StorageKeys.later) ?? [] }),
    keep: (item) => save([...get().waiting.filter((w) => !same(item.kind, item.eventId, item.userId)(w)), item]),
    take: (kind, eventId, userId) => {
      const found = get().waiting.find(same(kind, eventId, userId)) ?? null;
      if (found) save(get().waiting.filter((w) => w !== found));
      return found;
    },
  };
});
