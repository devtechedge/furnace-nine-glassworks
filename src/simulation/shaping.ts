import {
  FORM_BLUEPRINTS,
  GATHER_HEIGHT,
  K,
  KNOT_U,
  clampRadius,
  cloneRadii,
  fillFraction,
} from "../geometry/vesselProfile";
import { SIM, type FormId, type ToolId } from "./constants";
import { clamp01, gaussian, mean } from "./math";

export interface ToolPassInput {
  radii: readonly number[];
  heightScale: number;
  wobble: number;
  tool: ToolId;
  /** Height along the vessel the pointer is aiming at, 0 base .. 1 rim. */
  pointerU: number;
  workability: number;
  rotation: number;
}

export interface ToolPassOutcome {
  radii: number[];
  heightScale: number;
  wobble: number;
  changed: boolean;
  message: string;
}

/** Below this workability tools barely bite. */
export const TOO_STIFF_WORKABILITY = 0.12;

const TOOL_MESSAGES: Record<ToolId, string> = {
  block: "Wooden block smoothed the wall",
  jacks: "Jacks narrowed the selected band",
  shears: "Shears cut a crisp lip",
  paddle: "Paddle opened the wall",
  marver: "Marver trued the gather",
};

/**
 * Apply one discrete shaping pass. Every tool moves the 12 profile knots with
 * a gaussian footprint centred on pointerU, scaled by how workable the glass is.
 * Radii are clamped so the surface stays valid and never self-intersects.
 */
export function applyToolPass(input: ToolPassInput): ToolPassOutcome {
  const { tool, pointerU, workability, rotation, wobble } = input;
  const radii = cloneRadii(input.radii);
  let heightScale = input.heightScale;

  if (workability < TOO_STIFF_WORKABILITY) {
    return {
      radii,
      heightScale,
      wobble,
      changed: false,
      message: "Glass is too stiff. Reheat at the glory hole.",
    };
  }

  const u = clamp01(pointerU);
  const eff = 0.18 + 0.82 * workability;

  if (tool === "block") {
    const src = cloneRadii(radii);
    for (let k = 0; k < K; k++) {
      const w = gaussian(KNOT_U[k]! - u, 0.17);
      if (w < 0.02) continue;
      const lo = src[Math.max(k - 1, 0)]!;
      const hi = src[Math.min(k + 1, K - 1)]!;
      const avg = (lo + 2 * src[k]! + hi) / 4;
      radii[k] = clampRadius(radii[k]! + (avg - radii[k]!) * w * 0.78 * eff - 0.012 * w * eff);
    }
  } else if (tool === "jacks") {
    let removed = 0;
    const weights = new Array<number>(K).fill(0);
    for (let k = 0; k < K; k++) {
      const w = gaussian(KNOT_U[k]! - u, 0.105);
      weights[k] = w;
      const cut = radii[k]! * 0.24 * eff * w;
      removed += cut;
      radii[k] = clampRadius(radii[k]! - cut);
    }
    // Push part of the displaced glass into the shoulders beside the cut.
    let norm = 0;
    const swell = new Array<number>(K).fill(0);
    for (let k = 0; k < K; k++) {
      const w = weights[k]!;
      swell[k] = gaussian(KNOT_U[k]! - u, 0.2) * (1 - clamp01(w * 1.4));
      norm += swell[k]!;
    }
    if (norm > 1e-4) {
      for (let k = 0; k < K; k++) {
        radii[k] = clampRadius(radii[k]! + (removed * 0.55 * swell[k]!) / norm);
      }
    }
  } else if (tool === "shears") {
    const trimmingRim = u >= 0.84;
    for (let k = 0; k < K; k++) {
      const du = KNOT_U[k]! - u;
      const w = gaussian(du, 0.07);
      let r = radii[k]! * (1 - 0.3 * eff * w);
      if (du > 0.04 && du < 0.17) {
        // A little glass rolls outward above the cut to form a lip.
        r += 0.02 * eff * gaussian(du - 0.1, 0.045);
      }
      if (trimmingRim && k >= K - 2) r *= 1 - 0.07 * eff;
      radii[k] = clampRadius(r);
    }
    if (trimmingRim) heightScale = Math.max(GATHER_HEIGHT, heightScale * (1 - 0.035 * eff));
  } else if (tool === "paddle") {
    for (let k = 0; k < K; k++) {
      const w = gaussian(KNOT_U[k]! - u, 0.2);
      if (w < 0.02) continue;
      radii[k] = clampRadius(radii[k]! * (1 + 0.085 * eff * w));
    }
    heightScale = Math.max(GATHER_HEIGHT, heightScale * (1 - 0.012 * eff));
  } else {
    // marver: true the whole profile and encourage a little length.
    const avg = mean(radii);
    for (let k = 0; k < K; k++) {
      radii[k] = clampRadius(radii[k]! + (avg - radii[k]!) * 0.22 * eff);
    }
    heightScale = Math.min(1, heightScale + 0.018 * eff);
  }

  let nextWobble = wobble;
  if (rotation < SIM.rotationIdeal) {
    nextWobble += 0.055 * (1 - rotation / SIM.rotationIdeal) * eff;
  } else {
    nextWobble -= 0.035;
  }
  nextWobble = clamp01(nextWobble);

  return {
    radii,
    heightScale,
    wobble: nextWobble,
    changed: true,
    message: TOOL_MESSAGES[tool],
  };
}

export interface BlowOutcome {
  heightScale: number;
  grew: boolean;
  fill: number;
}

/**
 * Blow inflation: each knot relaxes exponentially toward the intended form's
 * envelope (never shrinking what tools have already shaped), and the vessel
 * lengthens toward the form's height. Writes radii in place to avoid garbage.
 */
export function applyBlow(
  radii: number[],
  heightScale: number,
  form: FormId,
  pressure: number,
  workability: number,
  dt: number,
): BlowOutcome {
  const bp = FORM_BLUEPRINTS[form];
  const work = 0.12 + 0.88 * workability;
  const alpha = 1 - Math.exp(-SIM.blowRate * clamp01(pressure) * work * dt);
  let grew = false;
  if (pressure > 0.01 && workability > 0.02) {
    for (let k = 0; k < K; k++) {
      const target = Math.max(bp.radii[k]!, radii[k]!);
      if (target > radii[k]! + 1e-5) {
        radii[k] = clampRadius(radii[k]! + (target - radii[k]!) * alpha);
        grew = true;
      }
    }
    if (heightScale < bp.height - 1e-4) {
      const aH = 1 - Math.exp(-SIM.heightRate * clamp01(pressure) * work * dt);
      heightScale = Math.min(bp.height, heightScale + (bp.height - heightScale) * aH);
      grew = true;
    }
  }
  return { heightScale, grew, fill: fillFraction(radii, form) };
}
