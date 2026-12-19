import { expect, test, type Page } from "@playwright/test";
import {
  STORAGE_KEY,
  expectLiveCanvas,
  expectNoHorizontalOverflow,
  gotoApp,
  primaryLabel,
  readNumber,
  readStoredSpecimens,
  seedArchive,
  trackErrors,
  waitForStage,
  buildSpecimen,
} from "./helpers";

/** Tap the primary action on the touch sheet. */
async function tapPrimary(page: Page): Promise<void> {
  await page.getByTestId("primary-action").tap();
}

/** Press and hold the primary action until the stage advances. */
async function holdPrimaryUntil(page: Page, stage: string, timeout: number): Promise<void> {
  const primary = page.getByTestId("primary-action");
  await primary.dispatchEvent("pointerdown", {
    pointerId: 11,
    pointerType: "touch",
    isPrimary: true,
    button: 0,
    buttons: 1,
    bubbles: true,
    cancelable: true,
  });
  try {
    await waitForStage(page, stage, timeout);
  } finally {
    await primary.dispatchEvent("pointerup", {
      pointerId: 11,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      buttons: 0,
      bubbles: true,
      cancelable: true,
    });
  }
}

/** Expand the bottom sheet and open one of its tabs. */
async function openSheetTab(page: Page, tab: "stage" | "tools" | "controls" | "readings"): Promise<void> {
  const toggle = page.getByTestId("sheet-toggle");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await page.getByTestId(`sheet-tab-${tab}`).tap();
  await expect(page.getByTestId(`sheet-tab-${tab}`)).toHaveAttribute("aria-selected", "true");
}

async function closeSheet(page: Page): Promise<void> {
  await page.getByTestId("sheet-toggle").tap();
  await expect(page.getByTestId("sheet-toggle")).toHaveAttribute("aria-expanded", "false");
}

