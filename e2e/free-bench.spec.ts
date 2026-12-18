import { expect, test } from "@playwright/test";
import {
  SETTINGS_KEY,
  expectLiveCanvas,
  expectNoHorizontalOverflow,
  gotoApp,
  readNumber,
  readStoredSpecimens,
  trackErrors,
} from "./helpers";

test("free bench gathers, blows, reheats, transfers and anneals a piece", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, "/?quality=high");
  await expectLiveCanvas(page);

  // Switch to free exploration.
  await page.getByTestId("mode-free").click();
  await expect(page.getByTestId("mode-free")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("stage-card")).toContainText("Free bench");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gather glass");
  await expect(page.getByTestId("toasts")).toContainText("Free exploration on");

  // Blueprint, colour and sliders feed straight into the controls.
  await page.getByTestId("form-vase").click();
  await expect(page.getByTestId("form-vase")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("toasts")).toContainText("Narrow-necked vase");
  await page.getByTestId("colour-cobalt").click();
  await expect(page.getByTestId("colour-cobalt")).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("pressure-slider").fill("0.8");
  await expect(page.getByTestId("pressure-target")).toHaveText("9.6 kPa");
  await page.getByTestId("rotation-slider").fill("70");
  await expect(page.getByTestId("rotation-value")).toHaveText("70 rpm");

  // Gather with the primary action.
  await page.keyboard.press("Space");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Hold to blow", { timeout: 15000 });
  await expect(page.getByTestId("camera-bench")).toHaveAttribute("aria-pressed", "true");
  expect(await readNumber(page, "temp-value")).toBeGreaterThan(1100);

  // Blow while Space is held and watch the fill rise.
  const fillBefore = await readNumber(page, "fill-value");
  await page.keyboard.down("Space");
  await expect
    .poll(() => readNumber(page, "fill-value"), { message: "blowing inflates the gather", timeout: 20000 })
    .toBeGreaterThanOrEqual(fillBefore + 10);
  await page.keyboard.up("Space");
  const fillAfter = await readNumber(page, "fill-value");
  expect(fillAfter).toBeGreaterThan(fillBefore);

  // Reheat at the glory hole brings the glass back up to working heat.
  const tempBeforeReheat = await readNumber(page, "temp-value");
  await page.getByTestId("free-reheat").click();
  await expect(page.getByTestId("free-reheat")).toBeDisabled();
  await expect(page.getByTestId("free-reheat")).toBeEnabled({ timeout: 15000 });
  await expect.poll(() => readNumber(page, "temp-value"), { timeout: 15000 }).toBeGreaterThan(tempBeforeReheat);
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Hold to blow");

  // Transfer to the lehr: camera swings over and the anneal box appears.
  await page.getByTestId("free-transfer").click();
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Anneal at 4x speed", { timeout: 15000 });
  await expect(page.getByTestId("anneal-box")).toBeVisible();
  await expect(page.getByTestId("camera-lehr")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("free-anneal-speed")).toBeVisible();

  // Primary action toggles 4x speed and the cycle finishes to the reveal.
  await page.keyboard.press("Space");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Start a new piece", { timeout: 25000 });
  await expect(page.getByTestId("reveal-card")).toBeVisible();
  const stored = await readStoredSpecimens(page);
  expect(stored).toHaveLength(1);
  expect(stored[0]!.name).toContain("Cobalt");
  expect(stored[0]!.colour).toBe("cobalt");
  expect(stored[0]!.intendedForm).toBe("vase");
  await expect(page.getByTestId("reveal-card")).toContainText(stored[0]!.name);
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");

  // Pressing the primary action again clears the pipe for the next piece.
  await page.keyboard.press("Space");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gather glass");
  await expect(page.getByTestId("reveal-card")).toHaveCount(0);
  await expect(page.getByTestId("camera-bench")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");

  // Pause and sound controls in the top bar.
  await page.getByTestId("toggle-pause").click();
  await expect(page.getByTestId("paused-chip")).toBeVisible();
  await expect(page.getByTestId("toggle-pause")).toHaveAttribute("aria-label", "Resume the shift (P)");
  await page.getByTestId("toggle-pause").click();
  await expect(page.getByTestId("paused-chip")).toHaveCount(0);
  await expect(page.getByTestId("toggle-sound")).toHaveClass(/is-active/);
  await page.getByTestId("toggle-sound").click();
  await expect(page.getByTestId("toggle-sound")).not.toHaveClass(/is-active/);

  expect(errors, errors.join("\n")).toEqual([]);
});

test("free bench tools, reset, persisted mode and settings survive a reload", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, "/?quality=high");
  await page.getByTestId("mode-free").click();

  // Number keys 1 to 5 pick the five shaping tools.
  const tools = ["block", "jacks", "shears", "paddle", "marver"];
  for (let i = 0; i < tools.length; i++) {
    await page.keyboard.press(`Digit${i + 1}`);
    await expect(page.getByTestId(`tool-${tools[i]}`)).toHaveAttribute("aria-pressed", "true");
  }
  // Tool blurbs follow the selection.
  await expect(page.getByTestId("tool-blurb")).toContainText("Marver");

  // Start a gather, then reset the pipe mid-activity.
  await page.keyboard.press("Space");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gathering...");
  await page.getByTestId("reset-piece").click();
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gather glass", { timeout: 10000 });
  await expect(page.getByTestId("toasts")).toContainText("Fresh pipe ready");
  await expect(page.getByTestId("free-reheat")).toBeDisabled();
  await expect(page.getByTestId("free-transfer")).toBeDisabled();

  // Settings and mode are persisted.
  const settings = JSON.parse((await page.evaluate((key) => localStorage.getItem(key), SETTINGS_KEY)) ?? "{}");
  expect(settings.mode).toBe("free");
  expect(settings.selectedTool).toBe("marver");

  await expectNoHorizontalOverflow(page);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("mode-free")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("stage-card")).toContainText("Free bench");
  await expect(page.getByTestId("tool-marver")).toHaveAttribute("aria-pressed", "true");
  expect(errors, errors.join("\n")).toEqual([]);
});
