import { expect, test, type Page } from "@playwright/test";
import {
  STORAGE_KEY,
  buildSpecimen,
  gotoApp,
  projectToScreen,
  readStoredSpecimens,
  seedArchive,
  trackErrors,
  waitForStage,
} from "./helpers";

/**
 * Camera poses and world points mirrored from src/scene/cameraPoses.ts and
 * src/scene/layout.ts so the tests can click real 3D geometry on the canvas.
 */
const OVERVIEW = { position: [0.9, 2.75, 9.4] as const, target: [-0.35, 1.62, -1.1] as const };
const BENCH = { position: [1.15, 1.86, 4.35] as const, target: [-0.62, 1.42, 1.0] as const };
const LEHR = { position: [1.75, 2.1, 3.55] as const, target: [4.45, 1.32, -0.95] as const };
const GALLERY = { position: [4.72, 2.46, -1.5] as const, target: [5.15, 1.96, -4.98] as const };
/** Focus pose for slot 1 (the second specimen card, first upper-tier column). */
const FOCUS_SLOT_1 = {
  position: [4.175 + 0.38, 1.38 + 0.62, -4.96 + 2.5] as const,
  target: [4.175, 1.38 + 0.2, -4.96] as const,
};

type Pose = { position: readonly [number, number, number]; target: readonly [number, number, number] };

async function clickWorld(page: Page, pose: Pose, point: readonly [number, number, number]): Promise<void> {
  const viewport = page.viewportSize() ?? { width: 1440, height: 900 };
  const screen = projectToScreen(pose.position, pose.target, 42, viewport, point);
  await page.mouse.click(screen.x, screen.y);
}

