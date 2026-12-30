import type { AppNotification, NewsKind, NotificationType } from "@/types/models";

export const NEWS_KINDS: readonly NewsKind[] = ["hosting", "going", "friends", "memories", "nearby"];

/** Which switch in Settings a piece of news belongs to. The rest always arrives. */
const KIND: Partial<Record<NotificationType, NewsKind>> = {
  newRequest: "hosting",
  eventReminder: "going",
  eventLive: "going",
  eventUpdated: "going",
  announcement: "going",
  friendRequest: "friends",
  friendAccepted: "friends",
  newFollower: "friends",
  mediaLike: "memories",
  mediaComment: "memories",
  nearbyEvent: "nearby",
  hostedAgain: "nearby",
};

export const wanted = (n: Pick<AppNotification, "type">, quiet: NewsKind[]): boolean => {
  const kind = KIND[n.type];
  return !kind || !quiet.includes(kind);
};
