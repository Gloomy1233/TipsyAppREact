import { Easing, FadeInDown, FadeInRight, FadeInUp, SlideInLeft, ZoomIn, ZoomOut } from "react-native-reanimated";

/**
 * How things move. Four durations and three curves, for everything.
 * What appears pops or slides in from where it belongs (`arrive`). Nothing only fades.
 *
 * Doors swing on a hinge, lights come on, and what needs you taps twice. Nothing
 * else in the app moves by itself, with one exception: a party that is on right now
 * and mine. `Beat` dances on it, and `PartyLights` swing over live mode until the
 * last songs: for a while each time you come to the page, then they rest (`useSway`).
 * Nothing moves without an end. `Burst` is for what people did: let in, arrived, met, a row, a house.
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
  /** Something was chosen, or arrived: it overshoots a little. Only for small things. */
  pop: { duration: 520, dampingRatio: 0.55 },
  /** Must stop where it is told: selections, sheets opening. */
  firm: { duration: 320, dampingRatio: 1 },
} as const;

/** How something comes and goes. Reanimated leaves the movement out when the phone asks for less. */
export const arrive = {
  /** A badge, a mark, a face: from nothing, past its size, and back. */
  pop: ZoomIn.springify().duration(spring.pop.duration).dampingRatio(spring.pop.dampingRatio),
  /** After the bottle has stopped. */
  late: ZoomIn.delay(1900).springify().duration(spring.pop.duration).dampingRatio(spring.pop.dampingRatio),
  /** A bar that fills, from its own left edge. */
  side: SlideInLeft.springify().duration(spring.settle.duration).dampingRatio(1),
  /** The next step of several. */
  next: FadeInRight.springify().duration(spring.settle.duration).dampingRatio(0.8),
  /** A message, from the top. */
  drop: FadeInUp.springify().duration(spring.pop.duration).dampingRatio(0.65),
  /** A card or a row: up from below. */
  rise: FadeInDown.springify().duration(spring.settle.duration).dampingRatio(0.75),
} as const;
export const leave = {
  pop: ZoomOut.duration(duration.press),
} as const;
