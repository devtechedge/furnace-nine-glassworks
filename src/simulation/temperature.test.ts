import { describe, expect, it } from "vitest";
import { SIM } from "./constants";
import {
  coolTemperature,
  heatFactorFromTemp,
  hotGlowColor,
  hotGlowIntensity,
  reheatTemperature,
  workabilityFromTemp,
  workabilityLabel,
} from "./temperature";

describe("temperature model", () => {
  it("maps temperature onto a bounded workability curve", () => {
    expect(workabilityFromTemp(0)).toBe(0);
    expect(workabilityFromTemp(SIM.workMinTemp)).toBe(0);
    expect(workabilityFromTemp(SIM.workMaxTemp)).toBe(1);
    expect(workabilityFromTemp(2000)).toBe(1);
    const mid = workabilityFromTemp(900);
    expect(mid).toBeGreaterThan(0.45);
    expect(mid).toBeLessThan(0.8);
    expect(workabilityFromTemp(1100)).toBeGreaterThan(workabilityFromTemp(900));
  });

  it("cools toward ambient without ever crossing it", () => {
    let t = 1180;
    for (let i = 0; i < 600; i++) t = coolTemperature(t, 1 / 60);
    // 10 seconds of cooling leaves the glass hot and still workable.
    expect(t).toBeGreaterThan(850);
    // Ten minutes later the glass has relaxed close to the room.
    for (let i = 0; i < 36000; i++) t = coolTemperature(t, 1 / 60);
    expect(t).toBeGreaterThan(SIM.ambientTemp);
    expect(t).toBeLessThan(80);
    const oneStep = coolTemperature(1000, 1);
    expect(oneStep).toBeLessThan(1000);
    expect(oneStep).toBeGreaterThan(SIM.ambientTemp);
  });

  it("reheats toward gather temperature and clamps at max", () => {
    const hot = reheatTemperature(700, 2.8);
    expect(hot).toBeGreaterThan(1100);
    expect(hot).toBeLessThanOrEqual(SIM.maxTemp);
    expect(reheatTemperature(SIM.maxTemp, 1)).toBe(SIM.maxTemp);
  });

  it("gives stiff glass less workability and restores it after reheat", () => {
    const cold = 640;
    const hot = reheatTemperature(cold, 2.8);
    expect(workabilityFromTemp(cold)).toBeLessThan(0.15);
    expect(workabilityFromTemp(hot)).toBeGreaterThan(0.9);
  });

  it("produces monotonic hot glow and a bounded intensity", () => {
    const dim = hotGlowColor(560);
    const bright = hotGlowColor(1180);
    expect(bright.g).toBeGreaterThan(dim.g);
    expect(bright.b).toBeGreaterThan(dim.b);
    expect(hotGlowColor(200).r).toBeLessThanOrEqual(0.55);
    expect(hotGlowIntensity(500)).toBe(0);
    expect(hotGlowIntensity(1300)).toBeCloseTo(3.4, 5);
    expect(heatFactorFromTemp(1180)).toBeCloseTo(1, 3);
    expect(heatFactorFromTemp(300)).toBe(0);
  });

  it("labels workability states", () => {
    expect(workabilityLabel(0.95)).toBe("Molten");
    expect(workabilityLabel(0.5)).toBe("Firming");
    expect(workabilityLabel(0.05)).toBe("Set");
  });
});
