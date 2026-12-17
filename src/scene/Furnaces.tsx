import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { buildArchRing, buildArchedSlab } from "../geometry/arch";
import { Embers, Flame, FlickerPointLight, GlowCard, Smoke } from "../effects/Fire";
import { fxState } from "../effects/fxState";
import { M } from "../materials/materials";
import { getTextures, labelTexture } from "../materials/textures";
import { createRng } from "../simulation/math";
import { ArchBricks } from "./ArchBricks";
import { inspectHandlers } from "./interaction";
import { LAYOUT } from "./layout";

/** Shared emissive firebrick material for hot furnace linings. */
function useHotBrickMaterial(baseIntensity: number) {
  const mat = useMemo(() => {
    const tex = getTextures();
    const map = tex.brick.clone();
    map.repeat.set(0.9, 0.9);
    map.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map,
      color: new THREE.Color("#5c2a16"),
      roughness: 0.94,
      metalness: 0.02,
      emissive: new THREE.Color("#ff5e18"),
      emissiveIntensity: baseIntensity,
    });
  }, [baseIntensity]);
  useEffect(() => () => mat.dispose(), [mat]);
  return mat;
}

function usePulseEmissive(mat: THREE.MeshStandardMaterial, base: number, seed: number) {
  useFrame(() => {
    const t = fxState.time;
    const f = 0.82 + 0.12 * Math.sin(t * 7.1 + seed) + 0.06 * Math.sin(t * 17.3 + seed * 2.1);
    mat.emissiveIntensity = base * f * (0.35 + 0.65 * fxState.motion);
  });
}

// ---------------------------------------------------------------------------
// Melting furnace: tall brick cavern at the left rear with a big arched mouth.
// ---------------------------------------------------------------------------

