/**
 * Which Firebase project the app talks to. The live project is the default:
 * set EXPO_PUBLIC_USE_DEMO=1 or EXPO_PUBLIC_EMULATOR_HOST for local work.
 */
const liveConfig = {
  apiKey: "AIzaSyDNo3mTZs_hgq7c_kwB9WbRunoZeFd0TFc",
  authDomain: "tipsyreact.firebaseapp.com",
  projectId: "tipsyreact",
  storageBucket: "tipsyreact.firebasestorage.app",
  messagingSenderId: "352880572832",
  appId: "1:352880572832:web:f5c290ebb67063ad66ccc5",
  measurementId: "G-8SWH2MLG0W",
};

/** Project ids starting with "demo-" can never reach a real project. */
const emulatorConfig = {
  apiKey: "demo",
  projectId: "demo-tipsy",
  storageBucket: "demo-tipsy.appspot.com",
  appId: "demo",
};

/** Host of the local Firebase emulators, e.g. 127.0.0.1. Empty: not used. */
export const emulatorHost = process.env.EXPO_PUBLIC_EMULATOR_HOST ?? "";

export const firebaseConfig = emulatorHost ? emulatorConfig : liveConfig;

export const isFirebaseConfigured = process.env.EXPO_PUBLIC_USE_DEMO !== "1";
