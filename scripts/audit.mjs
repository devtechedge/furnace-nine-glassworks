/**
 * Visual audit helper.
 *
 * Captures a screenshot (with and without the HUD), decodes the pixels with
 * pngjs and prints objective measurements: luminance histogram, warm/cool
 * balance, regional brightness and an optional ASCII luminance map. Also
 * reports DOM layout metrics such as overlaps, scroll bars and clipped text.
 *
 * Usage:
 *   node scripts/audit.mjs --url http://localhost:4173/?quality=high --w 1440 --h 900 --name overview --ascii
 */
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { PNG } from "pngjs";

const args = process.argv.slice(2);
function arg(name, fallback) {
  const i = args.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = args[i + 1];
  return v && !v.startsWith("--") ? v : true;
}
const url = arg("url", "http://localhost:4173/?quality=high");
const width = Number(arg("w", 1440));
const height = Number(arg("h", 900));
const name = String(arg("name", "audit"));
const wantAscii = Boolean(arg("ascii", false));
const wait = Number(arg("wait", 7000));
const actions = String(arg("actions", ""));

const outDir = path.resolve("artifacts", "audit");
fs.mkdirSync(outDir, { recursive: true });

function analyse(buf) {
  const png = PNG.sync.read(buf);
  const { width: W, height: H, data } = png;
  let sum = 0;
  let sumSq = 0;
  let warm = 0;
  let cool = 0;
  let dark = 0;
  let bright = 0;
  let satSum = 0;
  const lum = new Float32Array(W * H);
  const buckets = new Array(10).fill(0);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = data[i] / 255;
      const g = data[i + 1] / 255;
      const b = data[i + 2] / 255;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lum[y * W + x] = l;
      sum += l;
      sumSq += l * l;
      if (r > b + 0.04) warm += 1;
      else if (b > r + 0.04) cool += 1;
      if (l < 0.02) dark += 1;
      if (l > 0.7) bright += 1;
      const mx = Math.max(r, g, b);
      const mn = Math.min(r, g, b);
      satSum += mx <= 0 ? 0 : (mx - mn) / mx;
      buckets[Math.min(9, Math.floor(l * 10))] += 1;
    }
  }
  const n = W * H;
  const mean = sum / n;
  const std = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  const sorted = Float32Array.from(lum).sort();
  const pct = (p) => sorted[Math.min(n - 1, Math.floor(p * n))];
  const region = (x0, y0, x1, y1) => {
    let s = 0;
    let c = 0;
    for (let y = Math.floor(y0 * H); y < Math.floor(y1 * H); y += 2) {
      for (let x = Math.floor(x0 * W); x < Math.floor(x1 * W); x += 2) {
        s += lum[y * W + x];
        c += 1;
      }
    }
    return +(s / Math.max(1, c)).toFixed(4);
  };
  return {
    width: W,
    height: H,
    mean: +mean.toFixed(4),
    std: +std.toFixed(4),
    p10: +pct(0.1).toFixed(3),
    p50: +pct(0.5).toFixed(3),
    p90: +pct(0.9).toFixed(3),
    p99: +pct(0.99).toFixed(3),
    darkFrac: +(dark / n).toFixed(3),
    brightFrac: +(bright / n).toFixed(4),
    warmFrac: +(warm / n).toFixed(3),
    coolFrac: +(cool / n).toFixed(3),
    satMean: +(satSum / n).toFixed(3),
    hist: buckets.map((b) => +(b / n).toFixed(3)),
    regions: {
      topLeft: region(0, 0, 0.33, 0.33),
      topMid: region(0.33, 0, 0.66, 0.33),
      topRight: region(0.66, 0, 1, 0.33),
      midLeft: region(0, 0.33, 0.33, 0.66),
      midMid: region(0.33, 0.33, 0.66, 0.66),
      midRight: region(0.66, 0.33, 1, 0.66),
      botLeft: region(0, 0.66, 0.33, 1),
      botMid: region(0.33, 0.66, 0.66, 1),
      botRight: region(0.66, 0.66, 1, 1),
    },
    ascii: wantAscii ? asciiMap(lum, W, H, 96, 36) : undefined,
  };
}

function asciiMap(lum, W, H, cols, rows) {
  const ramp = " .,:;-=+*#%@";
  const lines = [];
  for (let ry = 0; ry < rows; ry++) {
    let line = "";
    for (let rx = 0; rx < cols; rx++) {
      const x0 = Math.floor((rx / cols) * W);
      const x1 = Math.max(x0 + 1, Math.floor(((rx + 1) / cols) * W));
      const y0 = Math.floor((ry / rows) * H);
      const y1 = Math.max(y0 + 1, Math.floor(((ry + 1) / rows) * H));
      let s = 0;
      let c = 0;
      for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { s += lum[y * W + x]; c += 1; }
      const v = s / Math.max(1, c);
      // Gamma lift so dark scenes remain legible in the ASCII preview.
      const lifted = Math.pow(Math.min(1, v * 2.6), 0.62);
      line += ramp[Math.min(ramp.length - 1, Math.floor(lifted * ramp.length))];
    }
    lines.push(line);
  }
  return lines;
}

