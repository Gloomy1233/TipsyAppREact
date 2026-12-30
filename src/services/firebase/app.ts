/**
 * Lazy Firebase SDK bootstrap. Import ONLY from the firebaseApi module so the
 * demo backend never pulls firebase into memory unnecessarily.
 */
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
  type Firestore,
} from "firebase/firestore";
import {
  connectStorageEmulator,
  getStorage,
  type FirebaseStorage,
} from "firebase/storage";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { emulatorHost, firebaseConfig } from "./config";

let app: FirebaseApp | undefined;
let auth: Auth | undefined;
let db: Firestore | undefined;
let storage: FirebaseStorage | undefined;

export function getFirebaseApp(): FirebaseApp {
  if (!app) {
    app = getApps()[0] ?? initializeApp(firebaseConfig);
  }
  return app;
}

export function getFirebaseAuth(): Auth {
  if (!auth) {
    try {
      auth = initializeAuth(getFirebaseApp(), {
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
      });
    } catch {
      db = getFirestore(getFirebaseApp());
    }
    if (emulatorHost) connectFirestoreEmulator(db, emulatorHost, 8080);
  }
  return db;
}

export function getFbStorage(): FirebaseStorage {
  if (!storage) {
    storage = getStorage(getFirebaseApp());
    if (emulatorHost) connectStorageEmulator(storage, emulatorHost, 9199);
  }
  return storage;
}
