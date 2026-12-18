/** Analyse existing screenshots: luminance stats, warm/cool balance and optional ASCII maps. */
import fs from "node:fs";
import { PNG } from "pngjs";

const args = process.argv.slice(2);
const wantAscii = args.includes("--ascii");
const files = args.filter((a) => !a.startsWith("--"));
const ramp = " .,:;-=+*#%@";

for (const file of files) {
  const png = PNG.sync.read(fs.readFileSync(file));
  const { width: W, height: H, data } = png;
  const lum = new Float32Array(W * H);
  let sum = 0, sumSq = 0, warm = 0, cool = 0, dark = 0, bright = 0;
  const buckets = new Array(10).fill(0);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lum[y * W + x] = l;
      sum += l; sumSq += l * l;
      if (r > b + 0.04) warm++; else if (b > r + 0.04) cool++;
      if (l < 0.02) dark++; if (l > 0.7) bright++;
      buckets[Math.min(9, Math.floor(l * 10))]++;
    }
  }
  const n = W * H;
  const mean = sum / n;
  const sorted = Float32Array.from(lum).sort();
  const pct = (p) => sorted[Math.min(n - 1, Math.floor(p * n))];
  console.log(
    `${file.split(/[\\/]/).pop()}: ${W}x${H} mean=${mean.toFixed(3)} std=${Math.sqrt(Math.max(0, sumSq / n - mean * mean)).toFixed(3)} p10=${pct(0.1).toFixed(3)} p50=${pct(0.5).toFixed(3)} p90=${pct(0.9).toFixed(3)} p99=${pct(0.99).toFixed(3)} dark=${(dark / n).toFixed(3)} bright=${(bright / n).toFixed(4)} warm=${(warm / n).toFixed(2)} cool=${(cool / n).toFixed(2)}`,
  );
  if (wantAscii) {
    const cols = 96, rows = 36;
    for (let ry = 0; ry < rows; ry++) {
      let line = "";
      for (let rx = 0; rx < cols; rx++) {
        const x0 = Math.floor((rx / cols) * W), x1 = Math.max(x0 + 1, Math.floor(((rx + 1) / cols) * W));
        const y0 = Math.floor((ry / rows) * H), y1 = Math.max(y0 + 1, Math.floor(((ry + 1) / rows) * H));
        let s = 0, c = 0;
        for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) { s += lum[y * W + x]; c++; }
        const v = s / c;
        line += ramp[Math.min(9, Math.floor(Math.pow(Math.min(1, v * 2.6), 0.62) * 10))];
      }
      console.log(line);
    }
  }
}
