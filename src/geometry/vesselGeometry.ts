import * as THREE from "three";
import { SIM } from "../simulation/constants";
import { sampleKnotProfile, wallThickness } from "./vesselProfile";
import { TAU } from "../simulation/math";

export interface VesselSurfaceOptions {
  radialSegments?: number;
  profileSamples?: number;
}

/**
 * Procedural hollow glass vessel.
 *
 * The surface is one indexed BufferGeometry with fixed topology:
 *   - exterior lathe rings from base to rim
 *   - a rolled rim lip (outer bead then inner edge)
 *   - interior lathe rings from rim back down to the floor
 *   - a recessed base fan and an interior floor fan
 *
 * Profile edits only rewrite the position attribute in place and recompute
 * normals. No geometry is allocated after construction.
 */
export class VesselSurface {
  readonly geometry: THREE.BufferGeometry;
  readonly radialSegments: number;
  readonly profileSamples: number;
  readonly ringCount: number;
  readonly vertexCount: number;

  private readonly positions: Float32Array;
  private readonly sampled: Float64Array;
  private readonly baseCenterIndex: number;
  private readonly floorCenterIndex: number;
  private disposed = false;

  constructor(options: VesselSurfaceOptions = {}) {
    const S = options.radialSegments ?? SIM.radialSegments;
    const N = options.profileSamples ?? SIM.profileSamples;
    if (S < 8 || N < 8) throw new Error("VesselSurface needs at least 8 radial segments and 8 profile samples");
    this.radialSegments = S;
    this.profileSamples = N;
    const ringCount = 2 * N + 1;
    this.ringCount = ringCount;
    this.vertexCount = ringCount * S + 2;
    this.baseCenterIndex = ringCount * S;
    this.floorCenterIndex = ringCount * S + 1;

    this.positions = new Float32Array(this.vertexCount * 3);
    this.sampled = new Float64Array(N);

    const uvs = new Float32Array(this.vertexCount * 2);
    for (let r = 0; r < ringCount; r++) {
      for (let j = 0; j < S; j++) {
        const idx = r * S + j;
        uvs[idx * 2] = j / S;
        uvs[idx * 2 + 1] = r / (ringCount - 1);
      }
    }
    uvs[this.baseCenterIndex * 2 + 1] = 0;
    uvs[this.floorCenterIndex * 2 + 1] = 1;

    const indices: number[] = [];
    for (let r = 0; r < ringCount - 1; r++) {
      for (let j = 0; j < S; j++) {
        const j1 = (j + 1) % S;
        const a = r * S + j;
        const b = r * S + j1;
        const c = (r + 1) * S + j1;
        const d = (r + 1) * S + j;
        indices.push(a, d, c, a, c, b);
      }
    }
    // Exterior base fan (faces down).
    for (let j = 0; j < S; j++) {
      const j1 = (j + 1) % S;
      indices.push(j, j1, this.baseCenterIndex);
    }
    // Interior floor fan (faces up into the cavity).
    const lastRingOffset = (ringCount - 1) * S;
    for (let j = 0; j < S; j++) {
      const j1 = (j + 1) % S;
      indices.push(lastRingOffset + j1, lastRingOffset + j, this.floorCenterIndex);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, SIM.vesselHeight * 0.5, 0), 1.6);
    this.geometry = geometry;
  }

  /**
   * Rewrite the surface for a new profile. All arguments are optional except
   * radii so the same call handles blowing, shaping and final display.
   */
  update(radii: readonly number[], heightScale: number, wobble = 0, scale = 1): this {
    if (this.disposed) return this;
    const S = this.radialSegments;
    const N = this.profileSamples;
    const H = SIM.vesselHeight * Math.max(0.05, heightScale);
    const buf = this.sampled;
    sampleKnotProfile(radii, N, buf);

    const pos = this.positions;
    // Precompute ring radii and heights so the angle loop stays tight.
    const ringRadius = new Float64Array(2 * N + 1);
    const ringY = new Float64Array(2 * N + 1);
    const top = N - 1;
    const uTop = 1;
    const rTop = buf[top]!;
    const tTop = wallThickness(uTop, rTop);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      ringRadius[i] = buf[i]!;
      ringY[i] = u * H;
    }
    // Rolled rim lip: outer bead then inner edge.
    ringRadius[N] = rTop + 0.0065;
    ringY[N] = H + 0.008;
    ringRadius[N + 1] = Math.max(rTop - tTop, SIM.minInnerRadius);
    ringY[N + 1] = H + 0.004;
    for (let k = N + 2; k <= 2 * N; k++) {
      const i = 2 * N - k; // N-2 .. 0
      const u = i / (N - 1);
      const r = buf[i]!;
      const t = wallThickness(u, r);
      ringRadius[k] = Math.max(r - t, SIM.minInnerRadius);
      ringY[k] = u * H + t * 0.85 * Math.pow(1 - u, 1.6);
    }

    const ovalAmp = wobble * 0.17;
    for (let k = 0; k <= 2 * N; k++) {
      const R = ringRadius[k]! * scale;
      const y = ringY[k]! * scale;
      const base = k * S * 3;
      for (let j = 0; j < S; j++) {
        const theta = (j / S) * TAU;
        const oval = 1 + ovalAmp * Math.cos(2 * theta);
        const c = Math.cos(theta);
        const s = Math.sin(theta);
        const idx = base + j * 3;
        pos[idx] = R * oval * c;
        pos[idx + 1] = y;
        pos[idx + 2] = R * oval * s;
      }
    }
    // Base punt and interior floor centre.
    const b = this.baseCenterIndex * 3;
    pos[b] = 0;
    pos[b + 1] = 0.024 * heightScale * scale;
    pos[b + 2] = 0;
    const f = this.floorCenterIndex * 3;
    pos[f] = 0;
    pos[f + 1] = ringY[2 * N]! * scale + 0.01 * scale;
    pos[f + 2] = 0;

    const positionAttr = this.geometry.getAttribute("position") as THREE.BufferAttribute;
    positionAttr.needsUpdate = true;
    this.geometry.computeVertexNormals();
    const normalAttr = this.geometry.getAttribute("normal") as THREE.BufferAttribute;
    normalAttr.needsUpdate = true;
    return this;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.geometry.dispose();
  }
}

export function createVesselSurface(options?: VesselSurfaceOptions): VesselSurface {
  return new VesselSurface(options);
}
