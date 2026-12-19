/**
 * Capture the final documentation screenshots with a real browser and the
 * hardware WebGL path (same launch flags as the Playwright suite).
 *
 * Outputs to docs/screenshots/:
 *   - desktop 1440x900: overview, light overview, furnace, bench, lehr, gallery, drawer, reveal
 *   - desktop 1280x720: overview, bench, gallery
 *   - phone 390x844:   overview, bench, stage sheet, readings sheet, gallery, drawer
 *   - social-preview.png at 1280x640 for GitHub and open-graph previews,
 *     mirrored to public/social-preview.png for the site's og:image
 *
 * Usage: npm run build; npm run screenshots
 * The script starts `vite preview` on port 4173 when nothing is listening.
 */
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.PREVIEW_URL ?? "http://localhost:4173";
const OUT = path.resolve("docs", "screenshots");
fs.mkdirSync(OUT, { recursive: true });

const BLUEPRINTS = {
  bottle: { radii: [0.155, 0.2, 0.255, 0.29, 0.3, 0.286, 0.25, 0.195, 0.132, 0.098, 0.09, 0.102], height: 0.94, label: "Rounded bottle" },
  vase: { radii: [0.15, 0.195, 0.25, 0.285, 0.27, 0.215, 0.155, 0.112, 0.084, 0.073, 0.079, 0.108], height: 0.98, label: "Narrow-necked vase" },
  bulbous: { radii: [0.125, 0.175, 0.255, 0.335, 0.385, 0.37, 0.315, 0.24, 0.158, 0.108, 0.092, 0.104], height: 0.84, label: "Bulbous vessel" },
  elongated: { radii: [0.11, 0.138, 0.164, 0.18, 0.186, 0.18, 0.166, 0.142, 0.116, 0.095, 0.084, 0.094], height: 1.0, label: "Elongated artisan form" },
};
const COLOUR_NAMES = { amber: "Amber", cobalt: "Cobalt", seagreen: "Sea green" };

function buildSpecimen(index, form, colour) {
  const bp = BLUEPRINTS[form];
  return {
    id: `seed-piece-${index}`,
    name: `${COLOUR_NAMES[colour]} ${bp.label} No. ${index}`,
    createdAt: new Date(Date.UTC(2026, 11, 17, 21, index * 6)).toISOString(),
    colour,
    form,
    formLabel: bp.label,
    intendedForm: form,
    radii: [...bp.radii],
    heightScale: bp.height,
    wobble: 0.02,
    volumeMl: 210 + index * 24,
    heightCm: 25 + index,
    diameterCm: 13 + index,
    symmetry: 95,
    smoothness: 89,
    annealQuality: 0.95,
    score: 84 + index,
    grade: "A",
    strokes: 5 + index,
    toolCounts: { block: 2, jacks: 2, shears: index % 2, paddle: index > 2 ? 1 : 0, marver: 1 },
    peakTemp: 1185,
    entryTemp: 572 + index * 8,
    cycleSeconds: 30,
    source: "local",
  };
}

const ARCHIVE = [
  buildSpecimen(1, "bottle", "amber"),
  buildSpecimen(2, "vase", "cobalt"),
  buildSpecimen(3, "bulbous", "seagreen"),
  buildSpecimen(4, "elongated", "amber"),
  buildSpecimen(5, "bottle", "cobalt"),
];

const GPU_ARGS = [
  "--use-gl=angle",
  `--use-angle=${process.platform === "win32" ? "d3d11" : "swiftshader"}`,
  "--ignore-gpu-blocklist",
  "--enable-webgl",
  "--enable-gpu-rasterization",
];

const wait = (page, ms) => page.waitForTimeout(ms);

