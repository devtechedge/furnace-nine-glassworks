import { expect, test } from "@playwright/test";
import { QUALITY_QUERY, gotoApp, trackErrors } from "./helpers";

const THEME_KEY = "furnace-nine:theme:v1";

test("theme toggle switches palettes, cross-fades icons and persists before paint", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, QUALITY_QUERY);

  // The blocking boot script is the first script in <head> and is not deferred.
  const boot = await page.evaluate(() => {
    const first = document.head.querySelector("script");
    return first
      ? {
          src: first.getAttribute("src"),
          type: first.getAttribute("type"),
          defer: first.hasAttribute("defer"),
          async: first.hasAttribute("async"),
        }
      : null;
  });
  expect(boot).toEqual({ src: "/theme-boot.js", type: null, defer: false, async: false });

  const toggle = page.getByTestId("theme-toggle");
  const rootTheme = () => page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  const metaTheme = () => page.locator('meta[name="theme-color"]').getAttribute("content");
  const structure = await page.evaluate(() => {
    const actions = document.querySelector(".topbar-actions");
    const btn = document.querySelector('[data-testid="theme-toggle"]');
    const sun = document.querySelector(".theme-icon-sun");
    const moon = document.querySelector(".theme-icon-moon");
    if (!actions || !btn || !sun || !moon) return null;
    const rect = btn.getBoundingClientRect();
    const sunStyle = getComputedStyle(sun);
    const moonStyle = getComputedStyle(moon);
    return {
      isLast: actions.lastElementChild === btn,
      width: rect.width,
      height: rect.height,
      sun: { opacity: sunStyle.opacity, transform: sunStyle.transform, filter: sunStyle.filter },
      moon: { opacity: moonStyle.opacity, transform: moonStyle.transform, filter: moonStyle.filter },
      transitionDuration: sunStyle.transitionDuration,
      transitionTiming: sunStyle.transitionTimingFunction,
      cssVars: {
        bg: getComputedStyle(document.documentElement).getPropertyValue("--bg").trim(),
        text: getComputedStyle(document.documentElement).getPropertyValue("--text").trim(),
      },
    };
  });
  expect(structure, "theme toggle rendered inside the top bar").not.toBeNull();
  expect(structure!.isLast, "theme toggle is the rightmost top-bar action").toBe(true);
  expect(structure!.width).toBeGreaterThanOrEqual(36);
  expect(structure!.height).toBeGreaterThanOrEqual(36);
  expect(structure!.transitionDuration).toContain("0.3s");
  expect(structure!.transitionTiming).toContain("cubic-bezier(0.22, 1, 0.36, 1)");

  // Dark is the default night-shift palette.
  await expect(toggle).toHaveAttribute("aria-label", "Switch to light mode");
  await expect(toggle).toHaveAttribute("title", "Switch to light mode");
  expect(await rootTheme()).toBe("dark");
  expect(await metaTheme()).toBe("#120c09");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("dark");
  expect(structure!.sun).toEqual({ opacity: "1", transform: "matrix(1, 0, 0, 1, 0, 0)", filter: "blur(0px)" });
  expect(structure!.moon.opacity).toBe("0");
  expect(structure!.moon.transform).toBe("matrix(0.25, 0, 0, 0.25, 0, 0)");
  expect(structure!.moon.filter).toBe("blur(4px)");
  expect(structure!.cssVars).toEqual({ bg: "#0b0807", text: "#f6ead9" });

  // Switch to the cool titanium-silver light palette.
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-label", "Switch to dark mode");
  await expect(toggle).toHaveAttribute("title", "Switch to dark mode");
  expect(await rootTheme()).toBe("light");
  expect(await metaTheme()).toBe("#dfe5ec");
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe("light");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("light");
  const light = await page.evaluate(() => {
    const root = getComputedStyle(document.documentElement);
    const card = document.querySelector(".card");
    return {
      bg: root.getPropertyValue("--bg").trim(),
      text: root.getPropertyValue("--text").trim(),
      bodyBg: getComputedStyle(document.body).backgroundColor,
      cardText: card ? getComputedStyle(card).color : null,
    };
  });
  expect(light.bg).toBe("#dde4ec");
  expect(light.text).toBe("#121b25");
  expect(light.bodyBg).toBe("rgb(221, 228, 236)");
  expect(light.bodyBg).not.toBe("rgb(255, 255, 255)");
  expect(light.cardText).toBe("rgb(18, 27, 37)");

  // Software rasterisers can deliver frames late; poll until the 0.3s cross-fade settles.
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const sun = document.querySelector(".theme-icon-sun");
          const moon = document.querySelector(".theme-icon-moon");
          if (!sun || !moon) return null;
          const sunStyle = getComputedStyle(sun);
          const moonStyle = getComputedStyle(moon);
          return {
            sun: { opacity: sunStyle.opacity, filter: sunStyle.filter },
            moon: { opacity: moonStyle.opacity, filter: moonStyle.filter },
          };
        }),
      { timeout: 30000, message: "sun and moon icons should finish their cross-fade" },
    )
    .toEqual({
      sun: { opacity: "0", filter: "blur(4px)" },
      moon: { opacity: "1", filter: "blur(0px)" },
    });

  // Reload: the stored choice is already on <html> before React mounts.
  await page.reload({ waitUntil: "domcontentloaded" });
  const bootstrapped = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    colorScheme: document.documentElement.style.colorScheme,
    meta: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
  }));
  expect(bootstrapped).toEqual({ theme: "light", colorScheme: "light", meta: "#dfe5ec" });
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });
  await expect(toggle).toHaveAttribute("aria-label", "Switch to dark mode");
  expect(await rootTheme()).toBe("light");

  // And back to dark, persisted across another reload.
  await toggle.click();
  await page.waitForTimeout(420);
  expect(await rootTheme()).toBe("dark");
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME_KEY)).toBe("dark");
  await page.reload({ waitUntil: "domcontentloaded" });
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe("dark");
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });
  await expect(toggle).toHaveAttribute("aria-label", "Switch to light mode");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("hardened headers, share metadata and hover-reveal scrollbars hold under the CSP", async ({ page }) => {
  const errors = trackErrors(page);
  const response = await page.goto(`/${QUALITY_QUERY}`, { waitUntil: "domcontentloaded" });
  expect(response, "document response").not.toBeNull();
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("default-src 'self'");
  expect(headers["content-security-policy"]).toContain("script-src 'self'");
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["permissions-policy"]).toContain("camera=()");
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });

  const meta = await page.evaluate(() => {
    const content = (selector: string, attr = "content") => document.querySelector(selector)?.getAttribute(attr) ?? null;
    return {
      description: content('meta[name="description"]'),
      colorScheme: content('meta[name="color-scheme"]'),
      canonical: content('link[rel="canonical"]', "href"),
      ogType: content('meta[property="og:type"]'),
      ogSite: content('meta[property="og:site_name"]'),
      ogUrl: content('meta[property="og:url"]'),
      ogTitle: content('meta[property="og:title"]'),
      ogDescription: content('meta[property="og:description"]'),
      ogImage: content('meta[property="og:image"]'),
      ogImageW: content('meta[property="og:image:width"]'),
      ogImageH: content('meta[property="og:image:height"]'),
      ogImageAlt: content('meta[property="og:image:alt"]'),
      twitterCard: content('meta[name="twitter:card"]'),
      twitterImage: content('meta[name="twitter:image"]'),
      favicon: content('link[rel="icon"]', "href"),
    };
  });
  expect(meta.description).toContain("glassblowing hotshop at night");
  expect(meta.colorScheme).toBe("dark light");
  expect(meta.canonical).toBe("https://furnace-nine-glassworks.vercel.app/");
  expect(meta.ogType).toBe("website");
  expect(meta.ogSite).toBe("FURNACE NINE");
  expect(meta.ogUrl).toBe("https://furnace-nine-glassworks.vercel.app/");
  expect(meta.ogTitle).toBe("FURNACE NINE: The Glassmaker's Night Shift");
  expect(meta.ogDescription).toBe("Shape the heat. Save the light. A procedural glassblowing hotshop at night.");
  expect(meta.ogImage).toBe("https://furnace-nine-glassworks.vercel.app/social-preview.png");
  expect(meta.ogImageW).toBe("1280");
  expect(meta.ogImageH).toBe("640");
  expect(meta.ogImageAlt).toContain("FURNACE NINE");
  expect(meta.twitterCard).toBe("summary_large_image");
  expect(meta.twitterImage).toBe(meta.ogImage);
  expect(meta.favicon).toBe("/favicon.svg");

  const robots = await page.request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Allow: /");
  const social = await page.request.get("/social-preview.png");
  expect(social.status()).toBe(200);
  expect(social.headers()["content-type"]).toBe("image/png");
  const socialBytes = (await social.body()).byteLength;
  expect(socialBytes, "social preview under 1 MB").toBeGreaterThan(20_000);
  expect(socialBytes).toBeLessThan(1_000_000);

  // Overlay scrollbars stay hidden until the pane is hovered or holds focus.
  const paneColor = (selector: string) =>
    page.locator(selector).evaluate((el) => {
      const style = getComputedStyle(el);
      return { width: style.scrollbarWidth, color: style.scrollbarColor };
    });
  const cleared = "rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)";
  const thumb = "rgba(201, 216, 232, 0.45) rgba(0, 0, 0, 0)";
  expect(await paneColor(".hud-right")).toEqual({ width: "thin", color: cleared });
  expect(await paneColor(".hud-left")).toEqual({ width: "thin", color: cleared });

  await page.locator(".hud-right").hover();
  await expect.poll(async () => (await paneColor(".hud-right")).color).toBe(thumb);
  await page.mouse.move(720, 450);
  await expect.poll(async () => (await paneColor(".hud-right")).color).toBe(cleared);

  await page.getByTestId("primary-action").focus();
  await expect.poll(async () => (await paneColor(".hud-left")).color).toBe(thumb);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await expect.poll(async () => (await paneColor(".hud-left")).color).toBe(cleared);

  // The document itself never paints a hover-gated scrollbar.
  const docScrollbar = await page.evaluate(() => ({
    root: getComputedStyle(document.documentElement).scrollbarColor,
    body: getComputedStyle(document.body).scrollbarColor,
  }));
  expect(docScrollbar).toEqual({ root: "auto", body: "auto" });
  await page.locator(".hud-right").hover();
  const docAfterHover = await page.evaluate(() => ({
    root: getComputedStyle(document.documentElement).scrollbarColor,
    body: getComputedStyle(document.body).scrollbarColor,
  }));
  expect(docAfterHover).toEqual({ root: "auto", body: "auto" });
  expect(errors, errors.join("\n")).toEqual([]);
});
