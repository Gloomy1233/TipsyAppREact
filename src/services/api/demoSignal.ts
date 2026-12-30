/**
 * "No signal" for the demo city, switched on in Settings: what is asked fails
 * as it does on the live backend, and news waits until the signal is back.
 */
import { copy } from "@/copy";
import { isDemoCutOff, onConnectionChange } from "../connection";
import { AppError } from "../errors";
import type { TipsyApi } from "./types";

type Fn = (...args: unknown[]) => unknown;

/** Who is signed in is known to the phone itself. */
const ON_THE_PHONE = new Set<keyof TipsyApi>(["onAuthChanged", "signOut"]);

const offline = () => new AppError(copy.errors.youreOfflineTryAgain, "offline");

/** Holds back the last thing said without a signal, and says it once there is one. */
function listening(subscribe: Fn) {
  return (...args: unknown[]) => {
    const missed = new Map<number, () => unknown>();
    const patient = args.map((arg, i) =>
      typeof arg === "function"
        ? (...said: unknown[]) => {
            const say = () => (arg as Fn)(...said);
            if (isDemoCutOff()) missed.set(i, say);
            else say();
          }
        : arg,
    );
    const stop = subscribe(...patient) as () => void;
    // Nothing on screen yet, and nothing coming: that is an error, not a long wait.
    const callbacks = args.filter((arg): arg is Fn => typeof arg === "function");
    if (isDemoCutOff() && callbacks.length > 1) callbacks.at(-1)!(offline());
    const off = onConnectionChange(() => {
      if (isDemoCutOff()) return;
      const all = [...missed.values()];
      missed.clear();
      all.forEach((say) => say());
    });
    return () => {
      off();
      missed.clear();
      stop();
    };
  };
}

export function withoutSignal(api: TipsyApi): TipsyApi {
  const entries = Object.entries(api).map(([key, value]) => {
    const name = key as keyof TipsyApi;
    const fn = value as Fn;
    if (ON_THE_PHONE.has(name)) return [name, fn];
    if (name.startsWith("subscribe")) return [name, listening(fn)];
    return [
      name,
      async (...args: unknown[]) => {
        if (isDemoCutOff()) throw offline();
        return fn(...args);
      },
    ];
  });
  return Object.fromEntries(entries) as TipsyApi;
}
