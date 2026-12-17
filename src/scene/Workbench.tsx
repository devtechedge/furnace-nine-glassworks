import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createRng } from "../simulation/math";
import { M } from "../materials/materials";
import { getTextures } from "../materials/textures";
import { inspectHandlers } from "./interaction";
import { LAYOUT } from "./layout";
import { Jacks, Paddle, PuntyRod, Shears, Tongs, WoodBlock } from "./ToolModels";

/** Glass cullet bin: a crate of broken coloured glass chunks (instanced). */
function CulletBin({ position }: { position: [number, number, number] }) {
  const chunks = useMemo(() => {
    const rng = createRng(9001);
    const colors = ["#e8a340", "#3f7fc4", "#3fae96", "#d97a2c", "#67c7b0", "#e0b56a"];
    const geo = new THREE.IcosahedronGeometry(0.055, 0);
    const groups = colors.map((c) => {
      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(c),
        roughness: 0.12,
        metalness: 0,
        transparent: true,
        opacity: 0.86,
        clearcoat: 1,
        flatShading: true,
        emissive: new THREE.Color(c),
        emissiveIntensity: 0.1,
      });
      const inst = new THREE.InstancedMesh(geo, mat, 7);
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      for (let i = 0; i < 7; i++) {
        e.set(rng() * 3.1, rng() * 3.1, rng() * 3.1);
        q.setFromEuler(e);
        const s = 0.5 + rng() * 0.85;
        m.compose(
          new THREE.Vector3((rng() - 0.5) * 0.36, 0.22 + rng() * 0.1, (rng() - 0.5) * 0.3),
          q,
          new THREE.Vector3(s * 1.25, s * 0.55, s),
        );
        inst.setMatrixAt(i, m);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.frustumCulled = false;
      return inst;
    });
    return { geo, groups };
  }, []);
  useEffect(
    () => () => {
      chunks.geo.dispose();
      for (const g of chunks.groups) (g.material as THREE.Material).dispose();
    },
    [chunks],
  );
  const wood = M.timber(1, 1, "dark");
  return (
    <group position={position}>
      {/* Crate */}
      <mesh position={[0, 0.03, 0]} material={wood} receiveShadow>
        <boxGeometry args={[0.62, 0.06, 0.5]} />
      </mesh>
      <mesh position={[0, 0.22, 0.235]} material={wood} castShadow>
        <boxGeometry args={[0.62, 0.38, 0.035]} />
      </mesh>
      <mesh position={[0, 0.22, -0.235]} material={wood} castShadow>
        <boxGeometry args={[0.62, 0.38, 0.035]} />
      </mesh>
      <mesh position={[0.295, 0.22, 0]} material={wood} castShadow>
        <boxGeometry args={[0.035, 0.38, 0.5]} />
      </mesh>
      <mesh position={[-0.295, 0.22, 0]} material={wood} castShadow>
        <boxGeometry args={[0.035, 0.38, 0.5]} />
      </mesh>
      {chunks.groups.map((inst, i) => (
        <primitive key={i} object={inst} />
      ))}
    </group>
  );
}

/** Galvanised quench bucket with dark water. */
function QuenchBucket({ position }: { position: [number, number, number] }) {
  const steel = M.steel(2);
  return (
    <group position={position}>
      <mesh position={[0, 0.21, 0]} material={steel} castShadow receiveShadow>
        <cylinderGeometry args={[0.2, 0.165, 0.42, 20, 1, true]} />
      </mesh>
      <mesh position={[0, 0.02, 0]} material={steel}>
        <cylinderGeometry args={[0.165, 0.165, 0.04, 20]} />
      </mesh>
      <mesh position={[0, 0.42, 0]} rotation={[Math.PI / 2, 0, 0]} material={steel}>
        <torusGeometry args={[0.2, 0.014, 8, 22]} />
      </mesh>
      <mesh position={[0, 0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.188, 22]} />
        <meshPhysicalMaterial color="#16303f" roughness={0.06} metalness={0.25} clearcoat={1} />
      </mesh>
      <mesh position={[0, 0.46, 0]} rotation={[0, 0, 0.1]} material={steel}>
        <torusGeometry args={[0.202, 0.012, 6, 22, Math.PI]} />
      </mesh>
    </group>
  );
}