const software = args.includes("--sw");
const browser = await chromium.launch(
  software
    ? { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] }
    : { channel: "chromium", args: ["--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--enable-webgl", "--enable-gpu-rasterization"] },
);
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const consoleErrors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") consoleErrors.push(msg.text());
});
page.on("pageerror", (err) => consoleErrors.push(err.message));
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(wait);

if (actions) {
  // Simple action script: "click:testid,wait:500,key:Space:down,..."
  for (const step of actions.split(",")) {
    const [kind, a, b] = step.split(":");
    if (kind === "click") await page.getByTestId(a).click();
    else if (kind === "wait") await page.waitForTimeout(Number(a));
    else if (kind === "key") {
      if (b === "down") await page.keyboard.down(a);
      else if (b === "up") await page.keyboard.up(a);
      else await page.keyboard.press(a);
    }
  }
}

const hudPath = path.join(outDir, `${name}.png`);
const hudBuf = await page.screenshot();
fs.writeFileSync(hudPath, hudBuf);

// Layout diagnostics on the live page.
const layout = await page.evaluate(() => {
  const rect = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) };
  };
  const overlap = (a, b) => {
    if (!a || !b) return 0;
    const w = Math.max(0, Math.min(a.r, b.r) - Math.max(a.x, b.x));
    const h = Math.max(0, Math.min(a.b, b.b) - Math.max(a.y, b.y));
    return w * h;
  };
  const boxes = {
    left: rect(".hud-left"),
    right: rect(".hud-right"),
    bottom: rect(".hud-bottom"),
    topbar: rect(".topbar"),
    hints: rect(".hud-hints"),
    strip: rect(".mobile-strip"),
    cam: rect(".mobile-cam"),
    sheet: rect(".sheet"),
  };
  const scrollInfo = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    return { clientH: el.clientHeight, scrollH: el.scrollHeight, scrollable: el.scrollHeight > el.clientHeight + 1 };
  };
  const clipped = [];
  const walker = document.createTreeWalker(document.querySelector(".hud") ?? document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  let node;
  while ((node = walker.nextNode())) {
    const text = (node.textContent ?? "").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) continue;
    if (el.closest(".sr-only")) continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    // Horizontal clipping on elements that hide overflow.
    const hides = cs.overflowX === "hidden" || cs.textOverflow === "ellipsis";
    const xs = el.scrollWidth > el.clientWidth + 2;
    if (hides && xs && el.clientWidth > 0) clipped.push({ tag: el.tagName, cls: el.className, text: text.slice(0, 40), sw: el.scrollWidth, cw: el.clientWidth });
    if (r.right > window.innerWidth + 1 || r.left < -1) clipped.push({ tag: el.tagName, cls: el.className, text: text.slice(0, 40), offscreen: true, r: Math.round(r.right), l: Math.round(r.left) });
  }
  const tiny = [];
  for (const el of document.querySelectorAll(".hud *")) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") continue;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) continue;
    const hasText = Array.from(el.childNodes).some((c) => c.nodeType === 3 && (c.textContent ?? "").trim().length > 0);
    if (!hasText) continue;
    const fs = parseFloat(cs.fontSize);
    if (fs < 9.5) tiny.push({ cls: el.className, fs, text: (el.textContent ?? "").trim().slice(0, 30) });
  }
  return {
    viewport: { w: innerWidth, h: innerHeight, scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight },
    boxes,
    overlaps: {
      leftRight: overlap(boxes.left, boxes.right),
      leftBottom: overlap(boxes.left, boxes.bottom),
      rightBottom: overlap(boxes.right, boxes.bottom),
      stripCam: overlap(boxes.strip, boxes.cam),
      camSheet: overlap(boxes.cam, boxes.sheet),
      stripSheet: overlap(boxes.strip, boxes.sheet),
    },
    overflow: {
      left: scrollInfo(".hud-left"),
      right: scrollInfo(".hud-right"),
      sheetBody: scrollInfo(".sheet-body"),
      drawerList: scrollInfo(".drawer-list"),
    },
    clipped: clipped.slice(0, 20),
    clippedCount: clipped.length,
    tiny: tiny.slice(0, 20),
    tinyCount: tiny.length,
    fpsText: document.querySelector(".reading-foot.subtle")?.textContent ?? "",
    quality: document.querySelector(".canvas-wrap")?.getAttribute("data-quality") ?? null,
  };
});

// Scene-only pass: hide the HUD so the render can be measured on its own.
await page.addStyleTag({ content: ".hud{display:none !important}.canvas-wrap::after{display:none !important}" });
await page.waitForTimeout(350);
const scenePath = path.join(outDir, `${name}-scene.png`);
const sceneBuf = await page.screenshot();
fs.writeFileSync(scenePath, sceneBuf);

const report = {
  name,
  url,
  hud: analyse(hudBuf),
  scene: analyse(sceneBuf),
  layout,
  consoleErrors: consoleErrors.slice(0, 10),
  files: { hud: hudPath, scene: scenePath },
};
fs.writeFileSync(path.join(outDir, `${name}.json`), JSON.stringify(report, null, 2));

const { ascii: _a1, ...hudStats } = report.hud;
const { ascii: _a2, ...sceneStats } = report.scene;
console.log(JSON.stringify({ ...report, hud: hudStats, scene: sceneStats }, null, 2));
if (wantAscii) {
  console.log(`\n--- SCENE ASCII (${name}) ---`);
  console.log(report.scene.ascii.join("\n"));
}
await browser.close();
