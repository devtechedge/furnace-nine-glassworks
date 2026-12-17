import { describe, expect, it } from "vitest";
import { SIM } from "./constants";
import {
  annealEntryLabel,
  annealQualityFromEntry,
  annealTemperature,
  hasThermalStressRisk,
} from "./annealing";

describe("annealing model", () => {
  it("cools monotonically from the entry temperature to near ambient", () => {
    let prev = Infinity;
    for (let i = 0; i <= 100; i++) {
      const t = annealTemperature(620, i / 100);
      expect(t).toBeLessThanOrEqual(prev + 0.6);
      prev = t;
    }
    expect(annealTemperature(620, 0)).toBeCloseTo(620, 3);
    expect(annealTemperature(620, 1)).toBeCloseTo(SIM.ambientTemp, 3);
    // Soak keeps the kiln warm for the first slice of the cycle.
    expect(annealTemperature(620, SIM.annealSoakFraction)).toBeGreaterThan(560);
    // Halfway through, the piece is still glowing warm (> 100 C).
    expect(annealTemperature(620, 0.5)).toBeGreaterThan(100);
    expect(annealTemperature(620, 0.5)).toBeLessThan(350);
  });

  it("treats an over-hot entry gently by soaking at kiln temperature", () => {
    expect(annealTemperature(1100, 0)).toBe(1100);
    expect(annealTemperature(1100, SIM.annealSoakFraction)).toBeCloseTo(600, 2);
  });

  it("scores hot entry above cold entry", () => {
    expect(annealQualityFromEntry(600)).toBe(1);
    expect(annealQualityFromEntry(450)).toBeGreaterThan(annealQualityFromEntry(320));
    expect(annealQualityFromEntry(320)).toBeGreaterThan(annealQualityFromEntry(120));
    expect(annealQualityFromEntry(20)).toBeCloseTo(0.2, 3);
    expect(hasThermalStressRisk(320)).toBe(true);
    expect(hasThermalStressRisk(500)).toBe(false);
    expect(annealEntryLabel(600)).toMatch(/Ideal/);
    expect(annealEntryLabel(200)).toMatch(/Cold/);
  });
});
