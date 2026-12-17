import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getTextures } from "../materials/textures";
import { createRng } from "../simulation/math";
import { fxState } from "./fxState";

interface Mote {
  base: [number, number, number];
  amp: [number, number, number];
  speed: number;
  phase: number;
}

/**
 * Dust motes drifting through the warm light above the bench. A single points
 * draw call, animated on the CPU because the count stays small (about 120).
 */
export function DustMotes({ count = 120 }: { count?: number }) {
  const geometry = useMemo(() => {
    const rng = createRng(1701);
    const positions = new Float32Array(count * 3);
    const motes: Mote[] = [];
    for (let i = 0; i < count; i++) {
      const base: [number, number, number] = [
        -3.2 + rng() * 7.4,
        0.7 + rng() * 2.9,
        -1.4 + rng() * 5.2,
      ];
      motes.push({
        base,
        amp: [0.14 + rng() * 0.3, 0.1 + rng() * 0.26, 0.1 + rng() * 0.24],
        speed: 0.25 + rng() * 0.55,
        phase: rng() * Math.PI * 2,
      });
      positions[i * 3] = base[0];
      positions[i * 3 + 1] = base[1];
      positions[i * 3 + 2] = base[2];
    }
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", attr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 2.0, 1.2), 8);
    return { geo, motes };
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: getTextures().glow,
        color: new THREE.Color("#ffd9a4"),
        size: 0.034,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );

  useEffect(
    () => () => {
      geometry.geo.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const t = fxState.time;
    const attr = geometry.geo.getAttribute("position") as THREE.BufferAttribute;
    const arr = attr.array as Float32Array;
    for (let i = 0; i < count; i++) {
      const m = geometry.motes[i]!;
      const s = t * m.speed + m.phase;
      arr[i * 3] = m.base[0] + Math.sin(s * 1.1) * m.amp[0] + Math.sin(s * 2.3 + 1.0) * 0.05;
      arr[i * 3 + 1] = m.base[1] + Math.sin(s * 0.9 + 1.7) * m.amp[1] + ((t * 0.02 + m.phase) % 0.4) * 0.3 - 0.06;
      arr[i * 3 + 2] = m.base[2] + Math.cos(s * 1.3) * m.amp[2];
    }
    attr.needsUpdate = true;
  });

  return <points geometry={geometry.geo} material={material} frustumCulled={false} />;
}

/**
 * Background haze: a single big additive card low behind the furnace bank
 * that fakes light scattering in the smoky air.
 */
export function HazeCards() {
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: getTextures().glow,
        color: new THREE.Color("#ff7d33"),
        transparent: true,
        opacity: 0.13,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => mat.dispose(), [mat]);
  return (
    <group>
      <mesh position={[-3.4, 2.6, -1.6]} rotation={[0, 0.5, 0]} material={mat}>
        <planeGeometry args={[8.6, 5.2]} />
      </mesh>
      <mesh position={[0.2, 2.2, 1.5]} rotation={[0, 0.1, 0]} material={mat}>
        <planeGeometry args={[4.2, 2.4]} />
      </mesh>
    </group>
  );
}
