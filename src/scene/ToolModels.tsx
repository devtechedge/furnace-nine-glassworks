import { useMemo } from "react";
import * as THREE from "three";
import { M } from "../materials/materials";

/**
 * Small procedural tool models shared by the tool tray, wall rack and clutter.
 * Each is authored around its own origin with the working end towards +X.
 */

export function WoodBlock({ position, rotation = [0, 0, 0], scale = 1 }: { position: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const points = useMemo(
    () =>
      [
        [0.0, 0.0],
        [0.05, 0.002],
        [0.075, 0.03],
        [0.082, 0.085],
        [0.074, 0.125],
        [0.061, 0.127],
        [0.064, 0.085],
        [0.05, 0.036],
        [0.0, 0.024],
      ].map(([x, y]) => new THREE.Vector2(x, y)),
    [],
  );
  return (
    <mesh position={position} rotation={rotation} scale={scale} material={M.matte(0xc59a66, 0.7, 0.02)} castShadow>
      <latheGeometry args={[points, 24]} />
    </mesh>
  );
}

export function Jacks({ position, rotation = [0, 0, 0], scale = 1 }: { position: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const steel = M.steel(2);
  const wood = M.matte(0x9a6a3c, 0.75, 0.02);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      {/* Two curved jaws */}
      <mesh position={[0.03, 0, 0.035]} material={steel} rotation={[0, 0, Math.PI / 2]} castShadow>
        <torusGeometry args={[0.085, 0.013, 8, 18, Math.PI * 0.9]} />
      </mesh>
      <mesh position={[0.03, 0, -0.035]} material={steel} rotation={[0, 0, Math.PI / 2]} castShadow>
        <torusGeometry args={[0.085, 0.013, 8, 18, Math.PI * 0.9]} />
      </mesh>
      {/* Pivot boss */}
      <mesh position={[-0.045, 0, 0]} material={M.brass()} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.022, 0.022, 0.11, 12]} />
      </mesh>
      {/* Handles */}
      <mesh position={[-0.2, 0, 0.035]} material={steel} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.011, 0.013, 0.32, 10]} />
      </mesh>
      <mesh position={[-0.2, 0, -0.035]} material={steel} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.011, 0.013, 0.32, 10]} />
      </mesh>
      {/* Wooden grips */}
      <mesh position={[-0.31, 0, 0.035]} material={wood} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.13, 10]} />
      </mesh>
      <mesh position={[-0.31, 0, -0.035]} material={wood} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.022, 0.022, 0.13, 10]} />
      </mesh>
    </group>
  );
}

export function Shears({ position, rotation = [0, 0, 0], scale = 1 }: { position: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const steel = M.steel(2);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh position={[0.1, 0, 0.014]} rotation={[0, 0.07, 0]} material={steel} castShadow>
        <boxGeometry args={[0.4, 0.014, 0.042]} />
      </mesh>
      <mesh position={[0.1, 0, -0.014]} rotation={[0, -0.07, 0]} material={steel} castShadow>
        <boxGeometry args={[0.4, 0.014, 0.042]} />
      </mesh>
      <mesh position={[-0.1, 0.012, 0.045]} rotation={[0, 0.32, 0]} material={steel}>
        <boxGeometry args={[0.19, 0.014, 0.03]} />
      </mesh>
      <mesh position={[-0.1, 0.012, -0.045]} rotation={[0, -0.32, 0]} material={steel}>
        <boxGeometry args={[0.19, 0.014, 0.03]} />
      </mesh>
      <mesh position={[-0.23, 0.012, 0.085]} rotation={[Math.PI / 2, 0, 0]} material={steel}>
        <torusGeometry args={[0.048, 0.012, 8, 16]} />
      </mesh>
      <mesh position={[-0.23, 0.012, -0.085]} rotation={[Math.PI / 2, 0, 0]} material={steel}>
        <torusGeometry args={[0.048, 0.012, 8, 16]} />
      </mesh>
      <mesh position={[0.0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.brass()}>
        <cylinderGeometry args={[0.018, 0.018, 0.045, 10]} />
      </mesh>
    </group>
  );
}

export function Paddle({ position, rotation = [0, 0, 0], scale = 1 }: { position: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const wood = M.matte(0xb88856, 0.72, 0.02);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh position={[0.19, 0, 0]} material={wood} castShadow>
        <boxGeometry args={[0.3, 0.014, 0.15]} />
      </mesh>
      <mesh position={[-0.12, 0, 0]} material={wood} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.021, 0.024, 0.34, 10]} />
      </mesh>
      <mesh position={[0.035, 0, 0]} material={M.darkIron()} castShadow>
        <boxGeometry args={[0.03, 0.024, 0.07]} />
      </mesh>
    </group>
  );
}

