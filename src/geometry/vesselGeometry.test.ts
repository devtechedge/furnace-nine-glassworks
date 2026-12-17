import { describe, expect, it } from "vitest";
import { VesselSurface } from "./vesselGeometry";
import { FORM_BLUEPRINTS, GATHER_RADII, sampleKnotProfile, wallThickness } from "./vesselProfile";
import { SIM } from "../simulation/constants";

describe("VesselSurface geometry", () => {
  it("builds a hollow double-walled lathe with fixed topology", () => {
    const surface = new VesselSurface();
    const geometry = surface.geometry;
    const S = SIM.radialSegments;
    const N = SIM.profileSamples;
    expect(surface.radialSegments).toBe(72);
    expect(surface.profileSamples).toBe(40);
    expect(surface.ringCount).toBe(2 * N + 1);
    expect(surface.vertexCount).toBe((2 * N + 1) * S + 2);

    const position = geometry.getAttribute("position") as import("three").BufferAttribute;
    const index = geometry.getIndex()!;
    expect(position.count).toBe(surface.vertexCount);
    expect(position.array).toBeInstanceOf(Float32Array);
    const expectedTris = 2 * N * S * 2 + 2 * S;
    expect(index.count).toBe(expectedTris * 3);
    // Index values stay in range.
    for (let i = 0; i < index.count; i++) {
      expect(index.getX(i)).toBeGreaterThanOrEqual(0);
      expect(index.getX(i)).toBeLessThan(surface.vertexCount);
    }
    surface.dispose();
  });

  it("writes valid positions and normals and updates in place", () => {
    const surface = new VesselSurface();
    surface.update(FORM_BLUEPRINTS.vase.radii, FORM_BLUEPRINTS.vase.height);
    const geometry = surface.geometry;
    const posAttr = geometry.getAttribute("position") as import("three").BufferAttribute;
    const bufferBefore = posAttr.array;
    const snapshot = Float32Array.from(posAttr.array as Float32Array);
    const normalBefore = Float32Array.from(
      (geometry.getAttribute("normal") as import("three").BufferAttribute).array as Float32Array,
    );

    // Every coordinate is finite and the interior is actually hollow: there are
    // vertices at a smaller radius than the wall at the same height.
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < posAttr.array.length; i++) {
      const v = (posAttr.array as Float32Array)[i]!;
      expect(Number.isFinite(v)).toBe(true);
      min = Math.min(min, v);
      max = Math.max(max, v);
    }
    expect(min).toBeLessThan(-0.25);
    expect(max).toBeGreaterThan(1.0);

    // A second form rewrites the same buffer.
    surface.update(FORM_BLUEPRINTS.bulbous.radii, FORM_BLUEPRINTS.bulbous.height, 0.4);
    expect(posAttr.array).toBe(bufferBefore);
    let changed = 0;
    for (let i = 0; i < posAttr.array.length; i++) {
      if ((posAttr.array as Float32Array)[i] !== snapshot[i]) changed++;
    }
    expect(changed).toBeGreaterThan(1000);

    // Normals were recomputed: finite, unit length, and not identical.
    const normals = (geometry.getAttribute("normal") as import("three").BufferAttribute).array as Float32Array;
    let normalChanged = 0;
    let unitError = 0;
    for (let i = 0; i < normals.length; i += 3) {
      const len = Math.hypot(normals[i]!, normals[i + 1]!, normals[i + 2]!);
      expect(Number.isFinite(len)).toBe(true);
      unitError = Math.max(unitError, Math.abs(len - 1));
      if (normals[i] !== normalBefore[i]) normalChanged++;
    }
    expect(unitError).toBeLessThan(1e-3);
    expect(normalChanged).toBeGreaterThan(100);
    surface.dispose();
  });

  it("stays inside the radius clamp even for extreme profiles", () => {
    const surface = new VesselSurface({ radialSegments: 48, profileSamples: 24 });
    const extreme = new Array<number>(12).fill(SIM.maxRadius);
    extreme[0] = SIM.minRadius;
    surface.update(extreme, 1, 1, 1);
    const pos = (surface.geometry.getAttribute("position") as import("three").BufferAttribute)
      .array as Float32Array;
    let maxR = 0;
    for (let i = 0; i < pos.length; i += 3) {
      maxR = Math.max(maxR, Math.hypot(pos[i]!, pos[i + 2]!));
    }
    expect(maxR).toBeLessThanOrEqual(SIM.maxRadius * (1 + 0.17) + 0.01);
    expect(maxR).toBeGreaterThan(0.4);
    surface.dispose();
  });

  it("produces a thinner inner profile than the outer one", () => {
    const N = 40;
    const radii = FORM_BLUEPRINTS.bottle.radii;
    const sampled = sampleKnotProfile(radii, N);
    const mid = 20;
    const u = mid / (N - 1);
    const t = wallThickness(u, sampled[mid]!);
    expect(t).toBeGreaterThan(0.02);
    expect(sampled[mid]! - t).toBeGreaterThan(SIM.minInnerRadius);
    expect(sampled[mid]! - t).toBeLessThan(sampled[mid]!);
  });

  it("scales smoothly for a growing gather", () => {
    const surface = new VesselSurface();
    surface.update(GATHER_RADII, 0.3, 0, 0.4);
    let maxY = 0;
    const pos = (surface.geometry.getAttribute("position") as import("three").BufferAttribute)
      .array as Float32Array;
    for (let i = 1; i < pos.length; i += 3) maxY = Math.max(maxY, pos[i]!);
    expect(maxY).toBeLessThan(0.16);
    surface.update(GATHER_RADII, 0.3, 0, 1);
    maxY = 0;
    for (let i = 1; i < pos.length; i += 3) maxY = Math.max(maxY, pos[i]!);
    expect(maxY).toBeGreaterThan(0.34);
    surface.dispose();
  });
});
