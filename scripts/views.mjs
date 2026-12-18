/**
 * QA helper: seed a few finished specimens, visit each camera preset and
 * capture screenshots with or without the HUD for visual review.
 *   node scripts/views.mjs [--hud] [--w=1440 --h=900] [--presets=overview,furnace,bench,lehr,gallery] [--tag=name]
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const has = (name) => args.includes(`--${name}`);
const W = Number(flag("w", "1440"));
const H = Number(flag("h", "900"));
const tag = flag("tag", "view");
const presets = flag("presets", "overview,furnace,bench,lehr,gallery").split(",").filter(Boolean);
const keepHud = has("hud");
const outDir = path.resolve("artifacts", "views");
fs.mkdirSync(outDir, { recursive: true });

const BLUEPRINTS = {
  bottle: [0.155, 0.2, 0.255, 0.29, 0.3, 0.286, 0.25, 0.195, 0.132, 0.098, 0.09, 0.102],
  vase: [0.15, 0.195, 0.25, 0.285, 0.27, 0.215, 0.155, 0.112, 0.084, 0.073, 0.079, 0.108],
  bulbous: [0.125, 0.175, 0.255, 0.335, 0.385, 0.37, 0.315, 0.24, 0.158, 0.108, 0.092, 0.104],
  elongated: [0.11, 0.138, 0.164, 0.18, 0.186, 0.18, 0.166, 0.142, 0.116, 0.095, 0.084, 0.094],
};
const HEIGHTS = { bottle: 0.94, vase: 0.98, bulbous: 0.84, elongated: 1.0 };
const seed = [
  { id: "seed-bottle", name: "Amber Rounded bottle No. 1", colour: "amber", form: "bottle", heightScale: 0.94 },
  { id: "seed-vase", name: "Cobalt Narrow-necked vase No. 2", colour: "cobalt", form: "vase", heightScale: 0.98 },
  { id: "seed-bulbous", name: "Sea green Bulbous vessel No. 3", colour: "seagreen", form: "bulbous", heightScale: 0.84 },
  { id: "seed-elongated", name: "Amber Elongated artisan form No. 4", colour: "amber", form: "elongated", heightScale: 1.0 },
].map((s, i) => ({
  ...s,
  createdAt: new Date(Date.UTC(2026, 11, 17, 21, i * 7)).toISOString(),
  intendedForm: s.form,
  radii: BLUEPRINTS[s.form],
  wobble: 0.02,
  annealQuality: 0.96,
  strokes: 4 + i,
  toolCounts: { block: 2, jacks: 2, shears: 0, paddle: 0, marver: 1 },
  peakTemp: 1190,
  entryTemp: 560 + i * 20,
  cycleSeconds: 30,
  source: "local",
}));

const browser = await chromium.launch(
  has("sw")
    ? { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] }
    : { channel: "chromium", args: ["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-webgl", "--enable-gpu-rasterization"] },
);
const context = await browser.newContext({ viewport: { width: W, height: H } });
await context.addInitScript(
  ({ specimens, quality }) => {
    if (!sessionStorage.getItem("seeded")) {
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem("furnace-nine:specimens:v1", JSON.stringify(specimens));
      localStorage.setItem("furnace-nine:settings:v1", JSON.stringify({ muted: true, quality }));
    }
  },
  { specimens: seed, quality: flag("quality", "high") },
);
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 200));
});
await page.goto(`http://localhost:4173/?quality=${flag("quality", "high")}`, { waitUntil: "domcontentloaded" });
await page.waitForSelector("[data-testid=primary-action]", { timeout: 30000 });
await page.waitForTimeout(3500);

if (!keepHud) {
  await page.addStyleTag({ content: ".hud{display:none !important}.canvas-wrap::after{display:none !important}" });
}

const click = async (testid) => {
  const sel = `[data-testid=${testid}]`;
  if (keepHud) await page.locator(sel).first().click({ force: true });
  else await page.evaluate((s) => document.querySelector(s)?.click(), sel);
};

for (const preset of presets) {
  if (preset === "shelf") {
    // Open the gallery drawer then pick "View on shelf" on the newest piece.
    await click("open-gallery");
    await page.waitForTimeout(600);
    await click("specimen-view");
    await page.waitForTimeout(3400);
  } else if (preset === "inspector-shelf") {
    // Click the shelf region while the gallery camera is active to open the
    // shelf inspector card (pointer click on the 3D shelf backboard).
    await click("camera-gallery");
    await page.waitForTimeout(3400);
    await page.mouse.click(W * 0.5, H * 0.42);
    await page.waitForTimeout(1400);
  } else {
    await click(`camera-${preset}`);
    await page.waitForTimeout(3200);
  }
  const file = path.join(outDir, `${tag}-${W}x${H}-${preset}${keepHud ? "-hud" : ""}.png`);
  await page.screenshot({ path: file });
  console.log("saved", file);
}
if (errors.length) console.log("ERRORS:\n" + errors.join("\n"));
await browser.close();
