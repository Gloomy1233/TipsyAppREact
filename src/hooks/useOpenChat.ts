import { useRouter } from "expo-router";
import { getApi, isDemoBackend } from "@/services/api";
import { AppError } from "@/services/errors";
import { useMyUserId } from "@/store/authStore";
import { useAction } from "./useAction";

/** Opens my chat with someone, making it when there is none yet. */
export function useOpenDm() {
  const router = useRouter();
  const userId = useMyUserId();
  return useAction(
    async (otherId: string) => {
      if (!userId) return;
      router.push(`/chat/${await getApi().ensureDmChat(userId, otherId)}`);
    },
    { title: "Couldn't open the chat" },
  );
}

/** Opens a party's group chat. */
export function useOpenEventChat() {
  const router = useRouter();
  return useAction(
    async (eventId: string) => {
      const chat = await getApi().getChat(`${isDemoBackend() ? "c_" : ""}event_${eventId}`);
      if (!chat) throw new AppError("The chat opens once you're on the list.");
      router.push(`/chat/${chat.id}`);
    },
    { title: "Couldn't open the chat" },
  );
}
