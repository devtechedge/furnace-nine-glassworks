import * as THREE from "three";

/**
 * Arched openings built from extruded shapes. Slabs are authored in world
 * coordinates so the furnace, glory hole and lehr walls line up exactly with
 * their openings without any per-mesh rotation bookkeeping.
 */

export interface SlabHole {
  /** Centre of the opening along the face, in world coordinates (z for px, x for pz). */
  cxWorld: number;
  halfWidth: number;
  /** Sill height of the opening. */
  bottom: number;
  /** Height where the straight jambs meet the arch. */
  spring: number;
  /** Height of the crown. */
  top: number;
}

export interface ArchedSlabOptions {
  /** Which vertical face of the slab is the "front": +x (xMax) or +z (zMax). */
  face: "px" | "pz";
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
  height: number;
  thickness: number;
  hole?: SlabHole;
  curveSegments?: number;
}

function addArchHole(shape: THREE.Shape, hole: SlabHole, cx: number, height: number): void {
  const { halfWidth: hw, bottom, spring, top } = hole;
  const path = new THREE.Path();
  path.moveTo(cx - hw, bottom);
  path.lineTo(cx - hw, Math.min(spring, height));
  path.absellipse(cx, Math.min(spring, height), hw, Math.max(0.02, top - spring), Math.PI, 0, true, 0);
  path.lineTo(cx + hw, bottom);
  path.lineTo(cx - hw, bottom);
  shape.holes.push(path);
}

/**
 * Rectangular wall slab with an optional arched opening. The front face sits
 * on xMax (for "px") or zMax (for "pz"); the slab extends inward by thickness.
 */
export function buildArchedSlab(opts: ArchedSlabOptions): THREE.ExtrudeGeometry {
  const { face, xMin, xMax, zMin, zMax, height, thickness, hole } = opts;
  const curveSegments = opts.curveSegments ?? 20;
  const shape = new THREE.Shape();

  if (face === "px") {
    const span = zMax - zMin;
    shape.moveTo(0, 0);
    shape.lineTo(span, 0);
    shape.lineTo(span, height);
    shape.lineTo(0, height);
    shape.lineTo(0, 0);
    if (hole) {
      // Shape x maps to world z as: worldZ = zMax - shapeX.
      addArchHole(shape, hole, zMax - hole.cxWorld, height);
    }
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
      curveSegments,
    });
    geo.rotateY(Math.PI / 2);
    geo.translate(xMax - thickness, 0, zMax);
    return geo;
  }

  const span = xMax - xMin;
  shape.moveTo(0, 0);
  shape.lineTo(span, 0);
  shape.lineTo(span, height);
  shape.lineTo(0, height);
  shape.lineTo(0, 0);
  if (hole) {
    // Shape x maps to world x as: worldX = xMin + shapeX.
    addArchHole(shape, hole, hole.cxWorld - xMin, height);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments,
  });
  geo.translate(xMin, 0, zMax - thickness);
  return geo;
}

export interface ArchRingOptions {
  face: "px" | "pz";
  /** World coordinate of the plane where the ring is mounted. */
  at: number;
  /** World centre along the face (z for px, x for pz). */
  cxWorld: number;
  halfWidth: number;
  bottom: number;
  spring: number;
  top: number;
  /** Width of the glowing rim that frames the opening. */
  band?: number;
  /** Depth the ring projects out of the wall. */
  depth?: number;
  curveSegments?: number;
}

/**
 * Flat arch-shaped rim (outer arch minus inner opening) used for hot firebrick
 * mouth liners and iron door surrounds.
 */
export function buildArchRing(opts: ArchRingOptions): THREE.ExtrudeGeometry {
  const { face, at, cxWorld, halfWidth: hw, bottom, spring, top } = opts;
  const band = opts.band ?? 0.11;
  const depth = opts.depth ?? 0.07;
  const curveSegments = opts.curveSegments ?? 18;

  const outer = new THREE.Shape();
  const cx = 0;
  outer.moveTo(cx - hw - band, bottom - band);
  outer.lineTo(cx - hw - band, spring);
  outer.absellipse(cx, spring, hw + band, Math.max(0.02, top - spring + band), Math.PI, 0, true, 0);
  outer.lineTo(cx + hw + band, bottom - band);
  outer.lineTo(cx - hw - band, bottom - band);

  const inner = new THREE.Path();
  inner.moveTo(cx - hw, bottom);
  inner.lineTo(cx - hw, spring);
  inner.absellipse(cx, spring, hw, Math.max(0.02, top - spring), Math.PI, 0, true, 0);
  inner.lineTo(cx + hw, bottom);
  inner.lineTo(cx - hw, bottom);
  outer.holes.push(inner);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: false,
    curveSegments,
  });
  if (face === "px") {
    // Local x -> world -z, local z -> world +x.
    geo.rotateY(Math.PI / 2);
    geo.translate(at, 0, cxWorld);
  } else {
    geo.translate(cxWorld, 0, at);
  }
  return geo;
}

/** Solid arched door leaf, origin at bottom centre, facing +Z. */
export function buildArchDoor(width: number, height: number, thickness: number): THREE.ExtrudeGeometry {
  const hw = width / 2;
  const spring = height - Math.min(hw, height * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, spring);
  shape.absellipse(0, spring, hw, height - spring, 0, Math.PI, false, 0);
  shape.lineTo(-hw, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 16 });
  geo.translate(0, 0, -thickness / 2);
  return geo;
}

/**
 * Points along an arch outline (left jamb bottom -> up -> over the crown ->
 * down the right jamb) in face-local 2D, for placing voussoir bricks.
 */
export function archOutline(
  hole: { cx: number; halfWidth: number; bottom: number; spring: number; top: number },
  steps = 12,
): Array<{ s: number; y: number; angle: number }> {
  const { cx, halfWidth: hw, spring, top } = hole;
  const out: Array<{ s: number; y: number; angle: number }> = [];
  const ry = Math.max(0.02, top - spring);
  // Left jamb bricks are not included; only the arch ring itself.
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI - (i / steps) * Math.PI;
    const s = cx + hw * Math.cos(a);
    const y = spring + ry * Math.sin(a);
    // Tangent to the ellipse, for orienting each brick.
    const tx = -hw * Math.sin(a);
    const ty = ry * Math.cos(a);
    const angle = Math.atan2(ty, tx);
    out.push({ s, y, angle });
  }
  return out;
}