export function MeltingFurnace() {
  const F = LAYOUT.furnace;
  const handlers = useMemo(() => inspectHandlers("furnace"), []);

  const frontSlab = useMemo(
    () =>
      buildArchedSlab({
        face: "px",
        xMin: F.minX,
        xMax: F.maxX,
        zMin: F.minZ,
        zMax: F.maxZ,
        height: F.height,
        thickness: 0.34,
        hole: {
          cxWorld: F.mouthZ,
          halfWidth: F.mouthHalfW,
          bottom: F.mouthBottom,
          spring: F.mouthSpring,
          top: F.mouthTop,
        },
      }),
    [F],
  );
  const rimGeo = useMemo(
    () =>
      buildArchRing({
        face: "px",
        at: F.maxX - 0.045,
        cxWorld: F.mouthZ,
        halfWidth: F.mouthHalfW,
        bottom: F.mouthBottom,
        spring: F.mouthSpring,
        top: F.mouthTop,
        band: 0.1,
        depth: 0.085,
      }),
    [F],
  );
  useEffect(
    () => () => {
      frontSlab.dispose();
      rimGeo.dispose();
    },
    [frontSlab, rimGeo],
  );

  const hotRim = useHotBrickMaterial(1.9);
  usePulseEmissive(hotRim, 1.9, 1.3);

  const brick = M.brick(0.95, 0.95, "warm");
  const brickDark = M.brick(0.95, 0.95, "sooty");
  const brickRoof = M.brick(0.95, 0.95, "dark");
  const iron = M.darkIron();

  const plaque = useMemo(() => labelTexture(["FURNACE N\u00B0 9", "MELTING  \u00B7  CONTINUOUS"], { width: 640, height: 160 }), []);
  const soot = getTextures().soot;
  const sootMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: soot,
        color: new THREE.Color("#050403"),
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    [soot],
  );
  useEffect(() => () => sootMat.dispose(), [sootMat]);

  // Coals: pooled instanced glow pieces on the fire bed.
  const coals = useMemo(() => {
    const rng = createRng(4411);
    const count = 30;
    const geo = new THREE.IcosahedronGeometry(0.072, 0);
    const mat = new THREE.MeshBasicMaterial({ toneMapped: false });
    mat.color.setRGB(2.9, 1.05, 0.24);
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const p = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      p.set(-6.35 + rng() * 1.25, F.floorY + 0.04 + rng() * 0.07, 0.45 + rng() * 1.1);
      e.set(rng() * 3.1, rng() * 3.1, rng() * 3.1);
      q.setFromEuler(e);
      const sc = 0.65 + rng() * 0.95;
      s.set(sc, sc * (0.6 + rng() * 0.5), sc);
      m.compose(p, q, s);
      inst.setMatrixAt(i, m);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    return inst;
  }, [F.floorY]);
  useEffect(
    () => () => {
      coals.geometry.dispose();
      (coals.material as THREE.Material).dispose();
    },
    [coals],
  );

  const logs = useMemo(() => {
    const rng = createRng(77);
    return Array.from({ length: 6 }, () => ({
      pos: [-6.25 + rng() * 1.05, F.floorY + 0.1 + rng() * 0.05, 0.55 + rng() * 0.9] as [number, number, number],
      rot: [0, rng() * Math.PI, (rng() - 0.5) * 0.5] as [number, number, number],
      size: [0.75 + rng() * 0.45, 0.07 + rng() * 0.04, 0.09 + rng() * 0.04] as [number, number, number],
    }));
  }, [F.floorY]);

  const fx = F.floorY;
  const bodyZ = (F.minZ + F.maxZ) / 2;

  return (
    <group>
      {/* Shell */}
      <group {...handlers}>
        <mesh geometry={frontSlab} material={brick} castShadow receiveShadow />
        {/* Back wall */}
        <mesh position={[F.minX + 0.17, F.height / 2, bodyZ]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[0.34, F.height, F.maxZ - F.minZ]} />
        </mesh>
        {/* Side walls */}
        <mesh position={[-5.225, F.height / 2, F.minZ + 0.17]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[3.42, F.height, 0.34]} />
        </mesh>
        <mesh position={[-5.225, F.height / 2, F.maxZ - 0.17]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[3.42, F.height, 0.34]} />
        </mesh>
        {/* Roof */}
        <mesh position={[-5.225, 3.575, bodyZ]} material={brickRoof} castShadow receiveShadow>
          <boxGeometry args={[3.75, 0.35, F.maxZ - F.minZ + 0.04]} />
        </mesh>
        {/* Hearth inside the cavern */}
        <mesh position={[-5.155, 0.84, 0.4]} material={M.matte(0x2b211b, 0.95)} receiveShadow>
          <boxGeometry args={[2.93, 0.08, 4.2]} />
        </mesh>
      </group>

      {/* Hot firebrick lip and arch surround */}
      <mesh geometry={rimGeo} material={hotRim} />
      <ArchBricks
        face="px"
        at={F.maxX - 0.03}
        cxWorld={F.mouthZ}
        halfWidth={F.mouthHalfW}
        bottom={F.mouthBottom}
        spring={F.mouthSpring}
        top={F.mouthTop}
        archCount={13}
        jambBottom={0.04}
        material={brickDark}
        seed={3}
      />
      {/* Soot stain above the arch */}
      <mesh position={[F.maxX + 0.012, 2.86, F.mouthZ]} rotation={[0, Math.PI / 2, 0]} material={sootMat}>
        <planeGeometry args={[2.5, 1.55]} />
      </mesh>
      {/* Brass plaque */}
      <mesh position={[F.maxX + 0.02, 3.1, 2.18]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.78, 0.2]} />
        <meshStandardMaterial map={plaque} roughness={0.45} metalness={0.55} />
      </mesh>
      {/* Iron tie bands across the shell */}
      {[1.15, 2.35].map((y) => (
        <mesh key={y} position={[-5.2, y, bodyZ]} material={iron}>
          <boxGeometry args={[3.78, 0.07, 4.94]} />
        </mesh>
      ))}
      <mesh position={[-5.225, 3.76, bodyZ]} material={iron}>
        <boxGeometry args={[3.8, 0.06, 4.96]} />
      </mesh>

      {/* Fire bed: logs, coals, glow cards and flames */}
      {logs.map((log, i) => (
        <mesh key={i} position={log.pos} rotation={log.rot} material={M.soot()} castShadow>
          <boxGeometry args={log.size} />
        </mesh>
      ))}
      <primitive object={coals} />
      <GlowCard position={[-5.1, 1.25, F.mouthZ]} rotation={[0, Math.PI / 2, 0]} size={[2.7, 1.9]} color="#ff7f26" opacity={0.42} />
      <GlowCard position={[-3.1, 1.35, F.mouthZ]} rotation={[0, Math.PI / 2, 0]} size={[3.0, 2.5]} color="#ff8128" opacity={0.26} />
      <Flame position={[-5.55, fx + 0.82, 0.92]} rotation={[0, Math.PI / 2, 0]} size={[1.5, 1.72]} seed={1.4} intensity={2.6} />
      <Flame position={[-5.2, fx + 0.66, 1.16]} rotation={[0, Math.PI / 2, 0]} size={[1.05, 1.36]} seed={2.9} intensity={2.3} />
      <Flame position={[-4.86, fx + 0.58, 0.82]} rotation={[0, Math.PI / 2, 0]} size={[0.92, 1.22]} seed={4.3} intensity={2.0} />
      <Flame position={[-4.42, fx + 0.46, 1.05]} rotation={[0, Math.PI / 2, 0]} size={[0.88, 1.05]} seed={5.8} intensity={1.8} speed={1.15} />
      <Embers origin={[-3.42, 1.3, 1.0]} spread={[0.1, 0.34, 0.42]} drift={[0.72, 0.8, 0.05]} count={44} size={0.062} seed={5} />
      <Embers origin={[-5.2, 1.5, 1.0]} spread={[0.6, 0.3, 0.5]} drift={[0.45, 0.95, 0.05]} count={26} size={0.075} seed={11} />
      <FlickerPointLight position={[-4.45, 1.7, 1.0]} color="#ff7a26" intensity={78} distance={17} seed={2.1} depth={0.2} />

      {/* Chimney stack through the roof */}
      <mesh position={[-5.35, 4.48, -0.25]} material={brickDark} castShadow>
        <boxGeometry args={[0.74, 1.5, 0.74]} />
      </mesh>
      <mesh position={[-5.35, 4.12, -0.25]} material={iron}>
        <boxGeometry args={[0.82, 0.06, 0.82]} />
      </mesh>
      <mesh position={[-5.35, 4.82, -0.25]} material={iron}>
        <boxGeometry args={[0.82, 0.06, 0.82]} />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Glory hole: low reheating vault between the melting furnace and the bench.
