/** Reviews and "shows up" on the live backend. Counted by functions only. */
import { collection, doc, getDoc } from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { copy } from "@/copy";
import { AppError } from "../errors";
import { getDb, getFbFunctions } from "../firebase/app";
import { readDoc, recordModel, reviewModel } from "../firebase/converters";
import type { ReviewApi } from "./featureTypes";
import { watchList } from "./firebaseRead";

export const firebaseReviews: ReviewApi = {
  async getMyReview(eventId, userId) {
    try {
      return readDoc(reviewModel, await getDoc(doc(getDb(), "reviews", `${eventId}_${userId}`)));
    } catch (error) {
      // A backend from before reviews. The question isn't asked there.
      if ((error as { code?: string }).code === "permission-denied") return "soon";
      throw error;
    }
  },

  async reviewParty(eventId, _userId, review) {
    try {
      await httpsCallable(getFbFunctions(), "reviewParty")({ eventId, ...review });
    } catch (error) {
      const { code, message } = error as { code?: string; message?: string };
      if (code === "functions/not-found" && message !== "no-event") throw new AppError(copy.meet.soonNote, "forbidden");
      throw error;
    }
  },

  subscribeRecords(eventId, cb, onError) {
    return watchList(
      "records",
      collection(getDb(), "events", eventId, "records"),
      recordModel,
      (rows) => cb(Object.fromEntries(rows.map(({ id, ...record }) => [id, record]))),
      onError,
    );
  },
};
