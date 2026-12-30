import { Easing } from "react-native-reanimated";

/**
 * How things move. Four durations and three curves, for everything.
 *
 * Doors swing on a hinge, lights come on, and what needs you knocks. Nothing
 * else in the app moves by itself.
 */
export const duration = {
  /** A finger goes down. */
  press: 120,
  /** A chip, a tab, a message. */
  quick: 200,
  /** A sheet closes, a dialog opens. */
  room: 280,
  /** A door swings. The slowest thing there is. */
  door: 520,
} as const;

export const ease = {
  /** Coming and going. */
  out: Easing.bezier(0.23, 1, 0.32, 1),
  /** Moving from here to there. */
  inOut: Easing.bezier(0.77, 0, 0.175, 1),
  /** Heavy wood: starts at once, comes to rest slowly. */
  hinge: Easing.bezier(0.3, 0.9, 0.25, 1),
} as const;

export const spring = {
  /** Anything a finger let go of. */
  settle: { duration: 400, dampingRatio: 0.85 },
  /** Must stop where it is told: selections, sheets opening. */
  firm: { duration: 320, dampingRatio: 1 },
} as const;