async function serverUp() {
  try {
    const res = await fetch(BASE, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

let serverProc = null;
if (!(await serverUp())) {
  console.log("starting preview server...");
  serverProc = spawn("npx", ["vite", "preview", "--port", "4173", "--strictPort"], {
    shell: true,
    stdio: "ignore",
  });
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (await serverUp()) break;
  }
  if (!(await serverUp())) {
    serverProc.kill();
    throw new Error(`preview server did not start at ${BASE}. Run npm run build first.`);
  }
}

const browser = await chromium.launch({ channel: "chromium", args: GPU_ARGS });
const problems = [];

async function makePage(options, seed = ARCHIVE, quality = "high") {
  const context = await browser.newContext({
    deviceScaleFactor: 1,
    ...options,
  });
  await context.addInitScript(
    ({ specimens, quality }) => {
      if (sessionStorage.getItem("shot-seeded")) return;
      sessionStorage.setItem("shot-seeded", "1");
      localStorage.setItem("furnace-nine:specimens:v1", JSON.stringify(specimens));
      localStorage.setItem("furnace-nine:settings:v1", JSON.stringify({ muted: true, quality }));
    },
    { specimens: seed, quality },
  );
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message.slice(0, 180)}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`console: ${m.text().slice(0, 180)}`);
  });
  await page.goto(`${BASE}/?quality=${quality}`, { waitUntil: "domcontentloaded" });
  await page.getByTestId("primary-action").waitFor({ timeout: 30000 });
  await wait(page, 2600);
  return { context, page };
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file });
  const kb = Math.round(fs.statSync(file).size / 1024);
  console.log(`saved ${name} (${kb} KB)`);
}

async function clickCamera(page, preset, settle = 3200) {
  await page.getByTestId(`camera-${preset}`).click();
  await wait(page, settle);
}

async function clickTestId(page, testid, settle = 500) {
  await page.locator(`[data-testid="${testid}"]`).first().click();
  await wait(page, settle);
}

// ---------------------------------------------------------------------------
// Desktop 1440x900: guided overview, stations, free bench, gallery, reveal.
// ---------------------------------------------------------------------------
{
  const { context, page } = await makePage({ viewport: { width: 1440, height: 900 } });
  await shot(page, "desktop-1440x900-01-overview.png");

  // Cool titanium-silver alternative, then back to the default night shift.
  await page.getByTestId("theme-toggle").click();
  await wait(page, 650);
  await shot(page, "desktop-1440x900-08-light.png");
  await page.getByTestId("theme-toggle").click();
  await wait(page, 650);

  await clickCamera(page, "furnace");
  await shot(page, "desktop-1440x900-02-furnace.png");

  await clickCamera(page, "lehr");
  await shot(page, "desktop-1440x900-04-lehr.png");

  await clickCamera(page, "gallery");
  await shot(page, "desktop-1440x900-05-gallery.png");

  await clickTestId(page, "open-gallery", 900);
  await shot(page, "desktop-1440x900-06-gallery-drawer.png");
  await page.getByTestId("gallery-close").click();
  await wait(page, 700);

  // Free bench: gather a hot glass load, then inflate it while Space is held.
  await clickTestId(page, "mode-free", 600);
  await page.keyboard.press("Space");
  await page.getByTestId("primary-action").and(page.locator('[aria-label="Hold to blow"]')).waitFor({ timeout: 20000 });
  await clickCamera(page, "bench", 2600);
  await page.keyboard.down("Space");
  await page.waitForFunction(
    () => {
      const text = document.querySelector('[data-testid="fill-value"]')?.textContent ?? "0";
      return parseInt(text, 10) >= 26;
    },
    null,
    { timeout: 15000 },
  );
  await shot(page, "desktop-1440x900-03-bench.png");
  await page.keyboard.up("Space");
  await wait(page, 700);

  // Finish the piece for the reveal card: reheat, transfer, fast anneal.
  await clickTestId(page, "free-reheat", 700);
  await page.waitForFunction(
    () => {
      const button = document.querySelector('[data-testid="free-reheat"]');
      return button && button.getAttribute("disabled") === null;
    },
    null,
    { timeout: 20000 },
  );
  await wait(page, 500);
  await clickTestId(page, "free-transfer", 500);
  await page.getByTestId("primary-action").and(page.locator('[aria-label="Anneal at 4x speed"]')).waitFor({ timeout: 20000 });
  await page.keyboard.press("Space");
  await page.getByTestId("primary-action").and(page.locator('[aria-label="Start a new piece"]')).waitFor({ timeout: 30000 });
  // Let the camera settle and the anneal toast dismiss before the reveal shot.
  await wait(page, 5000);
  await shot(page, "desktop-1440x900-07-reveal.png");
  await context.close();
}

