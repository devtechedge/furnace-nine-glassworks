import { FORM_IDS, SIM, type FormId } from "../simulation/constants";
import { clamp, clamp01, lerp, smoothstep } from "../simulation/math";

/**
 * The vessel profile is edited through K control knots placed at fixed heights
 * along the vessel (u = 0 is the base at the pipe, u = 1 is the open rim).
 * Keeping the knot heights fixed means every tool edits the same 12 numbers,
 * so the surface topology never changes while the form does.
 */
export const KNOT_U: readonly number[] = [0, 0.05, 0.13, 0.24, 0.36, 0.48, 0.6, 0.71, 0.81, 0.89, 0.95, 1];
export const K = KNOT_U.length;

/** The molten gather as it comes out of the furnace: a short, heavy lobe. */
export const GATHER_RADII: readonly number[] = [
  0.135, 0.148, 0.156, 0.153, 0.146, 0.14, 0.132, 0.122, 0.108, 0.094, 0.086, 0.088,
];
export const GATHER_HEIGHT = 0.3;

export interface FormBlueprint {
  id: FormId;
  label: string;
  blurb: string;
  radii: readonly number[];
  height: number;
}

export const FORM_BLUEPRINTS: Record<FormId, FormBlueprint> = {
  bottle: {
    id: "bottle",
    label: "Rounded bottle",
    blurb: "Broad shoulders, full belly and a short upright neck.",
    radii: [0.155, 0.2, 0.255, 0.29, 0.3, 0.286, 0.25, 0.195, 0.132, 0.098, 0.09, 0.102],
    height: 0.94,
  },
  vase: {
    id: "vase",
    label: "Narrow-necked vase",
    blurb: "High shoulder tapering into a fine neck with a flared lip.",
    radii: [0.15, 0.195, 0.25, 0.285, 0.27, 0.215, 0.155, 0.112, 0.084, 0.073, 0.079, 0.108],
    height: 0.98,
  },
  bulbous: {
    id: "bulbous",
    label: "Bulbous vessel",
    blurb: "Low, heavy-bellied orb with a tight collar at the mouth.",
    radii: [0.125, 0.175, 0.255, 0.335, 0.385, 0.37, 0.315, 0.24, 0.158, 0.108, 0.092, 0.104],
    height: 0.84,
  },
  elongated: {
    id: "elongated",
    label: "Elongated artisan form",
    blurb: "Tall, slender cylinder with a quiet waist and soft lip.",
    radii: [0.11, 0.138, 0.164, 0.18, 0.186, 0.18, 0.166, 0.142, 0.116, 0.095, 0.084, 0.094],
    height: 1.0,
  },
};

export const FORM_LIST: readonly FormBlueprint[] = FORM_IDS.map((id) => FORM_BLUEPRINTS[id]);

export function cloneRadii(radii: readonly number[]): number[] {
  return Array.from(radii, (v) => v);
}

export function clampRadius(r: number): number {
  return clamp(r, SIM.minRadius, SIM.maxRadius);
}

/** Interpolate the knot radii at an arbitrary height u in [0, 1]. */
export function radiusAtU(radii: readonly number[], u: number): number {
  const x = clamp01(u);
  if (x <= KNOT_U[0]!) return radii[0] ?? SIM.minRadius;
  for (let k = 0; k < K - 1; k++) {
    const a = KNOT_U[k]!;
    const b = KNOT_U[k + 1]!;
    if (x <= b) {
      const t = (x - a) / (b - a);
      return lerp(radii[k]!, radii[k + 1]!, t);
    }
  }
  return radii[K - 1] ?? SIM.minRadius;
}

/** Height of a knot inside the vessel, in scene metres. */
export function knotHeight(k: number, heightScale: number): number {
  return SIM.vesselHeight * heightScale * KNOT_U[clamp(k, 0, K - 1)]!;
}

/**
 * Catmull-Rom resampling of the 12 knots into `samples` profile radii.
 * Runs every update without allocating when a scratch buffer is supplied.
 */