test("3D inspection panels open from the workshop and drive the furnace, glory hole and tool wall", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, "/?quality=high");
  await page.waitForTimeout(700);

  // Click the brick front of Furnace Nine.
  await clickWorld(page, OVERVIEW, [-4.3, 0.5, 2.86]);
  const inspector = page.getByTestId("inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute("data-target", "furnace");
  await expect(inspector).toContainText("Station 01");
  await expect(inspector).toContainText("melting tank");
  await expect(page.getByTestId("inspect-gather")).toBeEnabled();

  // Acting from the inspection card gathers glass and then hands back to the bench.
  await page.getByTestId("inspect-gather").click();
  await waitForStage(page, "centre", 15000);
  await expect(inspector).toHaveCount(0);
  await expect(page.getByTestId("stage-count")).toHaveText("02 / 08");
  await expect(page.getByTestId("camera-bench")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("toasts")).toContainText("Gather collected at 1180");
  await expect.poll(async () => Number((await page.getByTestId("temp-value").textContent())?.match(/\d+/)?.[0] ?? 0)).toBeGreaterThan(1100);

  // Back to the overview: inspect the glory hole, then close with Escape.
  await page.getByTestId("camera-overview").click();
  await page.waitForTimeout(2400);
  await clickWorld(page, OVERVIEW, [-2.5, 1.8, 1.59]);
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute("data-target", "gloryhole");
  await expect(inspector).toContainText("Station 02");
  await expect(inspector).toContainText("reheating chamber");
  await expect(page.getByTestId("inspect-reheat")).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(inspector).toHaveCount(0);
  // The camera eases back from the glory-hole close-up to the overview.
  await page.waitForTimeout(2400);

  // Tool wall inspection lets the visitor pick a different tool from the card.
  await clickWorld(page, OVERVIEW, [-0.8, 2.1, -5.1]);
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute("data-target", "toolrack");
  await expect(inspector).toContainText("Station 04");
  await expect(inspector).toContainText("Tool wall");
  await page.getByTestId("inspector").getByRole("button", { name: /Shears/ }).click();
  await expect(page.getByTestId("tool-shears")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("tool-blurb")).toContainText("Shears");
  // Choosing a tool from the inspection card closes it and returns to the bench.
  await expect(inspector).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("vessel and lehr inspection cards show live stats and control annealing", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, "/?quality=high");
  await page.getByTestId("mode-free").click();
  // With the marver selected, clicking the vessel inspects it instead of shaping it.
  await page.keyboard.press("Digit5");
  await expect(page.getByTestId("tool-marver")).toHaveAttribute("aria-pressed", "true");

  // Free gather, then let the bench camera settle.
  await page.keyboard.press("Space");
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Hold to blow", { timeout: 15000 });
  await page.waitForTimeout(2400);

  // Click the hot gather on the pipe: the vessel inspection card opens.
  await clickWorld(page, BENCH, [-0.25, 1.48, 1.0]);
  const inspector = page.getByTestId("inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute("data-target", "vessel");
  await expect(inspector).toContainText("Vessel on the blowpipe");
  await expect(inspector).toContainText("Projected");
  await expect(inspector).toContainText("Symmetry");
  const applyButton = page.getByTestId("inspect-apply-tool");
  await expect(applyButton).toBeEnabled();
  await expect(applyButton).toHaveText("Apply marver");

  // Apply a pass straight from the card; the tool rail badge reflects it.
  await applyButton.click();
  await expect(page.locator('[data-testid="tool-marver"] .tool-count')).toHaveText("1");
  await expect(page.getByTestId("inspector").getByRole("button", { name: "Reset piece" })).toBeVisible();
  await page.getByTestId("inspector-close").click();
  await expect(inspector).toHaveCount(0);

  // Inspect the annealing lehr while it is idle.
  await page.getByTestId("camera-lehr").click();
  await page.waitForTimeout(2400);
  await clickWorld(page, LEHR, [4.35, 1.28, -0.44]);
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute("data-target", "lehr");
  await expect(inspector).toContainText("Station 05");
  await expect(inspector).toContainText("Annealing lehr");
  await expect(inspector).toContainText("Idle");
  await expect(page.getByTestId("inspect-anneal-speed")).toHaveCount(0);
  await expect(inspector).toContainText("transfers to the lehr");
  await page.keyboard.press("Escape");
  await expect(inspector).toHaveCount(0);

  // Transfer the vessel, then inspect the lehr again and switch it to 4x speed from the card.
  await page.getByTestId("free-transfer").click();
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Anneal at 4x speed", { timeout: 15000 });
  await page.waitForTimeout(2600);
  await clickWorld(page, LEHR, [4.35, 1.28, -0.44]);
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute("data-target", "lehr");
  const speed = page.getByTestId("inspect-anneal-speed");
  await expect(speed).toHaveText("Anneal at 4x speed");
  await speed.click();
  await expect(page.getByTestId("inspect-anneal-speed")).toHaveText("Switch to 1x speed");
  await expect(inspector).toContainText("Annealing");
  await page.keyboard.press("Escape");
  await expect(inspector).toHaveCount(0);
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Switch to 1x speed");

  // The fast anneal completes to the reveal card and the archive.
  await expect(page.getByTestId("primary-action")).toHaveAttribute("aria-label", "Start a new piece", { timeout: 25000 });
  await expect(page.getByTestId("reveal-card")).toBeVisible();
  await expect(page.getByTestId("camera-gallery")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");
  const stored = await readStoredSpecimens(page);
  expect(stored).toHaveLength(1);
  expect(stored[0]!.colour).toBe("amber");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("shelf inspection opens the gallery and focused shelf pieces stay clickable", async ({ page }) => {
  const errors = trackErrors(page);
  await seedArchive(page, [buildSpecimen(1), buildSpecimen(2, "bulbous", "cobalt")]);
  await gotoApp(page, "/?quality=high");
  await page.getByTestId("camera-gallery").click();
  await page.waitForTimeout(2500);

  // Empty upper shelf frame opens the shelf inspection card.
  await clickWorld(page, GALLERY, [5.9, 2.5, -5.0]);
  const inspector = page.getByTestId("inspector");
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute("data-target", "shelf");
  await expect(inspector).toContainText("Specimen shelf");
  await expect(inspector).toContainText("2 of 12");
  await expect(inspector).toContainText("Amber Rounded bottle No. 1");

  // Open the gallery from the card and focus the older cobalt piece on the shelf.
  await page.getByTestId("inspect-open-gallery").click();
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await expect(page.getByTestId("specimen-card")).toHaveCount(2);
  await page.getByTestId("specimen-card").nth(1).getByTestId("specimen-view").click();
  await expect(page.getByTestId("gallery-drawer")).toHaveCount(0);
  await expect(inspector).toHaveCount(0);
  await expect(page.getByTestId("camera-gallery")).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(2200);

  // The focused piece on the shelf is still a clickable 3D object.
  await clickWorld(page, FOCUS_SLOT_1, [4.175, 1.56, -4.9]);
  await expect(inspector).toBeVisible();
  await expect(inspector).toHaveAttribute("data-target", "shelf");
  await page.getByTestId("inspect-open-gallery").click();
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await page.getByTestId("gallery-close").click();
  await expect(page.getByTestId("gallery-drawer")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(inspector).toHaveCount(0);

  // Sanity: the archive in storage is untouched by inspection.
  const stored = await readStoredSpecimens(page);
  expect(stored.map((s) => s.id)).toEqual(["seed-piece-1", "seed-piece-2"]);
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).not.toBeNull();
  expect(errors, errors.join("\n")).toEqual([]);
});