export function Tongs({ position, rotation = [0, 0, 0], scale = 1 }: { position: [number, number, number]; rotation?: [number, number, number]; scale?: number }) {
  const steel = M.steel(2);
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh position={[0.02, 0, 0.03]} rotation={[0, 0.06, Math.PI / 2]} material={steel}>
        <cylinderGeometry args={[0.011, 0.013, 0.62, 8]} />
      </mesh>
      <mesh position={[0.02, 0, -0.03]} rotation={[0, -0.06, Math.PI / 2]} material={steel}>
        <cylinderGeometry args={[0.011, 0.013, 0.62, 8]} />
      </mesh>
      <mesh position={[0.34, 0, 0.012]} rotation={[0, 0.5, 0]} material={steel}>
        <boxGeometry args={[0.09, 0.025, 0.04]} />
      </mesh>
      <mesh position={[0.34, 0, -0.012]} rotation={[0, -0.5, 0]} material={steel}>
        <boxGeometry args={[0.09, 0.025, 0.04]} />
      </mesh>
      <mesh position={[0, 0, 0]} material={M.brass()}>
        <cylinderGeometry args={[0.026, 0.026, 0.03, 10]} />
      </mesh>
    </group>
  );
}

export function PuntyRod({ position, rotation = [0, 0, 0], length = 1.25 }: { position: [number, number, number]; rotation?: [number, number, number]; length?: number }) {
  const steel = M.steel(2);
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={steel} castShadow>
        <cylinderGeometry args={[0.016, 0.02, length, 10]} />
      </mesh>
      <mesh position={[length / 2 - 0.06, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={M.brass()}>
        <cylinderGeometry args={[0.032, 0.032, 0.06, 12]} />
      </mesh>
      <mesh position={[-length / 2 + 0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={steel}>
        <cylinderGeometry args={[0.036, 0.036, 0.1, 12]} />
      </mesh>
    </group>
  );
}

export function Poker({ position, rotation = [0, 0, 0] }: { position: [number, number, number]; rotation?: [number, number, number] }) {
  const steel = M.steel(2);
  return (
    <group position={position} rotation={rotation}>
      <mesh rotation={[0, 0, Math.PI / 2]} material={steel} castShadow>
        <cylinderGeometry args={[0.011, 0.013, 0.82, 8]} />
      </mesh>
      <mesh position={[0.41, 0.035, 0]} material={steel}>
        <boxGeometry args={[0.16, 0.025, 0.03]} />
      </mesh>
      <mesh position={[-0.42, 0, 0]} material={M.brass()}>
        <torusGeometry args={[0.045, 0.012, 8, 16]} />
      </mesh>
    </group>
  );
}

/** A small hand ladle for pouring water or frit. */
export function Ladle({ position, rotation = [0, 0, 0] }: { position: [number, number, number]; rotation?: [number, number, number] }) {
  const steel = M.steel(2);
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={steel}>
        <cylinderGeometry args={[0.012, 0.012, 0.5, 8]} />
      </mesh>
      <mesh position={[0.27, 0.03, 0]} material={steel}>
        <sphereGeometry args={[0.075, 14, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
      </mesh>
    </group>
  );
}