export function sampleKnotProfile(radii: readonly number[], samples: number, out?: Float64Array): Float64Array {
  const dst = out && out.length === samples ? out : new Float64Array(samples);
  const last = K - 1;
  for (let i = 0; i < samples; i++) {
    const u = i / (samples - 1);
    // Locate knot segment.
    let k = 0;
    while (k < last - 1 && u > KNOT_U[k + 1]!) k++;
    const u0 = KNOT_U[k]!;
    const u1 = KNOT_U[k + 1]!;
    const t = clamp01((u - u0) / (u1 - u0));
    const p0 = radii[Math.max(k - 1, 0)]!;
    const p1 = radii[k]!;
    const p2 = radii[Math.min(k + 1, last)]!;
    const p3 = radii[Math.min(k + 2, last)]!;
    const t2 = t * t;
    const t3 = t2 * t;
    const v =
      0.5 *
      (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
    dst[i] = clampRadius(v);
  }
  dst[0] = clampRadius(radii[0]!);
  dst[samples - 1] = clampRadius(radii[last]!);
  return dst;
}

/**
 * Wall thickness at height u for a wall of the given mid radius.
 * Glass thins as the bubble inflates, and is always thicker at the base.
 */
export function wallThickness(u: number, radius: number): number {
  const taper = lerp(SIM.wallBase, SIM.wallRim, smoothstep(0, 1, clamp01(u)));
  const thin = clamp(0.27 / Math.max(radius, 0.09), 0.42, 1.35);
  return taper * thin;
}

/** How much of the intended form has been inflated, 0..1. */
export function fillFraction(radii: readonly number[], form: FormId): number {
  const target = FORM_BLUEPRINTS[form].radii;
  let sum = 0;
  let count = 0;
  for (let k = 0; k < K; k++) {
    const base = GATHER_RADII[k]!;
    const goal = target[k]!;
    if (goal > base + 0.004) {
      sum += clamp01((radii[k]! - base) / (goal - base));
      count++;
    }
  }
  return count === 0 ? 0 : sum / count;
}

export function bellyRadius(radii: readonly number[]): number {
  let m = 0;
  for (let k = 3; k <= 8; k++) m = Math.max(m, radii[k]!);
  return m;
}

export function neckRadius(radii: readonly number[]): number {
  // Upper half of the vessel, excluding the very lip which may flare.
  let m = Infinity;
  for (let k = 7; k <= 10; k++) m = Math.min(m, radii[k]!);
  return m === Infinity ? SIM.minRadius : m;
}

/** neck / belly. A small number means a defined, narrow neck. */
export function neckRatio(radii: readonly number[]): number {
  const belly = bellyRadius(radii);
  return belly <= 0 ? 1 : neckRadius(radii) / belly;
}

/** 0..1 smoothness score derived from second differences of the knot radii. */
export function profileSmoothness(radii: readonly number[]): number {
  let acc = 0;
  for (let k = 1; k < K - 1; k++) {
    const d2 = radii[k - 1]! - 2 * radii[k]! + radii[k + 1]!;
    acc += d2 * d2;
  }
  const rms = Math.sqrt(acc / (K - 2));
  // Blueprints carry natural shoulder curvature (rms around 0.025); harsher
  // alternating lumps score near zero on a 0.13 rad scale.
  return clamp01(1 - rms / 0.13);
}

/** Interior volume in millilitres, mapped to a 32 cm tall physical vessel. */
export function interiorVolumeMl(radii: readonly number[], heightScale: number): number {
  const samples = 40;
  const buf = sampleKnotProfile(radii, samples);
  const cmPerUnit = SIM.physicalHeightCm / SIM.vesselHeight;
  const dy = (SIM.vesselHeight * heightScale) / (samples - 1);
  let ml = 0;
  for (let i = 0; i < samples; i++) {
    const u = i / (samples - 1);
    const r = buf[i]!;
    const inner = Math.max(r - wallThickness(u, r), SIM.minInnerRadius);
    ml += Math.PI * Math.pow(inner * cmPerUnit, 2) * (dy * cmPerUnit);
  }
  return ml;
}

export interface FormClassification {
  form: FormId | "freeform";
  label: string;
  distance: number;
}

/** Nearest blueprint to the current profile, in a scale-invariant space. */
export function classifyForm(radii: readonly number[], heightScale: number): FormClassification {
  let best: FormId = "bottle";
  let bestD = Infinity;
  for (const id of FORM_IDS) {
    const bp = FORM_BLUEPRINTS[id];
    let acc = 0;
    for (let k = 0; k < K; k++) {
      const d = radii[k]! - bp.radii[k]!;
      acc += d * d;
    }
    const profileD = Math.sqrt(acc / K);
    const heightD = (heightScale - bp.height) * 0.45;
    const d = Math.sqrt(profileD * profileD + heightD * heightD);
    if (d < bestD) {
      bestD = d;
      best = id;
    }
  }
  if (bestD > 0.085) return { form: "freeform", label: "Freeform vessel", distance: bestD };
  return { form: best, label: FORM_BLUEPRINTS[best].label, distance: bestD };
}

/**
 * Target radii for blowing: the intended form envelope, but never smaller than
 * what the glass already is, so tools are not undone by a second breath.
 */
export function blowTargetFor(radii: readonly number[], form: FormId): number[] {
  const bp = FORM_BLUEPRINTS[form].radii;
  return Array.from({ length: K }, (_, k) => Math.max(bp[k]!, radii[k]!));
}

export function isVesselRadii(value: unknown): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === K &&
    value.every((v) => typeof v === "number" && Number.isFinite(v) && v >= SIM.minRadius - 1e-6 && v <= SIM.maxRadius + 1e-6)
  );
}
