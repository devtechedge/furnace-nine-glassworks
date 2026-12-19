import fs from "node:fs";
import { describe, expect, it } from "vitest";
import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  applyTheme,
  nextTheme,
  parseTheme,
  persistTheme,
  readStoredTheme,
  resolveTheme,
  themeActionLabel,
  toggleTheme,
  type ThemeDocument,
  type ThemeStorage,
} from "../ui/theme";

function memoryStorage(initial: Record<string, string> = {}): ThemeStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem(key) {
      return Object.prototype.hasOwnProperty.call(data, key) ? data[key]! : null;
    },
    setItem(key, value) {
      data[key] = value;
    },
  };
}

function fakeDocument(): ThemeDocument & {
  attrs: Map<string, string>;
  colorScheme: string;
  meta: Map<string, string> | null;
} {
  const attrs = new Map<string, string>();
  const meta = new Map<string, string>();
  const state = {
    attrs,
    colorScheme: "",
    meta: meta as Map<string, string> | null,
    documentElement: {
      setAttribute(name: string, value: string) {
        attrs.set(name, value);
      },
      style: {
        get colorScheme() {
          return state.colorScheme;
        },
        set colorScheme(value: string) {
          state.colorScheme = value;
        },
      },
    },
    querySelector(selectors: string) {
      if (selectors !== 'meta[name="theme-color"]') return null;
      return {
        setAttribute(name: string, value: string) {
          meta.set(name, value);
        },
      };
    },
  };
  return state;
}

describe("theme model", () => {
  it("accepts only dark and light and falls back to dark", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("sepia")).toBeNull();
    expect(parseTheme(null)).toBeNull();
    expect(parseTheme(42)).toBeNull();
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme(undefined)).toBe("dark");
    expect(resolveTheme("LIGHT")).toBe("dark");
  });

  it("flips between the two themes", () => {
    expect(nextTheme("dark")).toBe("light");
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme(nextTheme("dark"))).toBe("dark");
  });

  it("labels the action by its destination", () => {
    expect(themeActionLabel("dark")).toBe("Switch to light mode");
    expect(themeActionLabel("light")).toBe("Switch to dark mode");
    expect(THEME_COLORS.dark).toBe("#120c09");
    expect(THEME_COLORS.light).toBe("#dfe5ec");
  });

  it("reads stored preferences defensively", () => {
    const storage = memoryStorage({ [THEME_STORAGE_KEY]: "light" });
    expect(readStoredTheme(storage)).toBe("light");
    storage.data[THEME_STORAGE_KEY] = "bogus";
    expect(readStoredTheme(storage)).toBe("dark");
    delete storage.data[THEME_STORAGE_KEY];
    expect(readStoredTheme(storage)).toBe("dark");
    const throwing: ThemeStorage = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(readStoredTheme(throwing)).toBe("dark");
    expect(readStoredTheme(null)).toBe("dark");
  });

  it("persists the chosen theme and ignores storage failures", () => {
    const storage = memoryStorage();
    persistTheme("light", storage);
    expect(storage.data[THEME_STORAGE_KEY]).toBe("light");
    persistTheme("dark", storage);
    expect(storage.data[THEME_STORAGE_KEY]).toBe("dark");
    const throwing: ThemeStorage = {
      getItem: () => null,
      setItem() {
        throw new Error("quota");
      },
    };
    expect(() => persistTheme("light", throwing)).not.toThrow();
    expect(() => persistTheme("light", null)).not.toThrow();
  });

  it("applies the theme to the root, color-scheme and theme-color meta", () => {
    const doc = fakeDocument();
    expect(applyTheme("light", doc)).toBe("light");
    expect(doc.attrs.get("data-theme")).toBe("light");
    expect(doc.colorScheme).toBe("light");
    expect(doc.meta?.get("content")).toBe(THEME_COLORS.light);
    applyTheme("dark", doc);
    expect(doc.attrs.get("data-theme")).toBe("dark");
    expect(doc.colorScheme).toBe("dark");
    expect(doc.meta?.get("content")).toBe(THEME_COLORS.dark);
    expect(applyTheme("light", null)).toBe("light");
  });

  it("toggles, applies and persists in one step", () => {
    const doc = fakeDocument();
    const storage = memoryStorage();
    expect(toggleTheme("dark", { doc, storage })).toBe("light");
    expect(doc.attrs.get("data-theme")).toBe("light");
    expect(doc.colorScheme).toBe("light");
    expect(storage.data[THEME_STORAGE_KEY]).toBe("light");
    expect(toggleTheme("light", { doc, storage })).toBe("dark");
    expect(doc.attrs.get("data-theme")).toBe("dark");
    expect(storage.data[THEME_STORAGE_KEY]).toBe("dark");
  });
});

describe("theme stylesheet contract", () => {
  const css = fs.readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const resetAt = css.indexOf("*,\n*::before");
  const tokens = css.slice(0, resetAt);
  const components = css.slice(resetAt);

  it("defines dark, light and root token blocks with color-scheme", () => {
    expect(tokens).toContain(":root {");
    expect(tokens).toContain(":root,\n[data-theme=\"dark\"] {\n  color-scheme: dark;");
    expect(tokens).toContain("[data-theme=\"light\"] {\n  color-scheme: light;");
    for (const token of ["--bg:", "--panel:", "--line:", "--text:", "--amber:", "--scroll-thumb:", "--temp-bright:", "--tone-hot:"]) {
      const count = tokens.split(token).length - 1;
      expect(count, token).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps raw colour literals out of component rules", () => {
    const literals = components.match(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g) ?? [];
    expect(literals).toEqual([]);
    const defined = new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    const missing = [...new Set([...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((m) => m[1]))].filter((t) => !defined.has(t));
    expect(missing).toEqual([]);
  });

  it("scopes hover-reveal scrollbars to hover-capable pointers and excludes the document", () => {
    expect(css).toContain("@media (hover: hover) {");
    expect(css).toContain("scrollbar-color: transparent transparent;");
    expect(css).toContain("scrollbar-color: var(--scroll-thumb) transparent;");
    expect(css).toContain(":focus-within");
    expect(css).toContain("::-webkit-scrollbar-button");
    expect(css).toMatch(/::-webkit-scrollbar-button\s*\{[^}]*display:\s*none/);
    expect(css).not.toMatch(/(?:^|[\s,])html:hover/);
    expect(css).not.toMatch(/(?:^|[\s,])body:hover/);
  });

  it("keeps the theme toggle hit target and cross-fade rules intact", () => {
    expect(css).toMatch(/\.icon-btn\.theme-toggle\s*\{[^}]*width:\s*36px;[^}]*height:\s*36px/);
    expect(css).toMatch(/@media \(max-width: 389px\)\s*\{\s*\.brand-text\s*\{\s*display:\s*none;/);
    expect(css).toContain(".theme-toggle .theme-icon");
    expect(css).toMatch(/cubic-bezier\(0\.22, 1, 0\.36, 1\)/);
    expect(css).toContain("scale(0.25)");
    expect(css).toContain("blur(4px)");
    expect(css).toContain("0.3s");
  });

  it("keeps the boot script in sync with the theme module", () => {
    const boot = fs.readFileSync(new URL("../../public/theme-boot.js", import.meta.url), "utf8");
    expect(boot).toContain(THEME_STORAGE_KEY);
    expect(boot).toContain(THEME_COLORS.dark);
    expect(boot).toContain(THEME_COLORS.light);
    expect(boot).toContain('data-theme');
    expect(boot).toContain("colorScheme");
  });
});
