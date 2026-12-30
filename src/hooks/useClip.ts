import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useIsFocused } from "@react-navigation/native";
import { useVideoPlayer, type VideoPlayer } from "expo-video";
import { useReducedMotion } from "react-native-reanimated";

export interface Clip {
  player: VideoPlayer;
  playing: boolean;
  muted: boolean;
  failed: boolean;
  /** In seconds. 0 until it is known. */
  length: number;
  togglePlay: () => void;
  toggleSound: () => void;
}

/**
 * A short video that plays by itself: without sound, over and over, and only
 * while somebody can see it. With reduced motion it waits for a tap.
 * Draw it with `ClipView`, and its buttons with `ClipButtons`.
 */
export function useClip(url: string | null, active = true): Clip {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const [wanted, setWanted] = useState(!reduced);
  const [muted, setMuted] = useState(true);
  const player = useVideoPlayer(url, (p) => {
    p.loop = true;
    p.muted = true;
  });
  // Asked, not only listened to: a video on the phone is ready before anybody listens.
  const [status, seconds] = useSyncExternalStore(
    useCallback(
      (changed) => {
        const subs = [player.addListener("statusChange", changed), player.addListener("sourceLoad", changed)];
        return () => subs.forEach((sub) => sub.remove());
      },
      [player],
    ),
    () => `${player.status} ${player.duration || 0}`,
  ).split(" ");
  const failed = status === "error";
  const playing = !!url && wanted && active && focused && !failed;

  useEffect(() => {
    if (playing) player.play();
    else player.pause();
  }, [player, playing]);

  return {
    player,
    playing,
    muted,
    failed,
    length: status === "readyToPlay" ? Number(seconds) : 0,
    togglePlay: () => setWanted((on) => !on),
    toggleSound: () => {
      player.muted = !muted;
      setMuted(!muted);
    },
  };
}
