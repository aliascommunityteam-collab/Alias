import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  readThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  type ResolvedTheme,
  type ThemePreference,
} from "./theme";

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>("system");
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>("light");
  const themeRef = useRef<ThemePreference>("system");

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    let storedPreference: string | null = null;

    try {
      storedPreference = window.localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      // Keep using the system preference when browser storage is unavailable.
    }

    const savedTheme = readThemePreference(storedPreference);
    themeRef.current = savedTheme;
    queueMicrotask(() => setThemeState(savedTheme));

    const applyTheme = () => {
      const nextTheme = resolveTheme(themeRef.current, mediaQuery.matches ? "dark" : "light");
      document.documentElement.classList.toggle("dark", nextTheme === "dark");
      setResolvedTheme(nextTheme);
    };

    applyTheme();
    mediaQuery.addEventListener("change", applyTheme);

    return () => mediaQuery.removeEventListener("change", applyTheme);
  }, []);

  const setTheme = useCallback((nextPreference: ThemePreference) => {
    themeRef.current = nextPreference;
    setThemeState(nextPreference);

    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextPreference);
    } catch {
      // Theme changes still apply for this visit when browser storage is unavailable.
    }

    const systemPreference = window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
    const nextTheme = resolveTheme(nextPreference, systemPreference);
    document.documentElement.classList.toggle("dark", nextTheme === "dark");
    setResolvedTheme(nextTheme);
  }, []);

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme }),
    [theme, resolvedTheme, setTheme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useTheme must be used within a ThemeProvider");
  return context;
}