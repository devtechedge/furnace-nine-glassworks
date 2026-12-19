import { expect, test } from "@playwright/test";
import {
  expectToast,
  QUALITY_QUERY,
  SETTINGS_KEY,
  expectNoHorizontalOverflow,
  gotoApp,
  readNumber,
  trackErrors,
  waitForStage,
} from "./helpers";

test("keyboard shortcuts drive tools, rotation, camera, sound, pause and panels", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, QUALITY_QUERY);
  await expectNoHorizontalOverflow(page);

  // Tools 1-5; keys outside the range are ignored.
  for (const [code, tool] of [
    ["Digit3", "shears"],
    ["Digit4", "paddle"],
    ["Digit5", "marver"],
    ["Digit2", "jacks"],
    ["Digit1", "block"],
  ] as const) {
    await page.keyboard.press(code);
    await expect(page.getByTestId(`tool-${tool}`)).toHaveAttribute("aria-pressed", "true");
  }
  await page.keyboard.press("Digit9");
  await page.keyboard.press("Digit0");
  await expect(page.getByTestId("tool-block")).toHaveAttribute("aria-pressed", "true");

  // A and D trim rotation by 6 rpm in either direction.
  await expect(page.getByTestId("rotation-value")).toHaveText("48 rpm");
  await page.keyboard.press("KeyA");
  await expect(page.getByTestId("rotation-value")).toHaveText("42 rpm");
  await page.keyboard.press("KeyD");
  await page.keyboard.press("KeyD");
  await expect(page.getByTestId("rotation-value")).toHaveText("54 rpm");

  // C cycles camera presets; the dock buttons and reset view work too.
  await expect(page.getByTestId("camera-overview")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyC");
  await expect(page.getByTestId("camera-furnace")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyC");
  await expect(page.getByTestId("camera-bench")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("camera-gallery").click();
  await expect(page.getByTestId("camera-gallery")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("camera-reset").click();
  await expect(page.getByTestId("camera-gallery")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyC");
  await expect(page.getByTestId("camera-overview")).toHaveAttribute("aria-pressed", "true");

  // M toggles sound; modified combinations are left to the browser.
  await expect(page.getByTestId("toggle-sound")).toHaveClass(/is-active/);
  await page.keyboard.press("KeyM");
  await expect(page.getByTestId("toggle-sound")).not.toHaveClass(/is-active/);
  await page.keyboard.press("Control+KeyM");
  await expect(page.getByTestId("toggle-sound")).not.toHaveClass(/is-active/);
  await page.keyboard.press("KeyM");
  await expect(page.getByTestId("toggle-sound")).toHaveClass(/is-active/);

  // P pauses the simulation: a gather started while paused waits, then finishes.
  await page.keyboard.press("KeyP");
  await expect(page.getByTestId("paused-chip")).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gathering...");
  await page.waitForTimeout(3100);
  await expect(page.getByTestId("primary-action")).toHaveAttribute("data-stage", "gather");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gathering...");
  await page.keyboard.press("KeyP");
  await expect(page.getByTestId("paused-chip")).toHaveCount(0);
  await waitForStage(page, "centre", 10000);
  await expect.poll(() => readNumber(page, "temp-value")).toBeGreaterThan(1100);

  // H opens help; Space and tool digits are held back while a dialog is open.
  await page.keyboard.press("KeyH");
  await expect(page.getByTestId("help-modal")).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.press("Digit4");
  await page.keyboard.press("KeyA");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("data-stage", "centre");
  await expect(page.getByTestId("tool-block")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("help-modal")).toHaveCount(0);

  // G toggles the gallery drawer; it blocks gameplay shortcuts while open.
  await page.keyboard.press("KeyG");
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await page.keyboard.press("Space");
  await page.keyboard.press("Digit2");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Hold to centre");
  await expect(page.getByTestId("tool-block")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("KeyG");
  await expect(page.getByTestId("gallery-drawer")).toHaveCount(0);
  await page.keyboard.press("KeyG");
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("gallery-drawer")).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("shortcuts pause while typing in the gallery paste box", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, QUALITY_QUERY);
  await page.keyboard.press("KeyG");
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await page.getByTestId("gallery-paste-toggle").click();

  const paste = page.getByTestId("gallery-paste-input");
  await paste.click();
  await page.keyboard.type("mghp2 a");
  await expect(paste).toHaveValue("mghp2 a");

  // None of the typed keys reached the hotshop shortcuts.
  await expect(page.getByTestId("help-modal")).toHaveCount(0);
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await expect(page.getByTestId("toggle-sound")).toHaveClass(/is-active/);
  await expect(page.getByTestId("paused-chip")).toHaveCount(0);
  await expect(page.getByTestId("tool-block")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gather glass");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("data-stage", "gather");

  // Even Escape stays with the text field; the close button dismisses the drawer.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await page.getByTestId("gallery-close").click();
  await expect(page.getByTestId("gallery-drawer")).toHaveCount(0);

  // With the text field closed, H opens help again and Escape dismisses it.
  await page.keyboard.press("KeyH");
  await expect(page.getByTestId("help-modal")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("help-modal")).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("help settings persist quality and sound choices across a reload", async ({ page }) => {
  const errors = trackErrors(page);
  const startTier = QUALITY_QUERY === "?quality=low" ? "low" : "high";
  const nextTier = startTier === "high" ? "low" : "medium";
  await gotoApp(page, QUALITY_QUERY);
  await page.getByTestId("open-help").click();
  await expect(page.getByTestId("help-modal")).toBeVisible();
  await expect(page.getByTestId(`quality-${startTier}`)).toHaveAttribute("aria-pressed", "true");

  await page.getByTestId(`quality-${nextTier}`).click();
  await expect(page.getByTestId(`quality-${nextTier}`)).toHaveAttribute("aria-pressed", "true");
  await expectToast(page, `Graphics quality: ${nextTier}.`);
  await page.getByTestId("help-sound").click();
  await expect(page.getByTestId("help-sound")).toContainText("Sound off");
  await expect(page.getByTestId("toggle-sound")).not.toHaveClass(/is-active/);

  const settings = JSON.parse((await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)) ?? "{}");
  expect(settings.quality).toBe(nextTier);
  expect(settings.muted).toBe(true);

  // Reload without a quality query: the stored preference is restored.
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });
  await expect(page.locator(".canvas-wrap")).toHaveAttribute("data-quality", nextTier);
  await expect(page.getByTestId("toggle-sound")).not.toHaveClass(/is-active/);
  await page.getByTestId("open-help").click();
  await expect(page.getByTestId(`quality-${nextTier}`)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("help-sound")).toContainText("Sound off");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("reduced motion starts with calmer default rotation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await gotoApp(page, QUALITY_QUERY);
  await expect(page.getByTestId("rotation-value")).toHaveText("24 rpm");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gather glass");
});
