/**
 * Firebase project configuration, read from EXPO_PUBLIC_* env vars.
 * When the config is incomplete (fresh clone, demo, CI) the app boots the
 * bundled demo backend instead — see src/services/api/index.ts.
 */
export const firebaseConfig = {
  apiKey: "AIzaSyDNo3mTZs_hgq7c_kwB9WbRunoZeFd0TFc",
  authDomain: "tipsyreact.firebaseapp.com",
  projectId: "tipsyreact",
  storageBucket: "tipsyreact.firebasestorage.app",
  messagingSenderId: "352880572832",
  appId: "1:352880572832:web:f5c290ebb67063ad66ccc5",
  measurementId: "G-8SWH2MLG0W"
};
// export const firebaseConfig = {
//   apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? "",
//   authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? "",
//   projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? "",
//   storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? "",
//   messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? "",
//   appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? "",
//   measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID ?? "",
// };

const forceDemo = process.env.EXPO_PUBLIC_USE_DEMO === "1";

export const isFirebaseConfigured =
  !forceDemo &&
  Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.appId &&
      firebaseConfig.storageBucket,
  );
