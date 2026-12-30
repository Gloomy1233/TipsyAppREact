import { en } from "./en";

/** Another language is another object of this shape. */
export type Copy = typeof en;

export const copy: Copy = en;
