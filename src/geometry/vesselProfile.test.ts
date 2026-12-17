import { describe, expect, it } from "vitest";
import { FORM_IDS, SIM } from "../simulation/constants";
import { applyBlow } from "../simulation/shaping";
import {
  FORM_BLUEPRINTS,
  GATHER_RADII,
  K,
  bellyRadius,
  classifyForm,
  cloneRadii,
  fillFraction,
  interiorVolumeMl,
  isVesselRadii,
  neckRatio,
  profileSmoothness,
  radiusAtU,
  sampleKnotProfile,
  wallThickness,
} from "./vesselProfile";

describe("vessel profile", () => {
  it("exposes twelve knots inside the radius clamp", () => {
    expect(K).toBe(12);
    for (const id of FORM_IDS) {
      const bp = FORM_BLUEPRINTS[id];
      expect(bp.radii).toHaveLength(K);
      for (const r of bp.radii) {
        expect(r).toBeGreaterThanOrEqual(SIM.minRadius);
        expect(r).toBeLessThanOrEqual(SIM.maxRadius);
      }
    }
    expect(isVesselRadii(cloneRadii(GATHER_RADII))).toBe(true);
    expect(isVesselRadii([1, 2, 3])).toBe(false);
  });

  it("samples a stable, clamped profile with matching endpoints", () => {
    const a = new Float64Array(SIM.profileSamples);
    const b = new Float64Array(SIM.profileSamples);
    sampleKnotProfile(GATHER_RADII, SIM.profileSamples, a);
    sampleKnotProfile(GATHER_RADII, SIM.profileSamples, b);
    expect(a).toBeInstanceOf(Float64Array);
    expect(a.length).toBe(40);
    expect(a[0]).toBeCloseTo(GATHER_RADII[0]!, 6);
    expect(a[39]).toBeCloseTo(GATHER_RADII[11]!, 6);
    for (let i = 0; i < a.length; i++) {
      expect(a[i]!).toBeGreaterThanOrEqual(SIM.minRadius);
      expect(a[i]!).toBeLessThanOrEqual(SIM.maxRadius);
    }
    // Out-of-bounds radii are clamped during sampling.
    const wild = new Array<number>(K).fill(9);
    const sampled = sampleKnotProfile(wild, SIM.profileSamples);
    expect(Math.max(...sampled)).toBeLessThanOrEqual(SIM.maxRadius);
  });

  it("interpolates knot radii at arbitrary heights", () => {
    const radii = FORM_BLUEPRINTS.vase.radii;
    expect(radiusAtU(radii, 0)).toBe(radii[0]);
    expect(radiusAtU(radii, 1)).toBe(radii[K - 1]);
    expect(radiusAtU(radii, -2)).toBe(radii[0]);
    expect(radiusAtU(radii, 0.025)).toBeCloseTo((radii[0]! + radii[1]!) / 2, 5);
  });

  it("gives each form a recognisable neck and belly", () => {
    for (const id of FORM_IDS) {
      const bp = FORM_BLUEPRINTS[id];
      expect(bellyRadius(bp.radii)).toBeGreaterThan(0.17);
      expect(neckRatio(bp.radii)).toBeLessThan(0.5);
      expect(fillFraction(bp.radii, id)).toBeCloseTo(1, 5);
      expect(fillFraction(GATHER_RADII, id)).toBeLessThan(0.05);
    }
    // Bulbous has the largest belly, elongated the narrowest.
    expect(bellyRadius(FORM_BLUEPRINTS.bulbous.radii)).toBeGreaterThan(bellyRadius(FORM_BLUEPRINTS.bottle.radii));
    expect(bellyRadius(FORM_BLUEPRINTS.elongated.radii)).toBeLessThan(bellyRadius(FORM_BLUEPRINTS.vase.radii));
    expect(FORM_BLUEPRINTS.bulbous.height).toBeLessThan(FORM_BLUEPRINTS.elongated.height);
  });

  it("classifies blueprints back to their own form and freeform otherwise", () => {
    for (const id of FORM_IDS) {
      const bp = FORM_BLUEPRINTS[id];
      expect(classifyForm(bp.radii, bp.height).form).toBe(id);
    }
    const odd = new Array<number>(K).fill(0.31);
    odd[0] = 0.08;
    odd[11] = 0.4;
    expect(classifyForm(odd, 0.5).form).toBe("freeform");
  });

  it("thins walls as the glass inflates", () => {
    const thick = wallThickness(0, 0.14);
    const thin = wallThickness(0, 0.38);
    expect(thick).toBeGreaterThan(thin);
    expect(wallThickness(0, 0.3)).toBeGreaterThan(wallThickness(1, 0.3));
  });

  it("computes a positive, bounded interior volume and smoothness", () => {
    const v = interiorVolumeMl(FORM_BLUEPRINTS.bottle.radii, 0.94);
    expect(v).toBeGreaterThan(150);
    expect(v).toBeLessThan(3200);
    expect(interiorVolumeMl(FORM_BLUEPRINTS.elongated.radii, 1)).toBeLessThan(v);
    expect(profileSmoothness(FORM_BLUEPRINTS.vase.radii)).toBeGreaterThan(0.8);
    expect(profileSmoothness([0.1, 0.3, 0.1, 0.3, 0.1, 0.3, 0.1, 0.3, 0.1, 0.3, 0.1, 0.3])).toBeLessThan(0.2);
  });

  it("reaches distinct geometry for every form when blown to full pressure", () => {
    const finals: number[][] = [];
    for (const id of FORM_IDS) {
      const radii = cloneRadii(GATHER_RADII);
      let height = 0.3;
      for (let i = 0; i < 600; i++) {
        height = applyBlow(radii, height, id, 0.8, 0.95, 1 / 30).heightScale;
      }
      expect(fillFraction(radii, id)).toBeGreaterThan(0.97);
      expect(classifyForm(radii, height).form).toBe(id);
      expect(height).toBeCloseTo(FORM_BLUEPRINTS[id].height, 2);
      finals.push(radii);
    }
    // Genuine geometry differences: bulbous belly vs elongated belly differ a lot.
    const bulbousBelly = bellyRadius(finals[2]!);
    const elongatedBelly = bellyRadius(finals[3]!);
    expect(bulbousBelly - elongatedBelly).toBeGreaterThan(0.15);
  });
});
