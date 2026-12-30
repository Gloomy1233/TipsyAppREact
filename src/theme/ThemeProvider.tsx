import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Appearance, View } from "react-native";
import { colorScheme as nwColorScheme } from "nativewind";
import { storage, StorageKeys } from "@/services/storage";
import {
  Palette,
  palettes,
  ThemeName,
  themeVars,
} from "./palette";

export type ThemePreference = ThemeName | "system";

interface ThemeContextValue {
  /** Resolved scheme currently rendered */
  theme: ThemeName;
  /** User preference (may be "system") */
  preference: ThemePreference;
  palette: Palette;
  isDark: boolean;
  setPreference: (pref: ThemePreference) => void;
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

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      preference,
      palette: palettes[theme],
      isDark: theme === "dark",
      setPreference,
    }),
    [theme, preference, setPreference],
  );

  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, themeVars[theme]]} className="bg-app">
        {children}
      </View>
    </ThemeContext.Provider>
  );
}

/** Shows a part of the app in one theme, whatever the user chose. For live mode, which is always night. */
export function ForceTheme({ name, children }: { name: ThemeName; children: React.ReactNode }) {
  const outer = useTheme();
  const value = useMemo<ThemeContextValue>(
    () => ({ ...outer, theme: name, palette: palettes[name], isDark: name === "dark" }),
    [outer, name],
  );
  return (
    <ThemeContext.Provider value={value}>
      <View style={[{ flex: 1 }, themeVars[name]]} className="bg-app">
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
