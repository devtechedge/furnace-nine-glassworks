import { SIM } from "./constants";
import { clamp, clamp01, lerp, smoothstep } from "./math";

/**
 * Lehr temperature curve. The first slice of the cycle lets the new vessel
 * equalise at the kiln soak temperature, then the glass relaxes down to room
 * temperature along a smooth exponential-like curve.
 */
export function annealTemperature(entryTemp: number, progress: number): number {
  const p = clamp01(progress);
  const soak = SIM.annealSoakFraction;
  const soakTemp = clamp(entryTemp, 380, 600);
  if (p < soak) {
    return lerp(entryTemp, soakTemp, smoothstep(0, soak, p));
  }
  const q = (p - soak) / (1 - soak);
  return SIM.ambientTemp + (soakTemp - SIM.ambientTemp) * Math.pow(1 - q, 2.2);
}

/** 0..1 annealing quality: glass that enters hot anneals cleanly. */
export function annealQualityFromEntry(entryTemp: number): number {
  return clamp(0.2 + 0.8 * smoothstep(240, SIM.annealIdealTemp, entryTemp), 0.2, 1);
}

/** True when the piece went into the lehr cold enough to risk thermal stress. */
export function hasThermalStressRisk(entryTemp: number): boolean {
  return entryTemp < 400;
}

export function annealEntryLabel(entryTemp: number): string {
  if (entryTemp >= SIM.annealIdealTemp) return "Ideal entry heat";
  if (entryTemp >= 400) return "Cool entry, acceptable";
  if (entryTemp >= 300) return "Cool entry, some stress";
  return "Cold entry, high stress";
}
