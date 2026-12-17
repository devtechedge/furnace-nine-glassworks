import { describe, expect, it } from "vitest";
import {
  FORM_BLUEPRINTS,
  GATHER_RADII,
  cloneRadii,
  fillFraction,
  neckRatio,
  radiusAtU,
} from "../geometry/vesselProfile";
import { SIM, TOOL_IDS } from "./constants";
import { applyBlow, applyToolPass, TOO_STIFF_WORKABILITY } from "./shaping";
import { smoothstep } from "./math";

describe("shaping tools", () => {
  const base = cloneRadii(FORM_BLUEPRINTS.bottle.radii);

  it("refuses to shape glass that is too stiff", () => {
    const out = applyToolPass({
      radii: base,
      heightScale: 0.94,
      wobble: 0.2,
      tool: "jacks",
      pointerU: 0.6,
      workability: TOO_STIFF_WORKABILITY - 0.05,
      rotation: 60,
    });
    expect(out.changed).toBe(false);
    expect(out.message).toMatch(/Reheat/);
    expect(out.radii).toEqual(base);
  });

  it("narrows the region under the pointer with jacks and beats glass with hot workability", () => {
    const pointerU = 0.6;
    const before = radiusAtU(base, pointerU);
    const hot = applyToolPass({
      radii: base,
      heightScale: 0.94,
      wobble: 0,
      tool: "jacks",
      pointerU,
      workability: 1,
      rotation: 60,
    });
    const cool = applyToolPass({
      radii: base,
      heightScale: 0.94,
      wobble: 0,
      tool: "jacks",
      pointerU,
      workability: 0.3,
      rotation: 60,
    });
    expect(hot.changed).toBe(true);
    expect(radiusAtU(hot.radii, pointerU)).toBeLessThan(before);
    expect(radiusAtU(cool.radii, pointerU)).toBeLessThan(before);
    expect(before - radiusAtU(hot.radii, pointerU)).toBeGreaterThan(before - radiusAtU(cool.radii, pointerU));
    // Far away knots stay nearly untouched.
    expect(radiusAtU(hot.radii, 0.05)).toBeCloseTo(radiusAtU(base, 0.05), 2);
    // The tool never leaves the valid radius band.
    for (const r of hot.radii) {
      expect(r).toBeGreaterThanOrEqual(SIM.minRadius);
      expect(r).toBeLessThanOrEqual(SIM.maxRadius);
    }
  });

  it("smooths and compresses with the wooden block", () => {
    // A belly bulge at knot 5.
    const lumpy = cloneRadii(base);
    lumpy[5] = 0.42;
    const out = applyToolPass({
      radii: lumpy,
      heightScale: 0.94,
      wobble: 0,
      tool: "block",
      pointerU: 0.48,
      workability: 1,
      rotation: 60,
    });
    expect(out.radii[5]!).toBeLessThan(lumpy[5]!);
    expect(out.radii[4]! + out.radii[6]!).toBeGreaterThan(lumpy[4]! + lumpy[6]!);
  });

  it("cuts a lip with shears and trims the rim when pointed at the opening", () => {
    const cut = applyToolPass({
      radii: base,
      heightScale: 0.94,
      wobble: 0,
      tool: "shears",
      pointerU: 0.71,
      workability: 1,
      rotation: 60,
    });
    expect(radiusAtU(cut.radii, 0.71)).toBeLessThan(radiusAtU(base, 0.71));
    expect(neckRatio(cut.radii)).toBeLessThan(neckRatio(base));
    const trim = applyToolPass({
      radii: base,
      heightScale: 0.94,
      wobble: 0,
      tool: "shears",
      pointerU: 0.96,
      workability: 1,
      rotation: 60,
    });
    expect(trim.heightScale).toBeLessThan(0.94);
    expect(trim.radii[11]!).toBeLessThan(base[11]!);
  });

  it("opens the wall with the paddle and trues the shape with the marver", () => {
    const paddle = applyToolPass({
      radii: base,
      heightScale: 0.94,
      wobble: 0,
      tool: "paddle",
      pointerU: 0.36,
      workability: 1,
      rotation: 60,
    });
    expect(radiusAtU(paddle.radii, 0.36)).toBeGreaterThan(radiusAtU(base, 0.36));
    expect(paddle.heightScale).toBeLessThan(0.94);

    const lumpy = cloneRadii(base);
    lumpy[2] = 0.4;
    const marver = applyToolPass({
      radii: lumpy,
      heightScale: 0.5,
      wobble: 0,
      tool: "marver",
      pointerU: 0.5,
      workability: 1,
      rotation: 60,
    });
    expect(marver.radii[2]!).toBeLessThan(lumpy[2]!);
    expect(marver.heightScale).toBeGreaterThan(0.5);
  });

  it("adds wobble when rotating slowly and heals it when spinning fast", () => {
    const slow = applyToolPass({
      radii: base,
      heightScale: 0.94,
      wobble: 0.1,
      tool: "paddle",
      pointerU: 0.4,
      workability: 1,
      rotation: 4,
    });
    const fast = applyToolPass({
      radii: base,
      heightScale: 0.94,
      wobble: 0.1,
      tool: "paddle",
      pointerU: 0.4,
      workability: 1,
      rotation: 60,
    });
    expect(slow.wobble).toBeGreaterThan(0.1);
    expect(fast.wobble).toBeLessThan(0.1);
  });

  it("every tool changes real geometry", () => {
    for (const tool of TOOL_IDS) {
      const out = applyToolPass({
        radii: GATHER_RADII,
        heightScale: 0.3,
        wobble: 0,
        tool,
        pointerU: 0.5,
        workability: 0.9,
        rotation: 50,
      });
      const delta =
        out.radii.reduce((s, r, i) => s + Math.abs(r - GATHER_RADII[i]!), 0) + Math.abs(out.heightScale - 0.3);
      expect(delta, tool).toBeGreaterThan(0.004);
    }
  });

  it("blows the gather toward the chosen form and never shrinks it", () => {
    const radii = cloneRadii(GATHER_RADII);
    let height = 0.3;
    for (let i = 0; i < 60; i++) {
      height = applyBlow(radii, height, "bulbous", 0.7, 0.9, 1 / 30).heightScale;
    }
    expect(fillFraction(radii, "bulbous")).toBeGreaterThan(0.5);
    // Tools can go beyond the envelope; a second breath must not undo them.
    radii[4] = 0.42;
    const before = radii[4]!;
    for (let i = 0; i < 120; i++) {
      height = applyBlow(radii, height, "bulbous", 1, 1, 1 / 30).heightScale;
    }
    expect(radii[4]!).toBe(before);
    expect(height).toBeGreaterThan(0.8);
    expect(height).toBeLessThanOrEqual(FORM_BLUEPRINTS.bulbous.height);
  });

  it("inflates far less when the glass is stiff", () => {
    const hot = cloneRadii(GATHER_RADII);
    const cold = cloneRadii(GATHER_RADII);
    let hHot = 0.3;
    let hCold = 0.3;
    for (let i = 0; i < 60; i++) {
      hHot = applyBlow(hot, hHot, "bottle", 0.7, 0.95, 1 / 30).heightScale;
      hCold = applyBlow(cold, hCold, "bottle", 0.7, 0.08, 1 / 30).heightScale;
    }
    expect(fillFraction(hot, "bottle")).toBeGreaterThan(fillFraction(cold, "bottle") + 0.3);
    expect(hHot).toBeGreaterThan(hCold);
    // Zero pressure means zero inflation.
    const still = cloneRadii(GATHER_RADII);
    applyBlow(still, 0.3, "bottle", 0, 1, 1);
    expect(still).toEqual(GATHER_RADII);
    expect(smoothstep(1, 1, 0.5)).toBe(0);
  });
});
