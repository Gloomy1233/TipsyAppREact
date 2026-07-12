import React, { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { useAuthStore } from "@/store/authStore";
import { storage, StorageKeys } from "@/services/storage";

export default function Index() {
  const userId = useAuthStore((s) => s.userId);
  const [timedOut, setTimedOut] = useState(false);

  // If auth never resolves (rare), fall through to welcome instead of hanging.
  useEffect(() => {
    const timer = setTimeout(() => setTimedOut(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  if (userId === undefined && !timedOut) return null;

  if (!userId) return <Redirect href="/(auth)/welcome" />;

  const onboarded = storage.getString(StorageKeys.onboardingDone) === "1";
  if (!onboarded) return <Redirect href="/(auth)/onboarding" />;

  return <Redirect href="/(tabs)/home" />;
}