test("phone layout boots with strip, camera row and a tabbed bottom sheet", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, "/?quality=medium");
  await expectLiveCanvas(page);
  await expectNoHorizontalOverflow(page);

  // Desktop chrome is replaced by the phone layout.
  await expect(page.getByTestId("topbar")).toBeVisible();
  await expect(page.locator(".hud-right")).toBeHidden();
  await expect(page.locator(".hud-left")).toBeHidden();
  await expect(page.getByTestId("camera-bar").first()).toBeVisible();
  await expect(page.getByTestId("mobile-strip")).toBeVisible();
  await expect(page.getByTestId("mobile-guidance")).toContainText("Slide the blowpipe into Furnace Nine");
  await expect(page.locator(".stage-pill")).toContainText("01 / 08");
  await expect(page.getByTestId("camera-overview")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("mobile-sheet")).toBeVisible();
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gather glass");
  await expect(page.getByTestId("sheet-toggle")).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByTestId("sheet-tab-stage")).toHaveCount(0);

  // The bottom sheet opens on the stage tab.
  await openSheetTab(page, "stage");
  await expect(page.locator(".stage-dots")).toBeVisible();
  await expect(page.locator(".stage-dots li")).toHaveCount(8);
  await expect(page.locator(".stage-dots li.is-active")).toHaveCount(1);
  await expect(page.locator(".stage-dots li.is-upcoming")).toHaveCount(7);
  await expect(page.locator(".sheet-stage .guide-text")).toBeVisible();
  await expect(page.getByTestId("mobile-reset")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Tools tab: pick the shears from the grid.
  await page.getByTestId("sheet-tab-tools").tap();
  await expect(page.getByTestId("tool-shears")).toBeVisible();
  await page.getByTestId("tool-shears").tap();
  await expect(page.getByTestId("tool-shears")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".sheet-tools .tool-blurb")).toContainText("Shears");

  // Controls tab drives form, colour, pressure and rotation with touch targets.
  await page.getByTestId("sheet-tab-controls").tap();
  await page.getByTestId("form-bulbous").tap();
  await expect(page.getByTestId("form-bulbous")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("colour-seagreen").tap();
  await expect(page.getByTestId("colour-seagreen")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("pressure-slider").fill("0.85");
  await expect(page.getByTestId("pressure-target")).toHaveText("10.2 kPa");
  await page.getByTestId("rotation-slider").fill("60");
  await expect(page.getByTestId("rotation-value")).toHaveText("60 rpm");

  // Readings tab shows the live numbers, then the sheet collapses.
  await page.getByTestId("sheet-tab-readings").tap();
  await expect(page.getByTestId("temp-value")).toBeVisible();
  await expect(page.getByTestId("fill-value")).toBeVisible();
  await closeSheet(page);
  await expect(page.getByTestId("sheet-tab-readings")).toHaveCount(0);

  // Camera strip buttons switch preset.
  await page.getByTestId("camera-furnace").tap();
  await expect(page.getByTestId("camera-furnace")).toHaveAttribute("aria-pressed", "true");
  await expectNoHorizontalOverflow(page);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("phone runs a guided piece from gather to reveal using touch controls", async ({ page }) => {
  test.setTimeout(180000);
  const errors = trackErrors(page);
  await gotoApp(page, "/?quality=low");
  await expectLiveCanvas(page);
  await expectNoHorizontalOverflow(page);

  // 1. Gather with a thumb tap.
  await tapPrimary(page);
  await waitForStage(page, "centre", 15000);
  await expect(page.locator(".stage-pill")).toContainText("02 / 08");
  await expect(page.getByTestId("camera-bench")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Hold to centre");
  await openSheetTab(page, "readings");
  expect(await readNumber(page, "temp-value"), "gather collects hot glass").toBeGreaterThan(1000);
  expect(await readNumber(page, "fill-value")).toBeLessThan(20);
  await closeSheet(page);

  // 2. Centre with a touch hold.
  await holdPrimaryUntil(page, "blow", 20000);
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Hold to blow");
  await expect(page.locator(".stage-pill")).toContainText("03 / 08");

  // 3. Blow with a longer touch hold.
  await holdPrimaryUntil(page, "shape", 60000);
  await expect(page.locator(".stage-pill")).toContainText("04 / 08");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Apply wood block");

  // 4. Shape: keep the Tools sheet open and tap the pinned primary action after
  // each pick, so three passes across two tools reach the reheat stage.
  await openSheetTab(page, "tools");
  await page.getByTestId("tool-block").tap();
  await tapPrimary(page);
  await page.waitForTimeout(500);
  await page.getByTestId("tool-jacks").tap();
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Apply jacks");
  await tapPrimary(page);
  await page.waitForTimeout(500);
  await expect(page.getByTestId("primary-action")).toHaveAttribute("data-stage", "shape");
  await page.getByTestId("tool-block").tap();
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Apply wood block");
  await tapPrimary(page);
  await waitForStage(page, "reheat", 15000);
  await expect(page.locator(".stage-pill")).toContainText("05 / 08");
  await closeSheet(page);

  // 5. Reheat: one tap sends the pipe to the glory hole.
  await tapPrimary(page);
  await waitForStage(page, "finish", 15000);
  await expect(page.locator(".stage-pill")).toContainText("06 / 08");

  // 6. Finish: switch to the jacks and narrow the neck until transfer opens.
  await openSheetTab(page, "tools");
  await page.getByTestId("tool-jacks").tap();
  await closeSheet(page);
  let ready = false;
  for (let i = 0; i < 8; i++) {
    const label = await primaryLabel(page);
    if (/Transfer to lehr/i.test(label)) {
      ready = true;
      break;
    }
    await tapPrimary(page);
    await page.waitForTimeout(650);
  }
  expect(ready, "jacks should open the transfer action").toBe(true);
  await tapPrimary(page);
  await waitForStage(page, "anneal", 15000);
  await expect(page.locator(".stage-pill")).toContainText("07 / 08");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Anneal at 4x speed");

  // 7. Anneal: tap once for 4x speed, then wait for the lehr cycle.
  await tapPrimary(page);
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Switch to 1x speed");
  await waitForStage(page, "reveal", 30000);

  // 8. Reveal: the sheet opens itself on the stage tab with the finished piece.
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Start a new piece");
  await expect(page.getByTestId("sheet-toggle")).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByTestId("sheet-tab-stage")).toHaveAttribute("aria-selected", "true");
  const reveal = page.getByTestId("reveal-card");
  await expect(reveal).toBeVisible();
  await expect(reveal).toContainText("Fresh from the lehr");
  await expect(reveal).toContainText("Amber");
  await expect(page.getByTestId("camera-gallery")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");
  const stored = await readStoredSpecimens(page);
  expect(stored).toHaveLength(1);
  expect(stored[0]!.name).toContain("Amber");
  await expect(reveal).toContainText(String(stored[0]!.score));
  await expectNoHorizontalOverflow(page);

  // Start the next piece from the reveal card.
  await page.getByTestId("new-piece").tap();
  await waitForStage(page, "gather", 10000);
  await expect(reveal).toHaveCount(0);
  await expect(page.locator(".stage-pill")).toContainText("01 / 08");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");
  expect(await readStoredSpecimens(page)).toHaveLength(1);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("phone gallery, help and shelf focus work inside the small viewport", async ({ page }) => {
  const errors = trackErrors(page);
  await seedArchive(page, [buildSpecimen(1), buildSpecimen(2, "bulbous", "cobalt")]);
  await gotoApp(page, "/?quality=low");
  await expectNoHorizontalOverflow(page);

  // Gallery drawer fits the phone and shows both archived cards.
  await page.getByTestId("open-gallery").tap();
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await expect(page.getByTestId("specimen-card")).toHaveCount(2);
  await expect(page.getByTestId("specimen-card").nth(1)).toContainText("Cobalt Bulbous vessel No. 2");
  await expectNoHorizontalOverflow(page);

  // Focus the older piece on the shelf: drawer closes and the camera goes to gallery mode.
  await page.getByTestId("specimen-card").nth(1).getByTestId("specimen-view").tap();
  await expect(page.getByTestId("gallery-drawer")).toHaveCount(0);
  await expect(page.getByTestId("camera-gallery")).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(600);
  await expectNoHorizontalOverflow(page);

  // Help modal opens on small screens, its settings fit, and Escape closes it.
  await page.getByTestId("open-help").tap();
  await expect(page.getByTestId("help-modal")).toBeVisible();
  await expect(page.getByTestId("help-modal")).toContainText("Local gallery (2)");
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("help-modal")).toHaveCount(0);

  // Clear saved gallery through help and confirm empty state in the drawer.
  await page.getByTestId("open-help").tap();
  await page.getByTestId("clear-gallery").tap();
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByTestId("open-gallery").tap();
  await expect(page.locator(".empty-gallery")).toContainText("Nothing annealed yet");
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();
  expect(errors, errors.join("\n")).toEqual([]);
});

test("phone keeps the theme switch reachable, persists light mode and fits the top bar", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, "/?quality=low");
  await expectNoHorizontalOverflow(page);

  const layout = await page.evaluate(() => {
    const rect = (selector: string) => {
      const el = document.querySelector(selector);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, width: r.width, height: r.height };
    };
    const brand = rect(".brand");
    const title = rect(".brand-title");
    const mode = rect(".mode-switch");
    const actions = rect(".topbar-actions");
    const toggle = document.querySelector('[data-testid="theme-toggle"]');
    return {
      brand,
      title,
      mode,
      actions,
      toggleIsLast: !!toggle && !!actions && document.querySelector(".topbar-actions")!.lastElementChild === toggle,
      toggleRect: rect('[data-testid="theme-toggle"]'),
      titleDisplay: getComputedStyle(document.querySelector(".brand-title")!).display,
      viewport: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    };
  });
  expect(layout.toggleIsLast).toBe(true);
  expect(layout.brand).not.toBeNull();
  expect(layout.mode).not.toBeNull();
  expect(layout.actions).not.toBeNull();
  expect(layout.brand!.right).toBeLessThanOrEqual(layout.mode!.left);
  expect(layout.mode!.right).toBeLessThanOrEqual(layout.actions!.left);
  expect(layout.actions!.right).toBeLessThanOrEqual(layout.viewport);
  expect(layout.title).not.toBeNull();
  expect(layout.title!.right).toBeLessThanOrEqual(layout.mode!.left);
  expect(layout.scrollWidth).toBe(layout.viewport);
  expect(layout.toggleRect!.width).toBeGreaterThanOrEqual(36);
  expect(layout.toggleRect!.height).toBeGreaterThanOrEqual(36);

  // Narrower phones drop the wordmark instead of clipping the rightmost switch.
  for (const width of [385, 375, 360]) {
    await page.setViewportSize({ width, height: 844 });
    const narrow = await page.evaluate(() => {
      const rect = (selector: string) => {
        const el = document.querySelector(selector);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, width: r.width };
      };
      return {
        viewport: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        brand: rect(".brand"),
        mode: rect(".mode-switch"),
        actions: rect(".topbar-actions"),
        toggle: rect('[data-testid="theme-toggle"]'),
      };
    });
    expect(narrow.viewport).toBe(width);
    expect(narrow.scrollWidth, `no overflow at ${width}px`).toBe(width);
    expect(narrow.brand).not.toBeNull();
    expect(narrow.mode).not.toBeNull();
    expect(narrow.actions).not.toBeNull();
    expect(narrow.brand!.right, `brand/mode gap at ${width}px`).toBeLessThanOrEqual(narrow.mode!.left);
    expect(narrow.mode!.right, `mode/actions gap at ${width}px`).toBeLessThanOrEqual(narrow.actions!.left);
    expect(narrow.toggle!.left, `toggle starts inside ${width}px`).toBeGreaterThanOrEqual(0);
    expect(narrow.toggle!.right, `toggle ends inside ${width}px`).toBeLessThanOrEqual(width);
    expect(narrow.toggle!.width).toBeGreaterThanOrEqual(36);
  }
  await page.setViewportSize({ width: 390, height: 844 });

  // Touch layouts keep native scrollbars instead of the hover-reveal variant.
  await page.getByTestId("sheet-toggle").tap();
  await expect(page.getByTestId("sheet-toggle")).toHaveAttribute("aria-expanded", "true");
  const touchScrollbar = await page.locator(".sheet-body").evaluate((el) => getComputedStyle(el).scrollbarColor);
  expect(touchScrollbar).toBe("auto");
  await page.getByTestId("sheet-toggle").tap();
  await expect(page.getByTestId("sheet-toggle")).toHaveAttribute("aria-expanded", "false");

  const toggle = page.getByTestId("theme-toggle");
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe("dark");
  await expect(toggle).toHaveAttribute("aria-label", "Switch to light mode");
  await toggle.tap();
  await expect(toggle).toHaveAttribute("aria-label", "Switch to dark mode");
  expect(await page.evaluate(() => document.documentElement.getAttribute("data-theme"))).toBe("light");
  expect(await page.evaluate(() => localStorage.getItem("furnace-nine:theme:v1"))).toBe("light");
  // Poll so slow software-rendered frames cannot leave the 0.3s fade mid-flight.
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const sun = document.querySelector(".theme-icon-sun");
          const moon = document.querySelector(".theme-icon-moon");
          if (!sun || !moon) return null;
          return {
            sun: getComputedStyle(sun).opacity,
            moon: getComputedStyle(moon).opacity,
            meta: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
          };
        }),
      { timeout: 30000, message: "phone icon cross-fade should settle on the moon" },
    )
    .toEqual({ sun: "0", moon: "1", meta: "#dfe5ec" });
  await expectNoHorizontalOverflow(page);

  // Reload: the blocking boot script restores light before the app mounts.
  await page.reload({ waitUntil: "domcontentloaded" });
  const bootstrapped = await page.evaluate(() => ({
    theme: document.documentElement.getAttribute("data-theme"),
    meta: document.querySelector('meta[name="theme-color"]')?.getAttribute("content"),
  }));
  expect(bootstrapped).toEqual({ theme: "light", meta: "#dfe5ec" });
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });
  await expect(toggle).toHaveAttribute("aria-label", "Switch to dark mode");
  await expectNoHorizontalOverflow(page);
  expect(errors, errors.join("\n")).toEqual([]);
});
