/** How the live backend reads Firestore: every document through its model, blocked people left out. */
import {
  doc,
  getDoc,
  getDocFromCache,
  getDocsFromServer,
  onSnapshot,
  type DocumentReference,
  type FirestoreError,
  type Query,
} from "firebase/firestore";
import { copy } from "@/copy";
import type { TipsyEvent, UserProfile } from "@/types/models";
import { AppError, reportError } from "../errors";
import { getDb, getFirebaseAuth } from "../firebase/app";
import {
  hiddenModel,
  privateDetailsModel,
  privateLocationModel,
  readDoc,
  readDocs,
  userModel,
  type Model,
} from "../firebase/converters";
import { toAppError } from "../firebase/errors";
import { firstAnswer } from "../firebase/firstAnswer";
import type { OnError, Unsubscribe } from "./types";

export const chunk = <T>(arr: T[], size: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};

export const onListenError = (what: string, onError?: OnError) => (error: FirestoreError) => {
  reportError(error, `listener ${what}`);
  onError?.(toAppError(error));
};

export const watchDoc = <T>(
  ref: DocumentReference,
  model: Model<T>,
  cb: (value: T | null) => void,
  onError?: OnError,
  /** Told with every answer whether the server gave it. */
  origin?: (fromServer: boolean) => void,
) => {
  const sure = firstAnswer();
  return onSnapshot(
    ref,
    { includeMetadataChanges: true },
    (snap) => {
      origin?.(!snap.metadata.fromCache);
      if (sure(snap, !snap.exists())) cb(readDoc(model, snap));
    },
    onListenError(ref.path, onError),
  );
};

export const watchList = <T>(
  what: string,
  target: Query,
  model: Model<T>,
  cb: (rows: T[]) => void,
  onError?: OnError,
  everyChange = false,
) => {
  const sure = firstAnswer();
  let shown = false;
  return onSnapshot(
    target,
    { includeMetadataChanges: true },
    (snap) => {
      if (!sure(snap, snap.empty)) return;
      // Only the origin changed, not the rows. Chats want that too: see "Sending".
      if (shown && !everyChange && snap.docChanges().length === 0) return;
      shown = true;
      cb(readDocs(model, snap));
    },
    onListenError(what, onError),
  );
};

/** Lists from the server only: without a signal it fails, instead of answering "nothing here". */
export const readList = async <T>(target: Query, model: Model<T>): Promise<T[]> =>
  readDocs(model, await getDocsFromServer(target));

export const getUser = async (userId: string) =>
  readDoc(userModel, await getDoc(doc(getDb(), "users", userId)));

export const requireUser = async (userId: string, message: string): Promise<UserProfile> => {
  const user = await getUser(userId);
  if (!user) throw new AppError(message);
  return user;
};

/** The signed-in person. Their profile is always being listened to, so it is on the phone. */
export const requireMe = async (userId: string): Promise<UserProfile> => {
  const cached = await getDocFromCache(doc(getDb(), "users", userId)).catch(() => null);
  const me = cached && readDoc(userModel, cached);
  return me ?? requireUser(userId, copy.errors.yourProfileIsMissing);
};

/** Copies that travel with what someone does. The rules compare them with the profile. */
export const face = (u: UserProfile) => ({ displayName: u.displayName, avatarUrl: u.avatarUrl });
export const person = (u: UserProfile) => ({ ...face(u), handle: u.handle });

type PrivateName = "location" | "details" | "entry" | "door" | "neighbour";

export const privateDoc = (eventId: string, name: PrivateName) =>
  doc(getDb(), "events", eventId, "private", name);

/** A private document of a party, or null when this person may not read it. */
export async function readPrivate<T>(eventId: string, name: PrivateName, model: Model<T>) {
  const read = async () => readDoc(model, await getDoc(privateDoc(eventId, name)));
  try {
    return await read();
  } catch (e) {
    if ((e as FirestoreError).code === "permission-denied") return null;
    // A hiccup, not an answer: once more, or the address would seem to be gone.
    await new Promise((r) => setTimeout(r, 1500));
    return read().catch((again) => {
      reportError(again, `reading ${name} of ${eventId}`);
      return null;
    });
  }
}

/** Adds what only guests may read: the exact address, and a private party's details. */
export async function withPrivate(event: TipsyEvent): Promise<TipsyEvent> {
  const [place, details] = await Promise.all([
    readPrivate(event.id, "location", privateLocationModel),
    event.visibility === "private" ? readPrivate(event.id, "details", privateDetailsModel) : null,
  ]);
  return {
    ...event,
    ...details,
    detailsHidden: event.visibility === "private" && !details && !event.description,
    location: {
      ...event.location,
      exact: place?.exact ?? null,
      address: place?.address ?? null,
      postalCode: place?.postalCode ?? null,
    },
  };
}

// ---------------------------------------------------------------------------
// Blocked people. The rules can't leave them out of a list, so the phone does.
// ---------------------------------------------------------------------------

interface Hidden {
  userId: string;
  ids: Set<string>;
  known: boolean;
  told: Set<() => void>;
  stop: Unsubscribe;
}
let hidden: Hidden | null = null;

/** One listener for whoever is signed in, started by the first list that needs it. */
function hiddenPeople(): Hidden | null {
  const userId = getFirebaseAuth().currentUser?.uid;
  if (hidden && hidden.userId === userId) return hidden;
  hidden?.stop();
  hidden = null;
  if (!userId) return null;
  const mine: Hidden = { userId, ids: new Set(), known: false, told: new Set(), stop: () => undefined };
  hidden = mine;
  const learn = (ids: string[]) => {
    mine.ids = new Set(ids);
    mine.known = true;
    [...mine.told].forEach((tell) => tell());
  };
  mine.stop = watchDoc(
    doc(getDb(), "users", userId, "private", "hidden"),
    hiddenModel,
    (found) => learn(found?.ids ?? []),
    () => {
      // Reported already. Lists go on with what was known, and the next one asks again.
      if (hidden === mine) hidden = null;
      learn([...mine.ids]);
    },
  );
  return mine;
}

/** Before signing out: a listener that outlives its person is refused, and reported as an error. */
export function forgetHidden() {
  hidden?.stop();
  hidden = null;
}

/** Lists shown live: sent again when somebody is blocked or unblocked. */
export function exceptHidden<T>(whose: (row: T) => string, cb: (rows: T[]) => void) {
  const people = hiddenPeople();
  let latest: T[] | null = null;
  const send = () => {
    if (latest && (!people || people.known)) cb(latest.filter((row) => !people?.ids.has(whose(row))));
  };
  people?.told.add(send);
  return {
    take: (rows: T[]) => {
      latest = rows;
      send();
    },
    stop: () => people?.told.delete(send),
  };
}

/** The same for a list that is asked for once. */
export async function withoutHidden<T>(rows: T[], whose: (row: T) => string): Promise<T[]> {
  await getFirebaseAuth().authStateReady();
  return new Promise((resolve) => {
    const list = exceptHidden<T>(whose, (left) => {
      list.stop();
      resolve(left);
    });
    list.take(rows);
  });
}
