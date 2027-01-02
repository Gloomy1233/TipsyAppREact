/** Meeting people, on the live backend. Everything is decided by the function `meet`. */
import { collection, doc, query, where } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { copy } from "@/copy";
import type { Meet } from "@/utils/meetRoom";
import { AppError } from "../errors";
import { getDb, getFbFunctions } from "../firebase/app";
import { meetModel, myMeetingModel, streetModel } from "../firebase/converters";
import type { MeetApi } from "./featureTypes";
import { exceptHidden, watchDoc, watchList } from "./firebaseRead";

const other = (userIds: readonly string[], me: string) => userIds.find((id) => id !== me) ?? "";

export const firebaseMeet: MeetApi = {
  subscribeMyMeeting(eventId, userId, cb, onError) {
    return watchDoc(doc(getDb(), "events", eventId, "players", userId), myMeetingModel, cb, onError);
  },

  subscribeMeets(eventId, userId, cb, onError) {
    const meets = query(collection(getDb(), "events", eventId, "meets"), where("userIds", "array-contains", userId));
    const list = exceptHidden<Meet>((m) => other(m.userIds, userId), cb);
    const stop = watchList("meets", meets, meetModel, list.take, onError);
    return () => {
      list.stop();
      stop();
    };
  },

  subscribeStreet(eventId, cb, onError) {
    return watchDoc(doc(getDb(), "events", eventId, "live", "street"), streetModel, cb, onError);
  },

  async meet(eventId, _userId, move) {
    try {
      await httpsCallable(getFbFunctions(), "meet")({ eventId, action: move });
    } catch (error) {
      // The functions are older than this feature.
      const { code, message } = error as { code?: string; message?: string };
      if (code === "functions/not-found" && message !== "no-event") throw new AppError(copy.meet.soonNote, "forbidden");
      throw error;
    }
  },
};
