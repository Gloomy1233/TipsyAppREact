import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { useReducedMotion, useSharedValue, withSequence, withTiming } from "react-native-reanimated";
import { isNewYes, markYesSeen } from "@/services/yesSeen";
import type { EventRequest } from "@/types/models";
import { knockOnce } from "@/utils/haptics";
import { addKnock, cleanKnock, gapsOf, playKnock, QUIET_MS } from "@/utils/knock";

/** `at` when no knock is playing, and when it is about to. */
export const SILENT = -1;
const READY = -0.5;

/**
 * What moves with a knock, without drawing the screen again: that would take
 * long enough to spoil the rhythm. `at` is the knock that came last, `push` how
 * far something is pushed by it: 1 by a hand outside, less than 0 from inside.
 */
export function useBeat() {
  const reduced = useReducedMotion();
  const at = useSharedValue(SILENT);
  const push = useSharedValue(0);
  const hit = useCallback(
    (inside = false) => {
      knockOnce();
      if (!reduced) push.set(withSequence(withTiming(inside ? -1.6 : 1, { duration: 35 }), withTiming(0, { duration: 110 })));
    },
    [push, reduced],
  );
  return { at, push, hit };
}

/** Plays a knock in the hand. Stops when the screen is left, covered or put away. */
export function useKnockPlayer() {
  const { at, push, hit } = useBeat();
  const [playing, setPlaying] = useState(false);
  const stopMine = useRef<(() => void) | null>(null);
  const focused = useIsFocused();

  const stop = useCallback(() => stopMine.current?.(), []);
  const play = useCallback(
    (knock: number[]) => {
      stopMine.current?.();
      setPlaying(true);
      at.set(READY);
      stopMine.current = playKnock(
        cleanKnock(knock) ?? [],
        (i) => {
          hit();
          at.set(i);
        },
        () => {
          stopMine.current = null;
          setPlaying(false);
          at.set(SILENT);
        },
      );
    },
    [at, hit],
  );

  useEffect(() => {
    if (!playing) return;
    if (!focused) return stop();
    const sub = AppState.addEventListener("change", (state) => state === "background" && stop());
    return () => sub.remove();
  }, [playing, focused, stop]);
  useEffect(() => stop, [stop]);

  return { play, stop, playing, at, push, hit };
}

export interface Ring {
  key: number;
  x: number;
  y: number;
}

/**
 * Knocking on a door: up to eight taps in four seconds. After a moment of quiet
 * it plays back once, so you feel what they will feel.
 */
export function useKnocking() {
  const { play, stop, playing, at: beat, push, hit } = useKnockPlayer();
  const [times, setTimes] = useState<number[]>([]);
  const [done, setDone] = useState(false);
  const [rings, setRings] = useState<Ring[]>([]);
  // Two fingers can come before the screen is drawn again.
  const latest = useRef(times);
  const quiet = useRef<ReturnType<typeof setTimeout> | null>(null);

  const keep = (next: number[]) => {
    latest.current = next;
    setTimes(next);
  };
  const hush = () => {
    if (quiet.current) clearTimeout(quiet.current);
    quiet.current = null;
  };

  /** Over: nothing is added any more, and nothing plays. */
  const finish = () => {
    hush();
    stop();
    setRings([]);
    setDone(latest.current.length > 0);
  };

  const tap = (at: number, x: number, y: number) => {
    if (done) {
      if (!playing) play(gapsOf(latest.current)!);
      return;
    }
    hush();
    quiet.current = setTimeout(() => {
      finish();
      play(gapsOf(latest.current)!);
    }, QUIET_MS);
    const next = addKnock(latest.current, at);
    if (next === latest.current) return;
    hit();
    keep(next);
    setRings((all) => [...all, { key: next.length, x, y }]);
  };

  const clear = () => {
    keep([]);
    finish();
  };

  useEffect(() => hush, []);

  return {
    knock: useMemo(() => gapsOf(times), [times]),
    done,
    rings,
    at: beat,
    push,
    tap,
    finish,
    clear,
    play,
  };
}

/** On this screen, with the app open: somebody is looking. */
function useInFront(): boolean {
  const focused = useIsFocused();
  const [away, setAway] = useState(AppState.currentState === "background");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => setAway(state === "background"));
    return () => sub.remove();
  }, []);
  return focused && !away;
}

/**
 * The second of the yes. `due` from the moment the host said yes until the door
 * has opened for it. `show`: it stands in front of the page, unless something
 * else is in the way (`ready`). `awake`: somebody looks, so it may begin.
 * `waited`: the answer came while they looked.
 */
export function useNewYes(request: EventRequest | null, ready: boolean) {
  const awake = useInFront();
  const [opened, setOpened] = useState<string | null>(null);
  const yes = request?.status === "approved" ? `${request.id} ${request.answeredAt}` : null;
  // Only asked when the answer changes: it is marked as seen when it begins, not when it ends.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const isNew = useMemo(() => !!request && isNewYes(request), [yes]);
  const due = isNew && opened !== yes;
  const show = due && ready;
  const waited = useRef(false);
  if (request?.status === "pending") waited.current = true;
  useEffect(() => {
    if (show && awake && request) markYesSeen([request]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, awake]);
  return { due, show, awake, waited: waited.current, done: useCallback(() => setOpened(yes), [yes]) };
}