// ---------------------------------------------------------------------------
// Desktop 1280x720: a second laptop viewport.
// ---------------------------------------------------------------------------
{
  const { context, page } = await makePage({ viewport: { width: 1280, height: 720 } });
  await shot(page, "desktop-1280x720-01-overview.png");

  await clickCamera(page, "gallery");
  await shot(page, "desktop-1280x720-03-gallery.png");

  await clickTestId(page, "mode-free", 600);
  await page.keyboard.press("Space");
  await page.getByTestId("primary-action").and(page.locator('[aria-label="Hold to blow"]')).waitFor({ timeout: 20000 });
  await clickCamera(page, "bench", 2600);
  await page.keyboard.down("Space");
  await page.waitForFunction(
    () => {
      const text = document.querySelector('[data-testid="fill-value"]')?.textContent ?? "0";
      return parseInt(text, 10) >= 22;
    },
    null,
    { timeout: 15000 },
  );
  await shot(page, "desktop-1280x720-02-bench.png");
  await page.keyboard.up("Space");
  await context.close();
}

// ---------------------------------------------------------------------------
// Phone 390x844: touch layout, bottom sheet and gallery.
// ---------------------------------------------------------------------------
{
  const { context, page } = await makePage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  await shot(page, "mobile-390x844-01-overview.png");

  // Start a guided gather with a tap, which hands the camera to the bench.
  await page.getByTestId("primary-action").tap();
  await page
    .getByTestId("primary-action")
    .and(page.locator('[aria-label="Hold to centre"]'))
    .waitFor({ timeout: 20000 });
  await wait(page, 2800);
  await shot(page, "mobile-390x844-02-bench.png");

  await page.getByTestId("sheet-toggle").tap();
  await wait(page, 600);
  await shot(page, "mobile-390x844-03-stage-sheet.png");

  await page.getByTestId("sheet-tab-readings").tap();
  await wait(page, 500);
  await shot(page, "mobile-390x844-04-readings-sheet.png");

  await page.getByTestId("sheet-toggle").tap();
  await wait(page, 500);
  await page.locator('[data-testid="camera-gallery"]').first().tap();
  await wait(page, 3000);
  await shot(page, "mobile-390x844-05-gallery.png");

  await page.locator('[data-testid="open-gallery"]').first().tap();
  await wait(page, 900);
  await shot(page, "mobile-390x844-06-gallery-drawer.png");
  await page.getByTestId("gallery-close").tap();
  await context.close();
}

// ---------------------------------------------------------------------------
// Social preview 1280x640 without HUD, kept under GitHub's 1 MB limit.
// ---------------------------------------------------------------------------
{
  const { context, page } = await makePage({ viewport: { width: 1280, height: 640 } });
  await page.addStyleTag({ content: ".hud{display:none !important}" });
  await wait(page, 1400);
  const png = path.join(OUT, "social-preview.png");
  await page.screenshot({ path: png });
  if (fs.statSync(png).size >= 1024 * 1024) {
    fs.rmSync(png);
    const jpg = path.join(OUT, "social-preview.jpg");
    await page.screenshot({ path: jpg, type: "jpeg", quality: 90 });
    console.log(`saved social-preview.jpg (${Math.round(fs.statSync(jpg).size / 1024)} KB)`);
  } else {
    const kb = Math.round(fs.statSync(png).size / 1024);
    console.log(`saved social-preview.png (${kb} KB)`);
    const publicSocial = path.resolve("public", "social-preview.png");
    fs.mkdirSync(path.dirname(publicSocial), { recursive: true });
    fs.copyFileSync(png, publicSocial);
    console.log(`copied public/social-preview.png (${kb} KB)`);
  }
  await context.close();
}

await browser.close();
if (serverProc) serverProc.kill();

if (problems.length) {
  console.error("Browser problems detected:\n" + [...new Set(problems)].join("\n"));
  process.exitCode = 1;
} else {
  console.log("All screenshots captured without console errors.");
}
