import { getRandomValues } from "expo-crypto";

/** Like Math.random(), but nobody can predict it. For anything that hides something. */
export const secureRandom = (): number =>
  getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
