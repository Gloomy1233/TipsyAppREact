import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Whether TalkBack or VoiceOver is on. What moves on by itself waits for them. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let gone = false;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((now) => !gone && setOn(now))
      // Not knowing is the same as off.
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener("screenReaderChanged", setOn);
    return () => {
      gone = true;
      sub.remove();
    };
  }, []);
  return on;
}
