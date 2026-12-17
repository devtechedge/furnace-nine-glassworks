import * as THREE from "three";
import { createRng } from "../simulation/math";

/**
 * All textures are painted locally on 2D canvases with seeded randomness.
 * No image files, remote URLs or fonts are fetched at runtime.
 */

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2D canvas is unavailable");
  return { canvas, g };
}

function finishTexture(canvas: HTMLCanvasElement, color: boolean, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function paintBrick(color: boolean): HTMLCanvasElement {
  const W = 512;
  const H = 512;
  const { canvas, g } = makeCanvas(W, H);
  const rng = createRng(color ? 91 : 92);
  if (!color) {
    g.fillStyle = "rgb(225,225,225)";
    g.fillRect(0, 0, W, H);
  } else {
    g.fillStyle = "#2b211c";
    g.fillRect(0, 0, W, H);
  }
  const rows = 8;
  const cols = 4;
  const bh = H / rows;
  const bw = W / cols;
  const mortar = 5;
  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 0 ? 0 : -bw / 2;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const n = rng();
      const n2 = rng();
      if (color) {
        // Warm refractory clay with occasional soot-darkened faces.
        const hue = 14 + n * 9;
        const sat = 34 + n2 * 18;
        const light = 22 + n * 12 - (n > 0.86 ? 9 : 0);
        g.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`;
      } else {
        const v = 150 + Math.floor(n * 80);
        g.fillStyle = `rgb(${v},${v},${v})`;
      }
      g.fillRect(x + mortar, y + mortar, bw - mortar * 2, bh - mortar * 2);
      // Subtle inner bevel highlight and shade.
      g.fillStyle = color ? "rgba(255,205,160,0.10)" : "rgba(255,255,255,0.25)";
      g.fillRect(x + mortar, y + mortar, bw - mortar * 2, 3);
      g.fillStyle = color ? "rgba(0,0,0,0.22)" : "rgba(0,0,0,0.25)";
      g.fillRect(x + mortar, y + bh - mortar - 4, bw - mortar * 2, 4);
      // Pitting and speckle inside each brick.
      const dots = 26;
      for (let d = 0; d < dots; d++) {
        const px = x + mortar + rng() * (bw - mortar * 2);
        const py = y + mortar + rng() * (bh - mortar * 2);
        const sz = 0.6 + rng() * 2.2;
        g.fillStyle = color
          ? rng() > 0.5
            ? "rgba(20,10,6,0.22)"
            : "rgba(255,190,140,0.10)"
          : rng() > 0.5
            ? "rgba(40,40,40,0.2)"
            : "rgba(255,255,255,0.2)";
        g.fillRect(px, py, sz, sz);
      }
    }
  }
  // Mortar shading over everything.
  if (color) {
    const grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "rgba(0,0,0,0.08)");
    grad.addColorStop(0.5, "rgba(0,0,0,0)");
    grad.addColorStop(1, "rgba(0,0,0,0.18)");
    g.fillStyle = grad;
    g.fillRect(0, 0, W, H);
  }
  return canvas;
}

function paintConcrete(): { color: HTMLCanvasElement; rough: HTMLCanvasElement } {
  const S = 512;
  const color = makeCanvas(S, S);
  const rough = makeCanvas(S, S);
  const g = color.g;
  const gr = rough.g;
  const rng = createRng(311);
  g.fillStyle = "#4c4640";
  g.fillRect(0, 0, S, S);
  gr.fillStyle = "rgb(200,200,200)";
  gr.fillRect(0, 0, S, S);

  // Large worn blotches.
  for (let i = 0; i < 46; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rad = 24 + rng() * 90;
    const dark = rng() > 0.45;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, dark ? "rgba(24,20,18,0.22)" : "rgba(150,138,122,0.14)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    // Matching roughness variation (darker/smoother where polished).
    const rg = gr.createRadialGradient(x, y, 0, x, y, rad);
    rg.addColorStop(0, dark ? "rgba(120,120,120,0.35)" : "rgba(235,235,235,0.3)");
    rg.addColorStop(1, "rgba(200,200,200,0)");
    gr.fillStyle = rg;
    gr.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // Aggregate speckle.
  for (let i = 0; i < 2200; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const a = 0.05 + rng() * 0.12;
    g.fillStyle = rng() > 0.5 ? `rgba(180,168,150,${a})` : `rgba(15,12,10,${a})`;
    g.fillRect(x, y, 1 + rng() * 2.2, 1 + rng() * 2.2);
  }
  // Hairline cracks.
  g.strokeStyle = "rgba(12,10,8,0.5)";
  g.lineWidth = 1.2;
  for (let c = 0; c < 5; c++) {
    let x = rng() * S;
    let y = rng() * S;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 9; s++) {
      x += (rng() - 0.5) * 70;
      y += 14 + rng() * 30;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // Expansion joints once per tile edge.
  g.strokeStyle = "rgba(10,8,7,0.65)";
  g.lineWidth = 3;
  g.strokeRect(0, 0, S, S);
  return { color: color.canvas, rough: rough.canvas };
}

function paintWood(): HTMLCanvasElement {
  const W = 256;
  const H = 512;
  const { canvas, g } = makeCanvas(W, H);
  const rng = createRng(733);
  g.fillStyle = "#6a4a2e";
  g.fillRect(0, 0, W, H);
  const planks = 4;
  const pw = W / planks;
  for (let p = 0; p < planks; p++) {
    const n = rng();
    const l = 26 + n * 12;
    g.fillStyle = `hsl(${24 + n * 6}, ${36 + n * 10}%, ${l}%)`;
    g.fillRect(p * pw + 2, 0, pw - 4, H);
    // Grain lines running along the plank.
    for (let i = 0; i < 34; i++) {
      const gx = p * pw + 4 + rng() * (pw - 8);
      g.strokeStyle = rng() > 0.5 ? "rgba(28,15,6,0.28)" : "rgba(190,140,90,0.16)";
      g.lineWidth = 0.7 + rng() * 1.3;
      g.beginPath();
      g.moveTo(gx, 0);
      for (let y = 0; y <= H; y += 32) {
        g.lineTo(gx + Math.sin((y / H) * 6 + i) * 2.2 + (rng() - 0.5) * 1.6, y);
      }
      g.stroke();
    }
    // A knot here and there.
    if (rng() > 0.4) {
      const ky = rng() * H;
      const kx = p * pw + pw * (0.3 + rng() * 0.4);
      for (let k = 3; k >= 1; k--) {
        g.strokeStyle = `rgba(30,16,8,${0.16 + k * 0.06})`;
        g.lineWidth = 1.4;
        g.beginPath();
        g.ellipse(kx, ky, k * 3.5, k * 6, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // Dark gap between planks.
    g.fillStyle = "rgba(15,8,4,0.55)";
    g.fillRect(p * pw, 0, 2, H);
  }
  return canvas;
}

function paintMetalRoughness(): HTMLCanvasElement {
  const S = 256;
  const { canvas, g } = makeCanvas(S, S);
  const rng = createRng(1201);
  g.fillStyle = "rgb(150,150,150)";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const rad = 10 + rng() * 40;
    g.fillStyle = rng() > 0.5 ? "rgba(80,80,80,0.25)" : "rgba(220,220,220,0.22)";
    g.beginPath();
    g.ellipse(x, y, rad, rad * (0.3 + rng() * 0.6), rng() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 160; i++) {
    const x = rng() * S;
    const y = rng() * S;
    const len = 12 + rng() * 70;
    const ang = rng() * Math.PI;
    g.strokeStyle = rng() > 0.5 ? "rgba(245,245,245,0.35)" : "rgba(50,50,50,0.3)";
    g.lineWidth = 0.6 + rng() * 0.9;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  }
  return canvas;
}

function paintSoot(): HTMLCanvasElement {
  const S = 256;
  const { canvas, g } = makeCanvas(S, S);
  const rng = createRng(55);
  g.clearRect(0, 0, S, S);
  for (let i = 0; i < 26; i++) {
    const x = S / 2 + (rng() - 0.5) * S * 0.5;
    const y = S / 2 + (rng() - 0.5) * S * 0.5;
    const rad = 30 + rng() * 70;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, "rgba(8,6,5,0.32)");
    grad.addColorStop(1, "rgba(8,6,5,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
  }
  // Fade the edges so the decal has no square border.
  const mask = g.createRadialGradient(S / 2, S / 2, S * 0.2, S / 2, S / 2, S * 0.5);
  mask.addColorStop(0, "rgba(0,0,0,0)");
  mask.addColorStop(1, "rgba(0,0,0,0.8)");
  g.globalCompositeOperation = "destination-out";
  g.fillStyle = mask;
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = "source-over";
  return canvas;
}

function paintGlowSprite(): HTMLCanvasElement {
  const S = 64;
  const { canvas, g } = makeCanvas(S, S);
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.75)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.22)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return canvas;
}

function paintSmokeSprite(): HTMLCanvasElement {
  const S = 128;
  const { canvas, g } = makeCanvas(S, S);
  const rng = createRng(808);
  for (let i = 0; i < 14; i++) {
    const x = S / 2 + (rng() - 0.5) * 44;
    const y = S / 2 + (rng() - 0.5) * 44;
    const rad = 22 + rng() * 26;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, "rgba(255,255,255,0.2)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
  }
  return canvas;
}

export interface LabelOptions {
  bg?: string;
  fg?: string;
  accent?: string;
  width?: number;
  height?: number;
  font?: string;
}

/** Small engraved brass-style name plate texture (e.g. "FURNACE N°9"). */
export function renderLabel(lines: string[], opts: LabelOptions = {}): HTMLCanvasElement {
  const W = opts.width ?? 512;
  const H = opts.height ?? 128;
  const { canvas, g } = makeCanvas(W, H);
  const bg = opts.bg ?? "#1a1410";
  const fg = opts.fg ?? "#f0d9a8";
  const accent = opts.accent ?? "#c98a3c";
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, "#0c0907");
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = accent;
  g.lineWidth = 4;
  g.strokeRect(6, 6, W - 12, H - 12);
  g.fillStyle = fg;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const n = lines.length;
  for (let i = 0; i < n; i++) {
    const main = i === 0;
    const size = main ? Math.floor(H * (n === 1 ? 0.5 : 0.36)) : Math.floor(H * 0.17);
    g.font = `${main ? "700" : "600"} ${size}px ${opts.font ?? "Georgia, 'Times New Roman', serif"}`;
    const y = main ? (n === 1 ? H * 0.52 : H * 0.4) : H * 0.74;
    g.fillText(lines[i]!, W / 2, y, W - 44);
  }
  return canvas;
}

export function labelTexture(lines: string[], opts: LabelOptions = {}): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(renderLabel(lines, opts));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface TextureSet {
  brick: THREE.CanvasTexture;
  brickRough: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  concreteRough: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  metalRough: THREE.CanvasTexture;
  soot: THREE.CanvasTexture;
  glow: THREE.CanvasTexture;
  smoke: THREE.CanvasTexture;
}

let cached: TextureSet | null = null;

export function getTextures(): TextureSet {
  if (cached) return cached;
  const concrete = paintConcrete();
  const set: TextureSet = {
    brick: finishTexture(paintBrick(true), true, 1, 1),
    brickRough: finishTexture(paintBrick(false), false, 1, 1),
    concrete: finishTexture(concrete.color, true, 6, 6),
    concreteRough: finishTexture(concrete.rough, false, 6, 6),
    wood: finishTexture(paintWood(), true, 1, 1),
    metalRough: finishTexture(paintMetalRoughness(), false, 1, 1),
    soot: finishTexture(paintSoot(), true, 1, 1),
    glow: finishTexture(paintGlowSprite(), true, 1, 1),
    smoke: finishTexture(paintSmokeSprite(), true, 1, 1),
  };
  set.metalRough.wrapS = THREE.RepeatWrapping;
  set.metalRough.wrapT = THREE.RepeatWrapping;
  set.soot.wrapS = THREE.ClampToEdgeWrapping;
  set.soot.wrapT = THREE.ClampToEdgeWrapping;
  set.glow.wrapS = THREE.ClampToEdgeWrapping;
  set.glow.wrapT = THREE.ClampToEdgeWrapping;
  set.smoke.wrapS = THREE.ClampToEdgeWrapping;
  set.smoke.wrapT = THREE.ClampToEdgeWrapping;
  cached = set;
  return set;
}
