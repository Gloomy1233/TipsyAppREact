import { useRouter } from "expo-router";
import { getApi, isDemoBackend } from "@/services/api";
import { AppError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { useAction } from "./useAction";
import { copy } from "@/copy";

/** Opens my chat with someone, making it when there is none yet. */
export function useOpenDm() {
  const router = useRouter();
  const userId = useMyUserId();
  return useAction(
    async (otherId: string) => {
      if (!userId) return;
      router.push(`/chat/${await getApi().ensureDmChat(userId, otherId)}`);
    },
    { title: copy.openChat.couldntOpenTheChat },
  );
}

/** Opens a party's group chat. */
export function useOpenEventChat() {
  const router = useRouter();
  return useAction(
    async (eventId: string) => {
      const chat = await getApi().getChat(`${isDemoBackend() ? "c_" : ""}event_${eventId}`);
      if (!chat) throw new AppError(copy.openChat.theChatOpensOnce);
      router.push(`/chat/${chat.id}`);
    },
    { title: copy.openChat.couldntOpenTheChat },
  );
}
