import React, { createContext, useContext } from "react";
import { Platform, useWindowDimensions } from "react-native";
import { useAuthStore } from "@/store/authStore";

/** From here on a browser shows places at its side and not at its foot, and pages stand in columns. */
export const MEDIUM = 768;
/** From here on the places at the side have their names beside them. */
export const WIDE = 1180;
/** A page with two columns of its own needs this much. */
export const TWO_COLUMNS = 860;
const RAIL = 88;
const SIDE = 248;

const Frame = createContext<number | null>(null);

/** For a part of a page that has less room than the page. */
export const FrameWidth = ({ width, children }: { width: number; children: React.ReactNode }) => (
  <Frame.Provider value={width}>{children}</Frame.Provider>
);

/**
 * The room a page has. On a phone that is the window; in a browser, the column
 * the page stands in. Ask this and never the window, or things run out of their column.
 */
export function useFrame() {
  const { width, height } = useWindowDimensions();
  const frame = useContext(Frame);
  return { width: frame ?? width, height };
}

/** How the places to be are shown: the bar at the foot, a narrow rail, or a wide side. */
export function useNav(): { kind: "foot" | "rail" | "side"; width: number } {
  const { width } = useWindowDimensions();
  const inside = useAuthStore((s) => !!s.userId && !s.profileMissing);
  if (Platform.OS !== "web" || !inside || width < MEDIUM) return { kind: "foot", width: 0 };
  return width < WIDE ? { kind: "rail", width: RAIL } : { kind: "side", width: SIDE };
}

/** More than a phone held upright. */
const ROOMY = 600;

/** How someone gets in: as on a phone, in a column in the middle, or next to a picture of the night. */
export function useWayIn(): "phone" | "column" | "beside" {
  const { width } = useWindowDimensions();
  return width >= TWO_COLUMNS ? "beside" : width >= ROOMY ? "column" : "phone";
}

const SIDE_PADDING = 20;
/** No card gets narrower than on a small phone. */
const CARD = 300;

/** Cards side by side: how many, and how wide each is. One on a phone. */
export function useCards(narrowest = CARD, most = 4) {
  const { width } = useFrame();
  const fit = Math.floor((width - SIDE_PADDING) / (narrowest + SIDE_PADDING));
  const columns = Math.min(most, Math.max(1, fit));
  return { columns, width: Math.floor((width - SIDE_PADDING) / columns) - SIDE_PADDING };
}
