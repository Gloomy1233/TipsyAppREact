/**
 * Lazy Firebase SDK bootstrap. Import ONLY from the firebaseApi module so the
 * demo backend never pulls firebase into memory unnecessarily.
 */
import { Platform } from "react-native";
import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  initializeAuth,
  type Auth,
  // @ts-expect-error - shipped in the react-native bundle of firebase/auth,
  // missing from the web type definitions.
  getReactNativePersistence,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  getFirestore,
  memoryLocalCache,
  memoryLruGarbageCollector,
  terminate,
  type Firestore,
} from "firebase/firestore";
import {
  connectStorageEmulator,
  getStorage,
  type FirebaseStorage,
} from "firebase/storage";
import { connectFunctionsEmulator, getFunctions, type Functions } from "firebase/functions";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { emulatorHost, firebaseConfig } from "./config";

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;
let functions: Functions | undefined;

export function getFirebaseApp(): FirebaseApp {
  if (!app) {
    app = getApps()[0] ?? initializeApp(firebaseConfig);
  }
  return app;
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    try {
      // A browser keeps the session itself, and has no `getReactNativePersistence`.
      if (Platform.OS === "web") auth = getAuth(getFirebaseApp());
      else auth = initializeAuth(getFirebaseApp(), {
        persistence: getReactNativePersistence(AsyncStorage),
      });
    } catch {
      // initializeAuth throws if called twice (fast refresh) — fall back.
      auth = getAuth(getFirebaseApp());
    }
    if (emulatorHost) {
      connectAuthEmulator(auth, `http://${emulatorHost}:9099`, { disableWarnings: true });
    }
  }
  return auth;
}

export function getDb(): Firestore {
  if (!db) {
    try {
      db = initializeFirestore(getFirebaseApp(), {
        experimentalAutoDetectLongPolling: true,
        // Keeps what a closed screen had loaded, so opening it again is quick
        // and only downloads what changed. The default throws it away at once.
        localCache: memoryLocalCache({ garbageCollector: memoryLruGarbageCollector() }),
      });
    } catch {
      db = getFirestore(getFirebaseApp());
    }
    if (emulatorHost) connectFirestoreEmulator(db, emulatorHost, 8080);
  }
  return db;
}

/**
 * After signing out. What was read stays in memory, and the next person on this
 * phone would see it before the rules can refuse. The next call starts empty.
 */
export async function forgetDb(): Promise<void> {
  const old = db;
  db = undefined;
  if (old) await terminate(old);
}

export function getFbStorage(): FirebaseStorage {
  if (!storage) {
    storage = getStorage(getFirebaseApp());
    if (emulatorHost) connectStorageEmulator(storage, emulatorHost, 9199);
  }
  return storage;
}

export function getFbFunctions(): Functions {
  if (!functions) {
    functions = getFunctions(getFirebaseApp());
    if (emulatorHost) connectFunctionsEmulator(functions, emulatorHost, 5001);
  }
  return functions;
}
