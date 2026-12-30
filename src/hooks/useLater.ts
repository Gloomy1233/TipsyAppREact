import { useEffect } from "react";
import { useToast } from "@/components/ui/Toast";
import { copy } from "@/copy";
import { getApi } from "@/services/api";
import { AppError, reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { useLaterStore, type Later } from "@/store/laterStore";
import { useOnline } from "./useOnline";

const send = (item: Later) =>
  item.kind === "dropJob"
    ? getApi().offerJob(item.eventId, item.userId, null)
    : getApi().leaveFarewell(item.eventId, item.userId, item.note);

/** Once, for the whole app: what was said without a signal goes out when there is one. */
export function useSendLater() {
  const userId = useMyUserId();
  const online = useOnline();
  const toast = useToast();
  const waiting = useLaterStore((s) => s.waiting);
  useEffect(() => useLaterStore.getState().load(), []);
  useEffect(() => {
    if (!online || !userId) return;
    const { take, keep } = useLaterStore.getState();
    for (const { kind, eventId } of waiting.filter((w) => w.userId === userId)) {
      const item = take(kind, eventId, userId);
      if (!item) continue;
      send(item).catch((e: unknown) => {
        if (e instanceof AppError && e.code === "offline") return keep(item);
        if (!(e instanceof AppError)) reportError(e, "sending what waited for a signal");
        toast.show("error", copy.jobs.couldntSendLater, e instanceof AppError ? e.message : undefined);
      });
    }
  }, [online, userId, waiting, toast]);
}
