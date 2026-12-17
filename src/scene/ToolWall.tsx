import { useMemo } from "react";
import * as THREE from "three";
import { M } from "../materials/materials";
import { inspectHandlers } from "./interaction";
import { LAYOUT } from "./layout";
import { Jacks, Ladle, Paddle, Poker, PuntyRod, Shears, Tongs } from "./ToolModels";

function GlassJar({
  position,
  color,
}: {
  position: [number, number, number];
  color: string;
}) {
  return (
    <group position={position}>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.075, 0.08, 0.2, 16, 1, true]} />
        <meshPhysicalMaterial
          color="#cfe0e6"
          roughness={0.06}
          metalness={0}
          transparent
          opacity={0.28}
          clearcoat={1}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.075, 0]}>
        <cylinderGeometry args={[0.064, 0.07, 0.13, 14]} />
        <meshStandardMaterial color={color} roughness={0.55} metalness={0.1} emissive={color} emissiveIntensity={0.18} />
      </mesh>
      <mesh position={[0, 0.21, 0]} material={M.brass()}>
        <cylinderGeometry args={[0.08, 0.08, 0.028, 16]} />
      </mesh>
    </group>
  );
}

export function ToolWall() {
  const T = LAYOUT.toolWall;
  const handlers = useMemo(() => inspectHandlers("toolrack"), []);
  const wood = M.timber(2, 1, "dark");
  const steel = M.steel(2);
  const brass = M.brass();
  const cx = (T.minX + T.maxX) / 2;
  const width = T.maxX - T.minX;
  const boardMidY = (T.boardY + T.boardTop) / 2;
  const boardH = T.boardTop - T.boardY;
  const zBoard = T.z;

  return (
    <group>
      {/* Pegboard panel and frame */}
      <group {...handlers}>
        <mesh position={[cx, boardMidY, zBoard]} material={wood} receiveShadow>
          <boxGeometry args={[width, boardH, 0.05]} />
        </mesh>
        <mesh position={[cx, T.boardTop + 0.035, zBoard + 0.02]} material={M.timber(2, 1, "bench")} castShadow>
          <boxGeometry args={[width + 0.14, 0.07, 0.085]} />
        </mesh>
        <mesh position={[cx, T.boardY - 0.035, zBoard + 0.015]} material={M.timber(2, 1, "bench")}>
          <boxGeometry args={[width + 0.14, 0.07, 0.075]} />
        </mesh>
        {[T.minX - 0.035, T.maxX + 0.035].map((x) => (
          <mesh key={x} position={[x, boardMidY, zBoard + 0.02]} material={M.timber(2, 1, "bench")}>
            <boxGeometry args={[0.07, boardH + 0.14, 0.08]} />
          </mesh>
        ))}
        {/* Peg rows (instanced pegs) */}
        <Pegs width={width} cx={cx} z={zBoard + 0.045} y0={T.boardY + 0.1} y1={T.boardTop - 0.08} />
      </group>

      {/* Hanging tools */}
      <group position={[0, 0, zBoard + 0.09]}>
        <Tongs position={[-1.42, 2.08, 0]} rotation={[0, 0, 1.32]} scale={1.05} />
        <Poker position={[-1.06, 1.9, 0]} rotation={[0, 0, 1.47]} />
        <Paddle position={[-0.66, 2.1, 0]} rotation={[0, 0, 1.3]} scale={0.95} />
        <PuntyRod position={[-0.1, 2.02, 0]} rotation={[0, 0, 1.38]} length={1.18} />
        <Ladle position={[-1.48, 1.62, 0]} rotation={[0, 0, 1.1]} />
        <Jacks position={[-0.98, 1.62, 0]} rotation={[0, 0, 0.9]} scale={0.72} />
        <Shears position={[-0.42, 1.62, 0]} rotation={[0, 0, 1.25]} scale={0.82} />
        {/* Spare blowpipe resting on two hooks */}
        <mesh position={[cx, T.boardTop - 0.06, 0.02]} rotation={[0, 0, Math.PI / 2]} material={steel} castShadow>
          <cylinderGeometry args={[0.032, 0.032, width - 0.16, 14]} />
        </mesh>
        <mesh position={[T.minX + 0.22, T.boardTop - 0.06, 0.02]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
          <torusGeometry args={[0.05, 0.016, 8, 14]} />
        </mesh>
        <mesh position={[T.maxX - 0.22, T.boardTop - 0.06, 0.02]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
          <torusGeometry args={[0.05, 0.016, 8, 14]} />
        </mesh>
      </group>

      {/* Counter cabinet below */}
      <group {...handlers}>
        <mesh position={[cx, 0.5, -4.94]} material={wood} castShadow receiveShadow>
          <boxGeometry args={[width + 0.1, 1.0, 0.44]} />
        </mesh>
        <mesh position={[cx, 1.02, -4.93]} material={M.marver()} castShadow receiveShadow>
          <boxGeometry args={[width + 0.15, 0.05, 0.49]} />
        </mesh>
        {[0, 1].map((r) =>
          [0, 1].map((c) => (
            <group key={`${r}-${c}`}>
              <mesh position={[cx - 0.42 + c * 0.84, 0.78 - r * 0.36, -4.712]} material={M.timber(1, 1, "red")}>
                <boxGeometry args={[0.74, 0.28, 0.03]} />
              </mesh>
              <mesh position={[cx - 0.42 + c * 0.84, 0.78 - r * 0.36, -4.686]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
                <cylinderGeometry args={[0.022, 0.028, 0.035, 10]} />
              </mesh>
            </group>
          )),
        )}
        {/* Soot charm near counter */}
        <mesh position={[cx - 0.42, 0.95, -4.7]} material={M.darkIron()}>
          <boxGeometry args={[0.36, 0.02, 0.02]} />
        </mesh>
      </group>

      {/* Items on the counter */}
      <group position={[0, 1.045, -4.9]}>
        <GlassJar position={[-1.55, 0, 0.02]} color="#d9902f" />
        <GlassJar position={[-1.34, 0, -0.02]} color="#2f9d88" />
        <GlassJar position={[-1.13, 0, 0.03]} color="#3b62c4" />
        {/* Brass balance */}
        <group position={[-0.62, 0, 0]}>
          <mesh position={[0, 0.02, 0]} material={brass}>
            <cylinderGeometry args={[0.09, 0.11, 0.04, 16]} />
          </mesh>
          <mesh position={[0, 0.2, 0]} material={brass}>
            <cylinderGeometry args={[0.012, 0.016, 0.36, 8]} />
          </mesh>
          <mesh position={[0, 0.38, 0]} rotation={[0, 0, 0.08]} material={brass}>
            <boxGeometry args={[0.42, 0.018, 0.018]} />
          </mesh>
          {[-0.2, 0.2].map((x) => (
            <group key={x} position={[x, 0.24, 0]}>
              <mesh material={M.darkIron()}>
                <cylinderGeometry args={[0.055, 0.055, 0.012, 14]} />
              </mesh>
              <mesh position={[0, 0.07, 0]} material={M.darkIron()}>
                <cylinderGeometry args={[0.004, 0.004, 0.14, 5]} />
              </mesh>
            </group>
          ))}
        </group>
        {/* Ledger stack */}
        <mesh position={[0.05, 0.02, 0.02]} rotation={[0, 0.12, 0]} material={M.matte(0x5b3c2a, 0.85, 0.02)} castShadow>
          <boxGeometry args={[0.3, 0.035, 0.22]} />
        </mesh>
        <mesh position={[0.07, 0.052, 0.0]} rotation={[0, -0.1, 0]} material={M.matte(0x2f4638, 0.85, 0.02)}>
          <boxGeometry args={[0.28, 0.03, 0.2]} />
        </mesh>
        <mesh position={[0.06, 0.082, 0.01]} rotation={[0, 0.22, 0]} material={M.matte(0xcbb489, 0.9, 0.01)}>
          <boxGeometry args={[0.24, 0.026, 0.18]} />
        </mesh>
        {/* Tin mug */}
        <mesh position={[0.42, 0.06, 0.12]} material={M.matte(0x8d8a82, 0.5, 0.8)}>
          <cylinderGeometry args={[0.045, 0.042, 0.12, 14]} />
        </mesh>
      </group>
    </group>
  );
}

function Pegs({ width, cx, z, y0, y1 }: { width: number; cx: number; z: number; y0: number; y1: number }) {
  const mesh = useMemo(() => {
    const cols = 11;
    const rows = 6;
    const geo = new THREE.CylinderGeometry(0.011, 0.011, 0.035, 6);
    geo.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0x2c231b, roughness: 0.7, metalness: 0.3 });
    const inst = new THREE.InstancedMesh(geo, mat, cols * rows);
    const m = new THREE.Matrix4();
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = cx - width / 2 + 0.1 + (c * (width - 0.2)) / (cols - 1);
        const y = y0 + (r * (y1 - y0)) / (rows - 1);
        m.makeTranslation(x, y, z + 0.012);
        inst.setMatrixAt(i++, m);
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    return inst;
  }, [width, cx, z, y0, y1]);
  return <primitive object={mesh} />;
}
