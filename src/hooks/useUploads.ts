import { useCallback, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { getApi } from "@/services/api";
import { AppError, messageOf, reportError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import type { PickedMedia } from "./useMediaPicker";
import { copy } from "@/copy";

export interface Upload {
  id: number;
  media: PickedMedia;
  /** 0 to 1. */
  progress: number;
  /** Set once it failed; the file waits here for another try. */
  error: string | null;
}

/** Photos on their way to a party's wall: several at once, each can be cancelled or tried again. */
export function useUploads(eventId: string | undefined, onDone?: () => void) {
  const userId = useMyUserId();
  const toast = useToast();
  const [uploads, setUploads] = useState<Upload[]>([]);
  const nextId = useRef(0);
  const running = useRef(new Map<number, AbortController>());

  const patch = (id: number, change: Partial<Upload>) =>
    setUploads((all) => all.map((u) => (u.id === id ? { ...u, ...change } : u)));

  const remove = useCallback((id: number) => {
    running.current.get(id)?.abort();
    setUploads((all) => all.filter((u) => u.id !== id));
  }, []);

  const run = async (id: number, media: PickedMedia) => {
    if (!userId || !eventId || running.current.has(id)) return;
    const control = new AbortController();
    running.current.set(id, control);
    patch(id, { progress: 0, error: null });
    try {
      await getApi().uploadMedia(
        userId,
        {
          eventId,
          localUri: media.uri,
          kind: media.kind,
          caption: null,
          aspectRatio: media.aspectRatio,
        },
        { signal: control.signal, onProgress: (progress) => patch(id, { progress }) },
      );
      remove(id);
      toast.show("success", copy.uploads.addedToTheWall);
      onDone?.();
    } catch (e) {
      if (e instanceof AppError && e.code === "cancelled") return;
      reportError(e, "uploading to the wall");
      patch(id, { error: messageOf(e) });
    } finally {
      running.current.delete(id);
    }
  };

  return {
    uploads,
    add: (media: PickedMedia) => {
      const id = ++nextId.current;
      setUploads((all) => [...all, { id, media, progress: 0, error: null }]);
      run(id, media);
    },
    retry: ({ id, media }: Upload) => run(id, media),
    remove,
  };
}
