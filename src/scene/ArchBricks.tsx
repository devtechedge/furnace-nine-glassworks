import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createRng } from "../simulation/math";

export interface ArchBricksProps {
  face: "px" | "pz";
  /** World coordinate of the wall face the bricks sit on (they protrude around it). */
  at: number;
  cxWorld: number;
  halfWidth: number;
  bottom: number;
  spring: number;
  top: number;
  material: THREE.Material;
  archCount?: number;
  jambBottom?: number;
  protrusion?: number;
  seed?: number;
}

/**
 * Instanced voussoir bricks framing an arched opening. One draw call per arch.
 */
export function ArchBricks({
  face,
  at,
  cxWorld,
  halfWidth: hw,
  bottom,
  spring,
  top,
  material,
  archCount = 11,
  jambBottom,
  protrusion = 0.09,
  seed = 1,
}: ArchBricksProps) {
  const mesh = useMemo(() => {
    const rng = createRng(seed * 97 + 13);
    const ry = Math.max(0.02, top - spring);
    const thickness = 0.19;
    const depth = 0.11;
    const items: Array<{ pos: [number, number, number]; basis: [THREE.Vector3, THREE.Vector3, THREE.Vector3]; scale: [number, number, number] }> = [];

    const push = (s: number, y: number, txS: number, ty: number, nS: number, nY: number, len: number) => {
      const lx = txS;
      const ly = ty;
      const jitter = 1 + (rng() - 0.5) * 0.16;
      if (face === "px") {
        const X = new THREE.Vector3(0, ly, lx);
        const Y = new THREE.Vector3(0, nY, nS);
        const Z = new THREE.Vector3().crossVectors(X, Y);
        items.push({
          pos: [at + (rng() - 0.5) * 0.012, y, cxWorld + s],
          basis: [X, Y, Z],
          scale: [len * jitter, thickness, depth],
        });
      } else {
        const X = new THREE.Vector3(lx, ly, 0);
        const Y = new THREE.Vector3(nS, nY, 0);
        const Z = new THREE.Vector3().crossVectors(X, Y);
        items.push({
          pos: [cxWorld + s, y, at + (rng() - 0.5) * 0.012],
          basis: [X, Y, Z],
          scale: [len * jitter, thickness, depth],
        });
      }
    };

    // Voussoirs across the arch.
    const arcLen = Math.PI * Math.sqrt((hw * hw + ry * ry) / 2);
    const len = (arcLen / archCount) * 1.12;
    for (let i = 0; i < archCount; i++) {
      const a = Math.PI - ((i + 0.5) / archCount) * Math.PI;
      const s = (hw + 0.07) * Math.cos(a);
      const y = spring + (ry + 0.07) * Math.sin(a);
      // Tangent (increasing s) and outward normal of the ellipse.
      let txS = hw * Math.sin(a);
      let ty = -ry * Math.cos(a);
      const tl = Math.hypot(txS, ty) || 1;
      txS /= tl;
      ty /= tl;
      let nS = Math.cos(a) / hw;
      let nY = Math.sin(a) / ry;
      const nl = Math.hypot(nS, nY) || 1;
      nS /= nl;
      nY /= nl;
      push(s, y, txS, ty, nS, nY, len);
      // A second, slightly wider ring of keystone bricks behind for relief.
      if (i % 2 === 0) {
        push(
          (hw + 0.07 + 0.17) * Math.cos(a),
          spring + (ry + 0.07 + 0.17) * Math.sin(a),
          txS,
          ty,
          nS,
          nY,
          len * 1.08,
        );
      }
    }

    // Jamb bricks up both sides.
    const jb = jambBottom ?? Math.max(0.05, bottom - 0.3);
    const brickH = 0.135;
    const rows = Math.max(0, Math.floor((spring - jb) / (brickH + 0.015)));
    for (let r = 0; r < rows; r++) {
      const y = jb + brickH / 2 + r * (brickH + 0.015);
      for (const side of [-1, 1]) {
        push(side * (hw + 0.07), y, 0, 1, side, 0, brickH);
      }
    }

    const geo = new THREE.BoxGeometry(1, 1, 1);
    const inst = new THREE.InstancedMesh(geo, material, items.length);
    const m = new THREE.Matrix4();
    const sx = new THREE.Vector3();
    items.forEach((it, i) => {
      sx.copy(it.basis[0]).multiplyScalar(it.scale[0]);
      const sy = it.basis[1].clone().multiplyScalar(it.scale[1]);
      const sz = it.basis[2].clone().multiplyScalar(it.scale[2]);
      m.makeBasis(sx, sy, sz);
      m.setPosition(it.pos[0], it.pos[1], it.pos[2]);
      inst.setMatrixAt(i, m);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    void protrusion;
    return inst;
  }, [face, at, cxWorld, hw, bottom, spring, top, material, archCount, jambBottom, protrusion, seed]);

  useEffect(() => {
    return () => {
      mesh.geometry.dispose();
    };
  }, [mesh]);

  return <primitive object={mesh} />;
}
