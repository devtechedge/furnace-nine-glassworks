import { expect, test } from "@playwright/test";
import {
  STORAGE_KEY,
  buildSpecimen,
  gotoApp,
  readStoredSpecimens,
  seedArchive,
  trackErrors,
  type SeedSpecimen,
} from "./helpers";

test("browses a seeded archive, exports JSON files and removes a specimen", async ({ page }) => {
  const errors = trackErrors(page);
  const archive: SeedSpecimen[] = [
    buildSpecimen(1),
    buildSpecimen(2, "bottle", "amber"),
    buildSpecimen(3, "bottle", "cobalt"),
  ];
  await seedArchive(page, archive);
  await gotoApp(page, "/?quality=high");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("3");

  await page.getByTestId("open-gallery").click();
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await expect(page.getByTestId("gallery-count")).toHaveText("3 of 12 shelf places filled. Saved in this browser.");
  const cards = page.getByTestId("specimen-card");
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0)).toHaveClass(/is-latest/);
  await expect(cards.nth(0)).toContainText("Amber Rounded bottle No. 1");
  await expect(cards.nth(0)).toContainText("Latest");
  await expect(cards.nth(2)).toContainText("Cobalt Rounded bottle No. 3");

  // Export the whole archive as one versioned JSON document.
  const [allDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByTestId("gallery-export-all").click(),
  ]);
  expect(allDownload.suggestedFilename()).toBe("furnace-nine-gallery.json");
  const allPath = await allDownload.path();
  expect(allPath).toBeTruthy();
  const allDoc = JSON.parse(await (await import("node:fs/promises")).readFile(allPath!, "utf8"));
  expect(allDoc.version).toBe(1);
  expect(allDoc.specimens.map((s: SeedSpecimen) => s.id)).toEqual(["seed-piece-1", "seed-piece-2", "seed-piece-3"]);

  // Export the newest piece from the drawer footer.
  const [newestDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.locator(".drawer-foot .link-btn").click(),
  ]);
  expect(newestDownload.suggestedFilename()).toBe("furnace-nine-amber-rounded-bottle-no-1.json");
  const newestPath = await newestDownload.path();
  const newestDoc = JSON.parse(await (await import("node:fs/promises")).readFile(newestPath!, "utf8"));
  expect(newestDoc.id).toBe("seed-piece-1");
  expect(newestDoc.name).toBe("Amber Rounded bottle No. 1");
  expect(newestDoc.radii).toHaveLength(12);

  // Export a single older card.
  const [singleDownload] = await Promise.all([
    page.waitForEvent("download"),
    cards.nth(1).getByTestId("specimen-export").click(),
  ]);
  expect(singleDownload.suggestedFilename()).toBe("amber-rounded-bottle-no-2.json");
  await expect(page.getByTestId("toasts")).toContainText("Exported Amber Rounded bottle No. 2.");

  // Remove the last card: drawer, badge and localStorage all shrink together.
  await cards.nth(2).getByTestId("specimen-delete").click();
  await expect(cards).toHaveCount(2);
  await expect(page.getByTestId("toasts")).toContainText("Removed Cobalt Rounded bottle No. 3 from the shelf.");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("2");
  const remaining = await readStoredSpecimens(page);
  expect(remaining.map((s) => s.id)).toEqual(["seed-piece-1", "seed-piece-2"]);

  // Escape closes the drawer.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("gallery-drawer")).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("validates pasted JSON, imports files and round-trips a share link", async ({ page }) => {
  const errors = trackErrors(page);
  await gotoApp(page, "/?quality=high");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveCount(0);

  await page.getByTestId("open-gallery").click();
  await expect(page.locator(".empty-gallery")).toContainText("Nothing annealed yet");
  await expect(page.getByTestId("gallery-count")).toHaveText("No annealed vessels yet.");
  await expect(page.getByTestId("gallery-export-all")).toBeDisabled();

  // Paste panel rejects malformed JSON and invalid profiles with clear reasons.
  await page.getByTestId("gallery-paste-toggle").click();
  await page.getByTestId("gallery-paste-input").fill("{not json");
  await page.getByTestId("gallery-import-text").click();
  await expect(page.getByTestId("toasts")).toContainText("That is not valid JSON.");
  await expect(page.getByTestId("specimen-card")).toHaveCount(0);

  const badProfile = { ...buildSpecimen(9), radii: [0.2, 0.2] };
  await page.getByTestId("gallery-paste-input").fill(JSON.stringify(badProfile));
  await page.getByTestId("gallery-import-text").click();
  await expect(page.getByTestId("toasts")).toContainText("Specimen 1: Specimen profile must hold 12 radii");

  // Pasting a valid specimen restores it as imported and closes the paste box.
  await page.getByTestId("gallery-paste-input").fill(JSON.stringify(buildSpecimen(5)));
  await page.getByTestId("gallery-import-text").click();
  await expect(page.getByTestId("toasts")).toContainText("Restored Amber Rounded bottle No. 5 to the shelf.");
  await expect(page.getByTestId("gallery-paste-input")).toHaveCount(0);
  await expect(page.getByTestId("specimen-card")).toHaveCount(1);
  await expect(page.getByTestId("specimen-card").first()).toContainText("Imported");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("1");

  // Import a JSON file holding two specimens.
  const filePayload = JSON.stringify([buildSpecimen(6), buildSpecimen(7, "vase", "cobalt")]);
  await page.getByTestId("gallery-file-input").setInputFiles({
    name: "shelf-export.json",
    mimeType: "application/json",
    buffer: Buffer.from(filePayload, "utf8"),
  });
  await expect(page.getByTestId("toasts")).toContainText("Restored 2 specimens to the shelf.");
  await expect(page.getByTestId("specimen-card")).toHaveCount(3);
  await expect(page.getByTestId("specimen-card").nth(0)).toContainText("Cobalt Narrow-necked vase No. 7");
  await expect(page.getByTestId("specimen-card").nth(1)).toContainText("Amber Rounded bottle No. 6");

  // A broken file is rejected without touching the archive.
  await page.getByTestId("gallery-file-input").setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("not json at all", "utf8"),
  });
  await expect(page.getByTestId("toasts")).toContainText("That is not valid JSON.");
  await expect(page.getByTestId("specimen-card")).toHaveCount(3);

  // Share copies a bounded ?piece= URL to the clipboard.
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://localhost:4173" });
  await page.getByTestId("specimen-card").nth(0).getByTestId("specimen-share").click();
  await expect(page.getByTestId("toasts")).toContainText("Share link copied.");
  const shareUrl = await page.evaluate(() => navigator.clipboard.readText());
  expect(shareUrl).toMatch(/^http:\/\/localhost:4173\/\?piece=[A-Za-z0-9_-]+$/);
  const token = new URL(shareUrl).searchParams.get("piece") ?? "";
  expect(token.length).toBeGreaterThan(16);
  expect(token.length).toBeLessThan(1025);

  // Opening the shared link restores the piece as shared and cleans the URL.
  await page.goto(shareUrl, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("primary-action")).toBeVisible({ timeout: 30000 });
  await expect(page.getByTestId("toasts")).toContainText("Shared piece restored: Cobalt Narrow-necked vase No. 7.");
  await expect.poll(() => page.url()).not.toContain("piece=");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("4");
  const stored = await readStoredSpecimens(page);
  expect(stored).toHaveLength(4);
  expect(stored[0]!.source).toBe("shared");
  expect(stored[0]!.colour).toBe("cobalt");
  await page.getByTestId("open-gallery").click();
  await expect(page.getByTestId("specimen-card").nth(0)).toContainText("Shared");
  expect(errors, errors.join("\n")).toEqual([]);
});

