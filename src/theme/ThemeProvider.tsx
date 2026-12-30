import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Appearance, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { colorScheme as nwColorScheme } from "nativewind";
import { storage, StorageKeys } from "@/services/storage";
import {
  alpha,
  type LookName,
  type PaintName,
  type Palette,
  palettes,
  type ThemeName,
  themeVars,
} from "./palette";

export type ThemePreference = ThemeName | "system";

interface ThemeContextValue {
  /** Resolved scheme currently rendered */
  theme: ThemeName;
  /** User preference (may be "system") */
  preference: ThemePreference;
  /** Painted or lit. Works with both themes. */
  look: LookName;
  /** False until someone has chosen, on a phone that never ran the app. */
  lookChosen: boolean;
  palette: Palette;
  isDark: boolean;
  setPreference: (pref: ThemePreference) => void;
  /** Shows a look. On the first screen it isn't final until `confirmLook`. */
  setLook: (look: LookName) => void;
  confirmLook: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

const resolve = (pref: ThemePreference): ThemeName => {
  if (pref === "system") {
    return Appearance.getColorScheme() === "light" ? "light" : "dark";
  }
  return pref;
};

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => {
    const saved = storage.getString(StorageKeys.themePreference);
    return saved === "light" || saved === "dark" || saved === "system"
      ? saved
      : "system";
  });
  const [theme, setTheme] = useState<ThemeName>(() => resolve(preference));
  const [look, showLook] = useState<LookName>(() =>
    storage.getString(StorageKeys.look) === "neon" ? "neon" : "pastel",
  );
  const [lookChosen, setLookChosen] = useState(() => !!storage.getString(StorageKeys.look));

  useEffect(() => {
    // The preference, not the theme it leads to: this also sets the look of the
    // system's own dialogs, and naming a theme here would stop the phone from
    // telling us when its day turns into night.
    nwColorScheme.set(preference);
    if (preference !== "system") {
      setTheme(preference);
      return;
    }
    setTheme(resolve("system"));
    const sub = Appearance.addChangeListener(({ colorScheme }) => {
      setTheme(colorScheme === "light" ? "light" : "dark");
    });
    return () => sub.remove();
  }, [preference]);

  const setPreference = useCallback((pref: ThemePreference) => {
    setPreferenceState(pref);
    storage.set(StorageKeys.themePreference, pref);
  }, []);

  const setLook = useCallback(
    (next: LookName) => {
      showLook(next);
      if (lookChosen) storage.set(StorageKeys.look, next);
    },
    [lookChosen],
  );
  const confirmLook = useCallback(() => {
    storage.set(StorageKeys.look, look);
    setLookChosen(true);
  }, [look]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      preference,
      look,
      lookChosen,
      palette: palettes[look][theme],
      isDark: theme === "dark",
      setPreference,
      setLook,
      confirmLook,
    }),
    [theme, preference, look, lookChosen, setPreference, setLook, confirmLook],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, themeVars[look][theme]]} className="bg-app">
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

/**
 * Shows a part of the app in one theme or look, whatever the user chose: live
 * mode is always night, and the first screen shows both looks side by side.
 */
export function ForceTheme({
  name,
  look,
  style = { flex: 1 },
  children,
}: {
  name?: ThemeName;
  look?: LookName;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const outer = useTheme();
  const theme = name ?? outer.theme;
  const shown = look ?? outer.look;
  const value = useMemo<ThemeContextValue>(
    () => ({ ...outer, theme, look: shown, palette: palettes[shown][theme], isDark: theme === "dark" }),
    [outer, theme, shown],
  );
  return (
    <ThemeContext.Provider value={value}>
      <View style={[style, themeVars[shown][theme]]} className="bg-app">
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used inside ThemeProvider");
  return ctx;
}

/** For what floats above the page: sheets, messages, a card on the map. Nothing else has a shadow. */
export function useShadow() {
  const { palette } = useTheme();
  return useMemo(
    () => ({
      shadowColor: palette.shadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: palette.shadowOpacity,
      shadowRadius: 18,
      elevation: 8,
    }),
    [palette],
  );
}

/**
 * The light around something lit, in its own color. In pastel there is none:
 * paint doesn't glow. `reach` is how far it goes, about half the size of what
 * is lit.
 */
export function useGlow() {
  const { palette } = useTheme();
  return useCallback(
    (paint: PaintName, reach = 14): ViewStyle | undefined => {
      if (!palette.glow) return undefined;
      const color = palette.paint[paint];
      return {
        boxShadow: `0 0 ${reach}px ${alpha(color, 0.75 * palette.glow)}, 0 0 ${reach * 2.4}px ${alpha(color, 0.35 * palette.glow)}`,
      };
    },
    [palette],
  );
}

/** The same for words. By day they are ink, and ink doesn't glow either. */
export function useTextGlow() {
  // Text also stands on the error screen, which is outside every theme.
  const palette = useContext(ThemeContext)?.palette;
  return useCallback(
    (paint: PaintName, reach = 14): TextStyle | undefined =>
      palette?.glow === 1
        ? {
            textShadowColor: alpha(palette.paint[paint], 0.85),
            textShadowRadius: reach,
            textShadowOffset: { width: 0, height: 0 },
          }
        : undefined,
    [palette],
  );
}
