import { SIM } from "./constants";
import { clamp, clamp01, lerp, smoothstep } from "./math";

/**
 * Workability derived from temperature: 0 is unyielding, 1 is fully plastic.
 * The curve is deliberately generous in the working range so shaping feels direct.
 */
export function workabilityFromTemp(temp: number): number {
  const raw = smoothstep(SIM.workMinTemp, SIM.workMaxTemp, temp);
  return clamp01(Math.pow(raw, 0.85));
}

/** 0 at the stiffening threshold, 1 at or above gather temperature. */
export function heatFactorFromTemp(temp: number): number {
  return clamp01(Math.pow(smoothstep(480, SIM.gatherTemp, temp), 1.25));
}

/** Newton cooling with an extra term for air movement or tool contact. */
export function coolTemperature(temp: number, dt: number, extraCool = 0): number {
  const k = SIM.coolRad + extraCool;
  const next = SIM.ambientTemp + (temp - SIM.ambientTemp) * Math.exp(-k * dt);
  return clamp(next, SIM.ambientTemp, SIM.maxTemp);
}

/** Glory-hole heating. Approaches the gather temperature asymptotically. */
export function reheatTemperature(temp: number, dt: number): number {
  const target = SIM.maxTemp - 15;
  const next =
    temp >= target ? temp : temp + (target - temp) * (1 - Math.exp(-(SIM.reheatRate / 240) * dt));
  return clamp(next, SIM.ambientTemp, SIM.maxTemp);
}

export interface HotRgb {
  r: number;
  g: number;
  b: number;
}

/**
 * Emissive colour of hot glass from deep ember orange through molten amber to
 * a pale yellow-white core. Values are in sRGB 0..1 for direct material use.
 */
export function hotGlowColor(temp: number): HotRgb {
  const t = clamp01((temp - 540) / (SIM.gatherTemp - 540));
  // Piecewise ramp: ember -> furnace orange -> amber -> bright yellow-white.
  if (t < 0.35) {
    const k = t / 0.35;
    return { r: lerp(0.55, 1.0, k), g: lerp(0.08, 0.32, k), b: lerp(0.01, 0.05, k) };
  }
  if (t < 0.72) {
    const k = (t - 0.35) / 0.37;
    return { r: 1.0, g: lerp(0.32, 0.62, k), b: lerp(0.05, 0.16, k) };
  }
  const k = (t - 0.72) / 0.28;
  return { r: 1.0, g: lerp(0.62, 0.9, k), b: lerp(0.16, 0.5, k) };
}

/** Multiplier for emissiveIntensity so the hottest glass pushes into bloom. */
export function hotGlowIntensity(temp: number): number {
  const t = clamp01((temp - 500) / (SIM.gatherTemp - 500));
  return Math.pow(t, 1.6) * 3.4;
}

/** Spoken quality label for the current workability. */
export function workabilityLabel(workability: number): string {
  if (workability >= 0.82) return "Molten";
  if (workability >= 0.6) return "Workable";
  if (workability >= 0.36) return "Firming";
  if (workability >= 0.14) return "Stiff";
  return "Set";
}
