/**
 * Theme helpers shared by the toggle, the unit tests and the blocking boot
 * script's contract. Dark is the default night-shift look; light is a cool
 * titanium-silver alternative. The choice persists in localStorage so the
 * inline head script can restore it before first paint.
 */
export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "furnace-nine:theme:v1";

export const THEME_COLORS: Record<Theme, string> = {
  dark: "#120c09",
  light: "#dfe5ec",
};

export interface ThemeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface ThemeDocument {
  documentElement: {
    setAttribute(name: string, value: string): void;
    style: { colorScheme: string };
  };
  querySelector(selectors: string): { setAttribute(name: string, value: string): void } | null;
}

/** Accept only the two supported theme names. */
export function parseTheme(raw: unknown): Theme | null {
  return raw === "light" || raw === "dark" ? raw : null;
}

/** Turn whatever storage returned into a usable theme, defaulting to dark. */
export function resolveTheme(raw: unknown): Theme {
  return parseTheme(raw) ?? "dark";
}

export function nextTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}

/** The icon shows the destination: a sun while dark, a moon while light. */
export function themeActionLabel(theme: Theme): string {
  return theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
}

function browserStorage(): ThemeStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredTheme(storage: ThemeStorage | null = browserStorage()): Theme {
  if (!storage) return "dark";
  try {
    return resolveTheme(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "dark";
  }
}

export function persistTheme(theme: Theme, storage: ThemeStorage | null = browserStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Private or hardened contexts may refuse storage; the toggle still works.
  }
}

/** Apply the theme to the document root and its theme-color meta tag. */
export function applyTheme(
  theme: Theme,
  doc: ThemeDocument | null = typeof document === "undefined" ? null : (document as unknown as ThemeDocument),
): Theme {
  if (!doc) return theme;
  const root = doc.documentElement;
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
  const meta = doc.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", THEME_COLORS[theme]);
  return theme;
}

export interface ToggleDeps {
  doc?: ThemeDocument | null;
  storage?: ThemeStorage | null;
}

/** Flip the theme, apply it and persist it in one call. Returns the new theme. */
export function toggleTheme(current: Theme, deps: ToggleDeps = {}): Theme {
  const next = nextTheme(current);
  applyTheme(next, deps.doc ?? (typeof document === "undefined" ? null : (document as unknown as ThemeDocument)));
  persistTheme(next, deps.storage ?? browserStorage());
  return next;
}