// ---------------------------------------------------------------------------

export function GloryHole() {
  const G = LAYOUT.glory;
  const handlers = useMemo(() => inspectHandlers("gloryhole"), []);

  const frontSlab = useMemo(
    () =>
      buildArchedSlab({
        face: "px",
        xMin: G.minX,
        xMax: G.maxX,
        zMin: G.minZ,
        zMax: G.maxZ,
        height: G.height,
        thickness: 0.34,
        hole: {
          cxWorld: G.mouthZ,
          halfWidth: G.mouthHalfW,
          bottom: G.mouthBottom,
          spring: G.mouthSpring,
          top: G.mouthTop,
        },
      }),
    [G],
  );
  const rimGeo = useMemo(
    () =>
      buildArchRing({
        face: "px",
        at: G.maxX - 0.045,
        cxWorld: G.mouthZ,
        halfWidth: G.mouthHalfW,
        bottom: G.mouthBottom,
        spring: G.mouthSpring,
        top: G.mouthTop,
        band: 0.08,
        depth: 0.08,
      }),
    [G],
  );
  useEffect(
    () => () => {
      frontSlab.dispose();
      rimGeo.dispose();
    },
    [frontSlab, rimGeo],
  );

  const hotRim = useHotBrickMaterial(1.75);
  usePulseEmissive(hotRim, 1.75, 4.2);
  const hotInner = useHotBrickMaterial(0.55);
  usePulseEmissive(hotInner, 0.55, 6.4);

  const brick = M.brick(0.95, 0.95, "warm");
  const brickDark = M.brick(0.95, 0.95, "sooty");
  const iron = M.darkIron();
  const sootMat = useMemo(() => {
    const tex = getTextures();
    return new THREE.MeshBasicMaterial({ map: tex.soot, color: "#050403", transparent: true, opacity: 0.85, depthWrite: false });
  }, []);
  useEffect(() => () => sootMat.dispose(), [sootMat]);

  const tunnelMidX = (G.minX + (G.maxX - 0.34)) / 2;
  const tunnelLen = G.maxX - 0.34 - G.minX;
  const width = G.maxZ - G.minZ;
  const zMid = (G.minZ + G.maxZ) / 2;
  const sideT = 0.2;

  return (
    <group>
      <group {...handlers}>
        <mesh geometry={frontSlab} material={brick} castShadow receiveShadow />
        {/* Outer side walls and ceiling of the vault behind the front slab */}
        <mesh position={[tunnelMidX, G.height / 2, G.minZ + sideT / 2]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[tunnelLen, G.height, sideT]} />
        </mesh>
        <mesh position={[tunnelMidX, G.height / 2, G.maxZ - sideT / 2]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[tunnelLen, G.height, sideT]} />
        </mesh>
        <mesh position={[tunnelMidX, G.tunnelInnerH + 0.06, zMid]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[tunnelLen, 0.12, width]} />
        </mesh>
        {/* Tunnel hearth */}
        <mesh position={[tunnelMidX, 0.84, G.mouthZ]} material={M.matte(0x2a211c, 0.95)} receiveShadow>
          <boxGeometry args={[tunnelLen, 0.08, G.tunnelMaxZ - G.tunnelMinZ]} />
        </mesh>
      </group>

      {/* Hot tunnel linings and mouth lip */}
      <mesh position={[tunnelMidX, 1.41, G.tunnelMinZ + 0.012]} material={hotInner}>
        <boxGeometry args={[tunnelLen, 1.02, 0.024]} />
      </mesh>
      <mesh position={[tunnelMidX, 1.41, G.tunnelMaxZ - 0.012]} material={hotInner}>
        <boxGeometry args={[tunnelLen, 1.02, 0.024]} />
      </mesh>
      <mesh position={[tunnelMidX, G.tunnelInnerH - 0.012, G.mouthZ]} material={hotInner}>
        <boxGeometry args={[tunnelLen, 0.024, G.tunnelMaxZ - G.tunnelMinZ]} />
      </mesh>
      <mesh geometry={rimGeo} material={hotRim} />
      <ArchBricks
        face="px"
        at={G.maxX - 0.03}
        cxWorld={G.mouthZ}
        halfWidth={G.mouthHalfW}
        bottom={G.mouthBottom}
        spring={G.mouthSpring}
        top={G.mouthTop}
        archCount={7}
        jambBottom={0.12}
        material={brickDark}
        seed={9}
      />
      {/* Soot stain above the mouth */}
      <mesh position={[G.maxX + 0.012, 1.95, G.mouthZ]} rotation={[0, Math.PI / 2, 0]} material={sootMat}>
        <planeGeometry args={[0.95, 0.5]} />
      </mesh>

      {/* Iron straps wrapping the low block (outside the tunnel only) */}
      {[-2.72, -2.22].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <mesh position={[0, G.height / 2, G.maxZ + 0.012]} material={iron}>
            <boxGeometry args={[0.07, G.height + 0.02, 0.026]} />
          </mesh>
          <mesh position={[0, G.height + 0.012, zMid]} material={iron}>
            <boxGeometry args={[0.07, 0.026, width + 0.05]} />
          </mesh>
          <mesh position={[0, G.height / 2, G.minZ - 0.012]} material={iron}>
            <boxGeometry args={[0.07, G.height + 0.02, 0.026]} />
          </mesh>
        </group>
      ))}

      {/* Glow and flame inside the vault */}
      <GlowCard position={[-2.42, 1.36, 1.0]} rotation={[0, Math.PI / 2, 0]} size={[1.05, 1.25]} color="#ff8630" opacity={0.3} />
      <Flame position={[-3.05, 0.92 + 0.36, 0.76]} rotation={[0, Math.PI / 2, 0]} size={[0.44, 0.72]} seed={7.1} intensity={1.75} />
      <Flame position={[-2.62, 0.92 + 0.29, 1.25]} rotation={[0, Math.PI / 2, 0]} size={[0.38, 0.58]} seed={8.6} intensity={1.55} speed={1.2} />
      <Embers origin={[-1.92, 1.42, 1.0]} spread={[0.08, 0.26, 0.26]} drift={[0.5, 0.72, 0.04]} count={24} size={0.05} seed={23} />
      <FlickerPointLight position={[-2.15, 1.48, 1.0]} color="#ff8c3a" intensity={22} distance={7.5} seed={5.3} depth={0.24} />

      {/* Exhaust hood and flue rising from the vault roof */}
      <mesh position={[-2.6, G.height + 0.42, zMid]} material={iron} castShadow>
        <cylinderGeometry args={[0.26, 0.78, 0.84, 4, 1, false]} />
      </mesh>
      <mesh position={[-2.6, G.height + 0.42, zMid]} rotation={[0, Math.PI / 4, 0]} material={iron}>
        <boxGeometry args={[0.05, 0.86, 1.12]} />
      </mesh>
      <mesh position={[-2.6, 3.34, zMid]} material={iron} castShadow>
        <cylinderGeometry args={[0.25, 0.25, 1.75, 14]} />
      </mesh>
      <mesh position={[-2.6, 2.92, zMid]} material={M.brass()}>
        <cylinderGeometry args={[0.28, 0.28, 0.08, 14]} />
      </mesh>
      <mesh position={[-2.6, 3.72, zMid]} material={iron}>
        <cylinderGeometry args={[0.3, 0.3, 0.07, 14]} />
      </mesh>
      <Smoke origin={[-2.6, 3.78, zMid]} count={5} spread={0.1} rise={0.5} opacity={0.1} scale={0.6} seed={14} />
    </group>
  );
}

/** Simple rotating furnace damper handle for subtle motion near the fire. */
export function DamperWheel({ position }: { position: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(() => {
    if (ref.current) ref.current.rotation.x = Math.sin(fxState.time * 0.4) * 0.25;
  });
  return (
    <group ref={ref} position={position}>
      <mesh material={M.iron()}>
        <torusGeometry args={[0.11, 0.014, 8, 20]} />
      </mesh>
      <mesh material={M.iron()}>
        <boxGeometry args={[0.2, 0.014, 0.02]} />
      </mesh>
      <mesh material={M.brass()} position={[0, 0, 0.03]}>
        <cylinderGeometry args={[0.022, 0.022, 0.05, 10]} />
      </mesh>
    </group>
  );
}
