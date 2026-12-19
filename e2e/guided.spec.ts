import { expect, test } from "@playwright/test";
import {
  QUALITY_QUERY,
  STORAGE_KEY,
  expectLiveCanvas,
  expectNoHorizontalOverflow,
  gotoApp,
  pressPrimaryButton,
  primaryLabel,
  readNumber,
  readStoredSpecimens,
  trackErrors,
  waitForStage,
} from "./helpers";

/**
 * Full guided shift on desktop: gather, centre, blow, shape, reheat, finish,
 * transfer, anneal at 4x and reveal, then start the next piece.
 */
test("completes the guided shift from gather to reveal and archives the specimen", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, QUALITY_QUERY);
  await expectLiveCanvas(page);
  await expectNoHorizontalOverflow(page);

  // Boot state: guided shift on stage one, empty bench.
  await expect(page.getByTestId("topbar")).toContainText("FURNACE");
  await expect(page.getByTestId("topbar")).toContainText("Glassmaker's Night Shift");
  await expect(page.getByTestId("stage-count")).toHaveText("01 / 08");
  await expect(page.getByTestId("stage-gather")).toHaveAttribute("aria-current", "step");
  await expect(page.getByTestId("guidance-title")).toHaveText("Gather");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Gather glass");
  await expect(page.getByTestId("camera-overview")).toHaveAttribute("aria-pressed", "true");
  expect(await readNumber(page, "temp-value")).toBeLessThan(80);

  // 1. Gather: Space slides the pipe into the furnace, then returns to the bench.
  await page.keyboard.press("Space");
  await expect(page.getByTestId("camera-furnace")).toHaveAttribute("aria-pressed", "true");
  await waitForStage(page, "centre", 15000);
  await expect(page.getByTestId("stage-count")).toHaveText("02 / 08");
  await expect(page.getByTestId("stage-gather")).toHaveAttribute("data-status", "done");
  await expect(page.getByTestId("camera-bench")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Hold to centre");
  await expect(page.getByTestId("topbar")).toBeVisible();
  await expect
    .poll(() => readNumber(page, "temp-value"), { message: "gather collects at 1180 °C" })
    .toBeGreaterThan(1100);

  // 2. Centre: hold Space on the marver until the gather is centred.
  await page.keyboard.down("Space");
  await waitForStage(page, "blow", 20000);
  await page.keyboard.up("Space");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Hold to blow");
  await expect(page.getByTestId("stage-centre")).toHaveAttribute("data-status", "done");

  // 3. Blow: hold Space until the gather reaches the shaping target.
  await page.keyboard.down("Space");
  await waitForStage(page, "shape", 60000);
  await page.keyboard.up("Space");
  await expect(page.getByTestId("stage-count")).toHaveText("04 / 08");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Apply wood block");
  expect(await readNumber(page, "fill-value")).toBeGreaterThanOrEqual(68);

  // 4. Shape: three passes with two different tools advance to reheat.
  for (const [i, tool] of ["block", "jacks", "block"].entries()) {
    await page.getByTestId(`tool-${tool}`).click();
    await expect(page.getByTestId(`tool-${tool}`)).toHaveAttribute("aria-pressed", "true");
    await pressPrimaryButton(page);
    await page.waitForTimeout(450);
    const count = page.locator(`[data-testid="tool-${tool}"] .tool-count`);
    await expect(count).toBeVisible();
    if (tool === "block") await expect(count).toHaveText(String(i === 0 ? 1 : 2));
    else await expect(count).toHaveText("1");
  }
  await waitForStage(page, "reheat", 10000);
  await expect(page.getByTestId("stage-shape")).toHaveAttribute("data-status", "done");
  await expect(page.getByTestId("guidance-title")).toHaveText("Reheat");

  // 5. Reheat: Space returns the vessel to the glory hole.
  await page.keyboard.press("Space");
  await waitForStage(page, "finish", 15000);
  await expect(page.getByTestId("stage-count")).toHaveText("06 / 08");
  await expect(page.getByTestId("guidance-title")).toHaveText("Finish");

  // 6. Finish: narrow the neck and make the finishing pass with the jacks.
  let transferred = false;
  for (let i = 0; i < 6; i++) {
    const label = await primaryLabel(page);
    if (/Transfer to lehr/i.test(label)) {
      transferred = true;
      break;
    }
    await page.getByTestId("tool-jacks").click();
    await pressPrimaryButton(page);
    await page.waitForTimeout(500);
  }
  expect(transferred, "finish checks should open the transfer action").toBe(true);
  await page.keyboard.press("Space");
  await waitForStage(page, "anneal", 15000);
  await expect(page.getByTestId("stage-count")).toHaveText("07 / 08");
  await expect(page.getByTestId("anneal-box")).toBeVisible();

  // 7. Anneal: Space toggles the lehr to 4x speed.
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Anneal at 4x speed");
  await page.keyboard.press("Space");
  await waitForStage(page, "reveal", 25000);
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Start a new piece");

  // 8. Reveal: card, camera, archive badge and storage.
  await expect(page.getByTestId("reveal-card")).toBeVisible();
  await expect(page.getByTestId("reveal-card")).toContainText("Fresh from the lehr");
  await expect(page.getByTestId("reveal-card")).toContainText("Amber");
  await expect(page.getByTestId("camera-gallery")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");
  const stored = await readStoredSpecimens(page);
  expect(stored).toHaveLength(1);
  const saved = stored[0]!;
  expect(saved.colour).toBe("amber");
  expect(saved.entryTemp).toBeGreaterThan(360);
  expect(saved.radii).toHaveLength(12);
  expect(saved.score).toBeGreaterThan(0);
  await expect(page.getByTestId("reveal-card")).toContainText(String(saved.score));

  // Start the next piece: guide returns to stage one while the shelf keeps the piece.
  await page.getByTestId("new-piece").click();
  await waitForStage(page, "gather", 10000);
  await expect(page.getByTestId("stage-count")).toHaveText("01 / 08");
  await expect(page.getByTestId("reveal-card")).toHaveCount(0);
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");
  expect(await readStoredSpecimens(page)).toHaveLength(1);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("guided centre warns on slow rotation and clears once spin is raised", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, QUALITY_QUERY);
  await page.keyboard.press("Space");
  await waitForStage(page, "centre", 15000);

  await expect(page.getByTestId("guide-warn")).toHaveCount(0);
  await expect(page.getByTestId("rotation-value")).toHaveText("48 rpm");
  // A lowers rotation by 6 rpm each press: 48 -> 18 rpm crosses the 24 rpm floor.
  for (let i = 0; i < 5; i++) await page.keyboard.press("KeyA");
  await expect(page.getByTestId("rotation-value")).toHaveText("18 rpm");
  await expect(page.getByTestId("guide-warn")).toContainText("Rotation is too slow");
  await expect(page.getByTestId("guide-progress")).toBeVisible();

  // D raises rotation back to 48 rpm and the warning clears.
  for (let i = 0; i < 5; i++) await page.keyboard.press("KeyD");
  await expect(page.getByTestId("rotation-value")).toHaveText("48 rpm");
  await expect(page.getByTestId("guide-warn")).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("archived specimen is read back from localStorage after a reload", async ({ page }) => {
  await gotoApp(page, QUALITY_QUERY);
  await page.evaluate((key) => {
    localStorage.setItem(
      key,
      JSON.stringify([
        {
          id: "seed-reload-1",
          name: "Cobalt Narrow-necked vase No. 7",
          createdAt: "2026-12-17T21:00:00.000Z",
          colour: "cobalt",
          form: "vase",
          formLabel: "Narrow-necked vase",
          intendedForm: "vase",
          radii: [0.15, 0.195, 0.25, 0.285, 0.27, 0.215, 0.155, 0.112, 0.084, 0.073, 0.079, 0.108],
          heightScale: 0.98,
          wobble: 0.02,
          volumeMl: 210,
          heightCm: 37,
          diameterCm: 13,
          symmetry: 98,
          smoothness: 86,
          annealQuality: 0.93,
          score: 84,
          grade: "A",
          strokes: 6,
          toolCounts: { block: 2, jacks: 2, shears: 1, paddle: 0, marver: 1 },
          peakTemp: 1180,
          entryTemp: 590,
          cycleSeconds: 30,
          source: "local",
        },
      ]),
    );
  }, STORAGE_KEY);
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");
  await page.getByTestId("open-gallery").click();
  await expect(page.getByTestId("specimen-card")).toHaveCount(1);
  await expect(page.getByTestId("specimen-card")).toContainText("Cobalt Narrow-necked vase No. 7");
});
