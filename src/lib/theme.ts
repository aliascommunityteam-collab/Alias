export type ThemePreference = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "alias-admin-theme";

export function isThemePreference(value: string): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

export function readThemePreference(value: string | null): ThemePreference {
  return value !== null && isThemePreference(value) ? value : "system";
}

export function resolveTheme(
  preference: ThemePreference,
  systemPreference: ResolvedTheme,
): ResolvedTheme {
  return preference === "system" ? systemPreference : preference;
}