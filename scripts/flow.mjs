/** Exploratory guided-flow walker: logs stage transitions and captures screenshots. */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const url = process.argv[2] ?? "http://localhost:4173/?quality=high";
const outDir = path.resolve("artifacts", "flow");
fs.mkdirSync(outDir, { recursive: true });

const software = process.argv.includes("--sw");
const browser = await chromium.launch(
  software
    ? { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] }
    : { channel: "chromium", args: ["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-webgl", "--enable-gpu-rasterization"] },
);
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const logs = [];
page.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text().slice(0, 220)}`);
});
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url, { waitUntil: "domcontentloaded" });

const stage = () => page.locator("[data-testid=primary-action]").getAttribute("data-stage");
const waitStage = async (want, timeout = 40000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const s = await stage();
    if (s === want) return Date.now() - t0;
    await page.waitForTimeout(120);
  }
  throw new Error(`timeout waiting for stage ${want}, currently ${await stage()}`);
};
const snap = async (name) => {
  const info = await page.evaluate(() => {
    const q = (sel) => document.querySelector(sel)?.textContent?.trim() ?? "";
    const btn = document.querySelector("[data-testid=primary-action]");
    return {
      stage: btn?.getAttribute("data-stage"),
      hold: btn?.getAttribute("data-hold"),
      action: btn?.getAttribute("aria-label"),
      title: q("[data-testid=guidance-title]"),
      text: q("[data-testid=guidance-text]"),
      temp: q("[data-testid=temp-value]"),
      work: q("[data-testid=workability-value]"),
      fill: q("[data-testid=fill-value]"),
      sym: q("[data-testid=symmetry-value]"),
      score: q("[data-testid=projected-score]"),
      warn: q("[data-testid=guide-warn]"),
    };
  });
  console.log(name, JSON.stringify(info));
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  return info;
};

try {
  await waitStage("gather");
  await page.waitForTimeout(1500);
  await snap("01-gather");

  // Gather
  await page.keyboard.press("Space");
  const tGather = await waitStage("centre");
  console.log("gather took", tGather);
  await page.waitForTimeout(600);
  await snap("02-centre");

  // Centre (hold Space)
  await page.keyboard.down("Space");
  const tCentre = await waitStage("blow");
  await page.keyboard.up("Space");
  console.log("centre took", tCentre);
  await page.waitForTimeout(500);
  await snap("03-blow");

  // Blow (hold Space)
  await page.keyboard.down("Space");
  const tBlow = await waitStage("shape", 60000);
  await page.keyboard.up("Space");
  console.log("blow took", tBlow);
  await page.waitForTimeout(500);
  await snap("04-shape");

  // Shape: block, jacks, block -> 3 strokes, 2 tools
  const clickTool = async (id) => page.locator(`[data-testid=tool-${id}]`).click();
  for (const tool of ["block", "jacks", "block"]) {
    await clickTool(tool);
    await page.locator("[data-testid=primary-action]").click({ position: { x: 80, y: 24 } });
    await page.waitForTimeout(450);
  }
  const tShape = await waitStage("reheat");
  console.log("shape took", tShape);
  await snap("05-reheat");

  // Reheat
  await page.keyboard.press("Space");
  const tReheat = await waitStage("finish");
  console.log("reheat took", tReheat);
  await page.waitForTimeout(400);
  await snap("06-finish");

  // Finish: read checks text, apply jacks at the neck until ready
  for (let i = 0; i < 4; i++) {
    const hold = await page.locator("[data-testid=primary-action]").getAttribute("data-hold");
    const info = await snap(`06-finish-step-${i}`);
    if (info.action && /transfer|lehr|anneal/i.test(info.action)) break;
    await clickTool("jacks");
    // Aim high on the vessel: try clicking primary once
    await page.locator("[data-testid=primary-action]").click({ position: { x: 80, y: 24 } });
    await page.waitForTimeout(500);
    if (hold === "true") continue;
  }
  await snap("07-finish-late");

  // Transfer if ready
  const action = await page.locator("[data-testid=primary-action]").getAttribute("aria-label");
  console.log("finish action:", action);
  await page.keyboard.press("Space");
  const tAnneal = await waitStage("anneal", 20000);
  console.log("transfer took", tAnneal);
  await page.waitForTimeout(600);
  await snap("08-anneal");

  // Anneal: make sure fast is on, then wait
  const annealLabel = await page.locator("[data-testid=primary-action]").getAttribute("aria-label");
  console.log("anneal action:", annealLabel);
  // The primary action label names the speed it will switch TO, so "4x" means
  // the lehr is still at 1x and a press is needed to speed the cycle up.
  if (/4x/i.test(annealLabel ?? "")) await page.keyboard.press("Space");
  const tReveal = await waitStage("reveal", 45000);
  console.log("anneal took", tReveal);
  await page.waitForTimeout(1200);
  await snap("09-reveal");

  const stored = await page.evaluate(() => {
    const keys = Object.keys(localStorage);
    const raw = keys.map((k) => [k, localStorage.getItem(k)?.length ?? 0]);
    return { keys: raw, share: location.search };
  });
  console.log("storage:", JSON.stringify(stored));
} catch (e) {
  console.log("FLOW ERROR:", e.message);
  await snap("error-state");
}
console.log("LOGS:\n" + logs.slice(0, 25).join("\n"));
await browser.close();
