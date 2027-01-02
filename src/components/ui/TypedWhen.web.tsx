import React, { useEffect, useState } from "react";
import { useTheme } from "@/theme/ThemeProvider";
import type { TypedWhenProps } from "./TypedWhen";

/** The browser's own field for a day or an hour: to type in, or to pick from. */
export function TypedWhen({ label, mode, value, min, max, onChange }: TypedWhenProps) {
  const { palette } = useTheme();
  // What is being typed: "0019-05-02" on the way to 1998 is no answer yet.
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <input
      className="typed-when"
      type={mode}
      aria-label={label}
      value={text}
      min={min}
      max={max}
      onChange={({ target }) => {
        setText(target.value);
        if (target.value && target.validity.valid) onChange(target.value);
      }}
      onBlur={() => setText(value)}
      style={{
        flex: 1,
        minWidth: 0,
        position: "relative",
        height: 48,
        padding: 0,
        border: 0,
        background: "transparent",
        color: text ? palette.ink : palette.inkFaint,
        font: "16px var(--font-sans)",
        fontFamily: "var(--font-sans)",
        colorScheme: palette.isDark ? "dark" : "light",
      }}
    />
  );
}
