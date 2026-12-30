/** Which switch in the app's settings a notice belongs to. Same list as src/utils/news.ts. */
const KIND: Record<string, string> = {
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

export const wanted = (type: string, quiet: unknown): boolean =>
  !(Array.isArray(quiet) && KIND[type] && quiet.includes(KIND[type]));
