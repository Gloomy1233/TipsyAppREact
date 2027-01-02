/**
 * Pings live on the phone. A browser gets none: what happened waits in the app,
 * under the bell. Same names as `notifications.ts`, so nothing else has to know.
 */
import type { PingAccess, PingData, PingText, Reminder } from "./notifications";

export type { PingAccess, PingData, PingText, Reminder };

const nothing = async (): Promise<void> => {};

export const readAccess = async (): Promise<PingAccess> => "none";
export const askPermission = readAccess;
export const canAskAgain = async (): Promise<boolean> => false;
export const readToken = async (): Promise<string | null> => null;
export const refusalOf = (_error: unknown): string => "unknown";
export const scheduleLocal: (key: string, at: number, text: PingText, data: PingData) => Promise<void> = nothing;
export const cancelLocal: (key: string) => Promise<void> = nothing;
export const syncReminders: (prefix: string, wanted: Reminder[]) => Promise<void> = nothing;
export const forgetLocal = nothing;
export const showPingsUnless: (isOpen: (data: PingData) => boolean) => void = () => {};
export const onPingTapped = (_open: (data: PingData) => void): (() => void) => () => {};
