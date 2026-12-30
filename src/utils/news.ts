import type { AppNotification, NewsKind, NotificationType } from "@/types/models";

export const NEWS_KINDS: readonly NewsKind[] = ["hosting", "going", "friends", "memories", "nearby"];

/** Which switch in Settings a piece of news belongs to. The rest always arrives. Same list as firebase/functions/src/news.ts. */
const KIND: Partial<Record<NotificationType, NewsKind>> = {
  newRequest: "hosting",
  guestNews: "hosting",
  farewellNotes: "hosting",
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
