import { useEffect } from "react";
import { useRouter } from "expo-router";
import { storage, StorageKeys } from "@/services/storage";

/** After signing up the first screen has to be there before another can lie on it. */
const ARRIVE_MS = 600;

/** Someone opened an invite before they had an account. Now they have one. */
export function useWaitingCode() {
  const router = useRouter();
  useEffect(() => {
    const code = storage.getString(StorageKeys.waitingCode);
    if (!code) return;
    const timer = setTimeout(() => {
      storage.delete(StorageKeys.waitingCode);
      router.push(`/invite/${code}`);
    }, ARRIVE_MS);
    return () => clearTimeout(timer);
  }, [router]);
}
