import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve("artifacts", "smoke");
fs.mkdirSync(outDir, { recursive: true });
const url = process.argv[2] ?? "http://localhost:4173/?quality=high";
const width = Number(process.argv[3] ?? 1440);
const height = Number(process.argv[4] ?? 900);
const name = process.argv[5] ?? "overview";

const browser = await chromium.launch({
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--enable-webgl",
    "--ignore-gpu-blocklist",
  ],
});
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
const logs = [];
page.on("console", (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
page.on("pageerror", (err) => logs.push(`[pageerror] ${err.message}`));
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(9000);
await page.screenshot({ path: path.join(outDir, `${name}.png`) });
const info = await page.evaluate(() => {
  const canvas = document.querySelector("canvas");
  const wrap = document.querySelector(".canvas-wrap");
  const gl = canvas && (canvas.getContext("webgl2") || canvas.getContext("webgl"));
  return {
    title: document.title,
    canvas: canvas ? { w: canvas.width, h: canvas.height, cssW: canvas.clientWidth, cssH: canvas.clientHeight } : null,
    quality: wrap?.getAttribute("data-quality"),
    renderer: gl ? (() => { const d = gl.getExtension("WEBGL_debug_renderer_info"); return d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER); })() : null,
    fallback: Boolean(document.querySelector("[data-testid=webgl-fallback]")),
    errFallback: Boolean(document.querySelector("[data-testid=error-fallback]")),
    bodyText: document.body.innerText.slice(0, 700),
    fps: document.querySelector(".reading-foot.subtle")?.textContent ?? "",
  };
});
console.log(JSON.stringify(info, null, 2));
console.log("LOGS:\n" + logs.slice(0, 40).join("\n"));
await browser.close();