export function Workbench() {
  const B = LAYOUT.bench;
  const R = LAYOUT.rails;
  const MV = LAYOUT.marver;
  const TS = LAYOUT.toolStand;
  const benchHandlers = useMemo(() => inspectHandlers("blowpipe"), []);

  const timberTop = M.timber(4, 1, "bench");
  const timberDark = M.timber(2, 1, "dark");
  const railMat = M.rail();
  const iron = M.iron(2);
  const darkIron = M.darkIron();

  const railLen = R.maxX - R.minX;
  const railMidX = (R.maxX + R.minX) / 2;
  const bracketXs = [-1.55, -0.72, 0.12, 1.02, 1.92, 2.72];
  const legXs = [-1.6, 0.62, 2.76];

  return (
    <group>
      {/* ---------------- Bench ---------------- */}
      <mesh position={[0.575, 0.815, 1.0]} material={timberTop} castShadow receiveShadow>
        <boxGeometry args={[B.maxX - B.minX, 0.13, B.maxZ - B.minZ]} />
      </mesh>
      {/* Edge trim */}
      <mesh position={[0.575, 0.845, B.maxZ + 0.015]} material={timberDark} castShadow>
        <boxGeometry args={[B.maxX - B.minX + 0.06, 0.09, 0.05]} />
      </mesh>
      <mesh position={[0.575, 0.845, B.minZ - 0.015]} material={timberDark}>
        <boxGeometry args={[B.maxX - B.minX + 0.06, 0.09, 0.05]} />
      </mesh>
      {/* Aprons */}
      <mesh position={[0.575, 0.69, B.maxZ - 0.06]} material={timberDark} castShadow>
        <boxGeometry args={[B.maxX - B.minX - 0.12, 0.17, 0.055]} />
      </mesh>
      <mesh position={[0.575, 0.69, B.minZ + 0.06]} material={timberDark}>
        <boxGeometry args={[B.maxX - B.minX - 0.12, 0.17, 0.055]} />
      </mesh>
      {/* Legs */}
      {legXs.map((x) =>
        [B.minZ + 0.14, B.maxZ - 0.14].map((z) => (
          <group key={`${x}-${z}`}>
            <mesh position={[x, 0.375, z]} material={timberDark} castShadow receiveShadow>
              <boxGeometry args={[0.17, 0.75, 0.17]} />
            </mesh>
            <mesh position={[x, 0.72, z]} material={darkIron}>
              <boxGeometry args={[0.19, 0.035, 0.19]} />
            </mesh>
          </group>
        )),
      )}
      {/* Stretchers */}
      {[B.minZ + 0.14, B.maxZ - 0.14].map((z) => (
        <mesh key={z} position={[0.58, 0.26, z]} material={timberDark} castShadow>
          <boxGeometry args={[B.maxX - B.minX - 0.4, 0.085, 0.09]} />
        </mesh>
      ))}
      {legXs.map((x) => (
        <mesh key={x} position={[x, 0.26, 1.0]} material={timberDark}>
          <boxGeometry args={[0.09, 0.085, B.maxZ - B.minZ - 0.4]} />
        </mesh>
      ))}
      {/* Lower shelf */}
      <mesh position={[0.58, 0.33, 1.0]} material={timberDark} receiveShadow castShadow>
        <boxGeometry args={[B.maxX - B.minX - 0.5, 0.05, 1.0]} />
      </mesh>
      {/* Lower shelf contents */}
      <mesh position={[1.85, 0.475, 1.0]} material={M.matte(0x7a5a3a, 0.85, 0.02)} castShadow>
        <boxGeometry args={[0.56, 0.24, 0.42]} />
      </mesh>
      <mesh position={[1.85, 0.50, 1.212]} material={M.matte(0x5a3f28, 0.85, 0.02)}>
        <boxGeometry args={[0.5, 0.1, 0.012]} />
      </mesh>
      <mesh position={[0.35, 0.415, 1.0]} material={darkIron} castShadow>
        <boxGeometry args={[0.6, 0.14, 0.32]} />
      </mesh>
      <mesh position={[0.35, 0.5, 1.0]} material={M.brass()}>
        <boxGeometry args={[0.2, 0.03, 0.04]} />
      </mesh>
      <mesh position={[-1.0, 0.42, 1.02]} rotation={[Math.PI / 2, 0, 0]} material={M.matte(0x1c1a18, 0.9, 0.1)}>
        <torusGeometry args={[0.19, 0.06, 10, 20]} />
      </mesh>
      <mesh position={[-0.52, 0.39, 0.86]} rotation={[0, 0.4, Math.PI / 2]} material={M.matte(0x5f4630, 0.86, 0.02)} castShadow>
        <cylinderGeometry args={[0.06, 0.06, 0.72, 12]} />
      </mesh>

      {/* ---------------- Rails ---------------- */}
      <group {...benchHandlers}>
        {[R.zNear, R.zFar].map((z) => (
          <mesh key={z} position={[railMidX, R.y, z]} rotation={[0, 0, Math.PI / 2]} material={railMat} castShadow receiveShadow>
            <cylinderGeometry args={[R.radius, R.radius, railLen, 18]} />
          </mesh>
        ))}
        {[R.zNear, R.zFar].map((z) =>
          bracketXs.map((x) => (
            <mesh key={`${z}-${x}`} position={[x, 0.905, z]} material={iron} castShadow>
              <boxGeometry args={[0.085, 0.06, 0.135]} />
            </mesh>
          )),
        )}
        {/* Right-hand rail end stop */}
        <mesh position={[R.maxX + 0.03, 0.95, 1.0]} material={darkIron} castShadow>
          <boxGeometry args={[0.08, 0.16, 0.72]} />
        </mesh>
        {/* Rail trestle in front of the glory mouth */}
        {[R.zNear, R.zFar].map((z) => (
          <mesh key={`t-${z}`} position={[-1.5, 0.905, z]} material={iron}>
            <boxGeometry args={[0.085, 0.06, 0.135]} />
          </mesh>
        ))}
      </group>

      {/* ---------------- Marver ---------------- */}
      <group {...benchHandlers}>
        <mesh position={[(MV.minX + MV.maxX) / 2, MV.bottomY + 0.012, (MV.minZ + MV.maxZ) / 2]} material={darkIron} castShadow>
          <boxGeometry args={[MV.maxX - MV.minX + 0.07, 0.024, MV.maxZ - MV.minZ + 0.07]} />
        </mesh>
        <mesh position={[(MV.minX + MV.maxX) / 2, (MV.bottomY + MV.topY) / 2 + 0.01, (MV.minZ + MV.maxZ) / 2]} material={M.marver()} castShadow receiveShadow>
          <boxGeometry args={[MV.maxX - MV.minX, MV.topY - MV.bottomY - 0.02, MV.maxZ - MV.minZ]} />
        </mesh>
        {([
          [MV.minX + 0.07, MV.minZ + 0.07],
          [MV.minX + 0.07, MV.maxZ - 0.07],
          [MV.maxX - 0.07, MV.minZ + 0.07],
          [MV.maxX - 0.07, MV.maxZ - 0.07],
        ] as Array<[number, number]>).map(([x, z], i) => (
          <mesh key={i} position={[x, MV.topY + 0.012, z]} material={M.brass()}>
            <cylinderGeometry args={[0.022, 0.022, 0.022, 8]} />
          </mesh>
        ))}
      </group>

      {/* ---------------- Tool stand beside the bench ---------------- */}
      <group {...benchHandlers}>
        {[-1, 1].map((sx) =>
          [-1, 1].map((sz) => (
            <mesh key={`${sx}-${sz}`} position={[TS.x + sx * (TS.width / 2 - 0.04), 0.5, TS.z + sz * (TS.depth / 2 - 0.04)]} material={darkIron} castShadow>
              <boxGeometry args={[0.035, 1.0, 0.035]} />
            </mesh>
          )),
        )}
        <mesh position={[TS.x, TS.topY - 0.025, TS.z]} material={M.marver()} castShadow receiveShadow>
          <boxGeometry args={[TS.width, 0.045, TS.depth]} />
        </mesh>
        <mesh position={[TS.x, TS.topY - 0.07, TS.z]} material={darkIron}>
          <boxGeometry args={[TS.width + 0.04, 0.04, TS.depth + 0.04]} />
        </mesh>
        <mesh position={[TS.x, 0.42, TS.z]} material={timberDark} castShadow>
          <boxGeometry args={[TS.width - 0.06, 0.035, TS.depth - 0.06]} />
        </mesh>
        <mesh position={[TS.x + TS.width / 2 + 0.03, 0.95, TS.z + 0.1]} material={iron}>
          <boxGeometry args={[0.035, 0.035, 0.34]} />
        </mesh>
        {/* Tools laid out on the tray */}
        <WoodBlock position={[TS.x - 0.16, TS.topY + 0.002, TS.z - 0.1]} rotation={[0, 0.5, 0]} scale={0.82} />
        <Jacks position={[TS.x + 0.12, TS.topY + 0.028, TS.z - 0.12]} rotation={[0, -0.55, 0]} scale={0.72} />
        <Shears position={[TS.x + 0.05, TS.topY + 0.02, TS.z + 0.13]} rotation={[0, 2.5, 0]} scale={0.72} />
        <Paddle position={[TS.x - 0.14, TS.topY + 0.022, TS.z + 0.16]} rotation={[0, -0.35, 0]} scale={0.62} />
        <Tongs position={[TS.x - 0.02, 0.458, TS.z]} rotation={[0, 0.35, 0]} scale={0.95} />
        <PuntyRod position={[TS.x + 0.46, 0.58, TS.z - 0.2]} rotation={[0.22, 0.25, 1.18]} />
      </group>

      {/* ---------------- Floor clutter near the bench ---------------- */}
      <QuenchBucket position={[4.0, 0, 1.55]} />
      <CulletBin position={[2.5, 0, 2.35]} />

      {/* Gloves resting on the bench end */}
      <group position={[2.48, 0.9, 1.36]} rotation={[0, 0.4, 0]}>
        <mesh material={M.matte(0x8a5a34, 0.92, 0)} castShadow>
          <boxGeometry args={[0.2, 0.045, 0.11]} />
        </mesh>
        <mesh position={[0.05, 0.002, 0.13]} rotation={[0, 0.25, 0]} material={M.matte(0x8a5a34, 0.92, 0)} castShadow>
          <boxGeometry args={[0.2, 0.045, 0.11]} />
        </mesh>
      </group>
      {/* Small frit tray */}
      <mesh position={[2.15, 0.895, 1.3]} material={M.matte(0x2a2521, 0.7, 0.3)}>
        <boxGeometry args={[0.26, 0.03, 0.2]} />
      </mesh>
      <mesh position={[2.15, 0.915, 1.3]} material={M.matte(0xd9902f, 0.6, 0.1)}>
        <boxGeometry args={[0.2, 0.012, 0.14]} />
      </mesh>
      {/* Soot decal on bench front edge */}
      <mesh position={[-0.8, 0.8, 1.706]}>
        <planeGeometry args={[1.2, 0.22]} />
        <meshBasicMaterial map={getTextures().soot} transparent opacity={0.5} depthWrite={false} color="#050403" />
      </mesh>
    </group>
  );
}