test("invalid share links warn, and help clears the saved gallery", async ({ page }) => {
  const errors = trackErrors(page);
  await seedArchive(page, [buildSpecimen(1), buildSpecimen(2, "bulbous", "seagreen")]);
  await gotoApp(page, "/?quality=high&piece=not-a-real-token");
  await expect(page.getByTestId("toasts")).toContainText("shared piece link was invalid");
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveText("2");

  // Help dialog opens with H and lists the guide, shortcuts and settings.
  await page.keyboard.press("KeyH");
  await expect(page.getByTestId("help-modal")).toBeVisible();
  await expect(page.getByTestId("help-modal")).toContainText("How the night shift works");
  await expect(page.getByTestId("help-modal")).toContainText("Keyboard shortcuts");
  await expect(page.getByTestId("help-modal")).toContainText("Local gallery (2)");
  await expect(page.getByTestId("quality-high")).toHaveAttribute("aria-pressed", "true");

  // Close with Escape, then clear the archive from help.
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("help-modal")).toHaveCount(0);
  await page.getByTestId("open-help").click();
  await page.getByTestId("clear-gallery").click();
  await expect(page.getByTestId("toasts")).toContainText("Local specimen gallery cleared.");
  await expect(page.getByTestId("help-modal")).toContainText("Local gallery (0)");
  await expect(page.getByTestId("clear-gallery")).toBeDisabled();
  await page.getByTestId("help-close").click();
  await expect(page.getByTestId("help-modal")).toHaveCount(0);
  await expect(page.locator('[data-testid="open-gallery"] .badge')).toHaveCount(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY)).toBeNull();

  await page.keyboard.press("KeyG");
  await expect(page.getByTestId("gallery-drawer")).toBeVisible();
  await expect(page.locator(".empty-gallery")).toContainText("Nothing annealed yet");
  expect(errors, errors.join("\n")).toEqual([]);
});
