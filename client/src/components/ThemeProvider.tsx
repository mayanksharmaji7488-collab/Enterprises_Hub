import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type ThemeMode = "light" | "dark" | "system";
export type AccentColor = "zinc" | "rose" | "blue" | "green" | "orange";

type ResolvedTheme = "light" | "dark";

interface ThemePreferences {
  mode: ThemeMode;
  accent: AccentColor;
}

interface ThemeContextValue extends ThemePreferences {
  setMode: (mode: ThemeMode) => void;
  setAccent: (accent: AccentColor) => void;
}

const STORAGE_KEY = "enterprisehub-appearance";
const DEFAULT_PREFERENCES: ThemePreferences = {
  mode: "system",
  accent: "blue",
};

const isThemeMode = (value: unknown): value is ThemeMode =>
  value === "light" || value === "dark" || value === "system";

const isAccentColor = (value: unknown): value is AccentColor =>
  value === "zinc" ||
  value === "rose" ||
  value === "blue" ||
  value === "green" ||
  value === "orange";

function readPreferences(): ThemePreferences {
  if (typeof window === "undefined") {
    return DEFAULT_PREFERENCES;
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return DEFAULT_PREFERENCES;

    const parsed: unknown = JSON.parse(stored);
    if (!parsed || typeof parsed !== "object") return DEFAULT_PREFERENCES;

    const candidate = parsed as Partial<ThemePreferences>;
    return {
      mode: isThemeMode(candidate.mode)
        ? candidate.mode
        : DEFAULT_PREFERENCES.mode,
      accent: isAccentColor(candidate.accent)
        ? candidate.accent
        : DEFAULT_PREFERENCES.accent,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<ThemePreferences>(readPreferences);
  const [systemIsDark, setSystemIsDark] = useState(() => {
    if (typeof window === "undefined" || !window.matchMedia) return true;
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });

  const resolvedTheme: ResolvedTheme =
    preferences.mode === "system"
      ? systemIsDark
        ? "dark"
        : "light"
      : preferences.mode;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;

    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemIsDark(event.matches);
    };

    setSystemIsDark(mediaQuery.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme;
    root.dataset.accent = preferences.accent;
    root.style.colorScheme = resolvedTheme;

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
    } catch (error) {
      // The active theme still works for this session if storage is unavailable.
      console.warn("Could not persist EnterpriseHub appearance preferences:", error);
    }
  }, [preferences, resolvedTheme]);

  const setMode = useCallback((mode: ThemeMode) => {
    setPreferences((current) => ({ ...current, mode }));
  }, []);

  const setAccent = useCallback((accent: AccentColor) => {
    setPreferences((current) => ({ ...current, accent }));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      ...preferences,
      setMode,
      setAccent,
    }),
    [preferences, setMode, setAccent],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used inside ThemeProvider.");
  }
  return context;
}
