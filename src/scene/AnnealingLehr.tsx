import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { buildArchDoor, buildArchRing, buildArchedSlab } from "../geometry/arch";
import { fxState, sceneState } from "../effects/fxState";
import { M } from "../materials/materials";
import { getTextures, labelTexture } from "../materials/textures";
import { clamp01, lerp } from "../simulation/math";
import { engine } from "../state/store";
import { inspectHandlers } from "./interaction";
import { LAYOUT } from "./layout";

/**
 * Annealing lehr: a long brick kiln with an arched front door that slides up
 * during transfer and stays open while the vessel soaks and cools inside.
 */
export function AnnealingLehr() {
  const L = LAYOUT.lehr;
  const handlers = useMemo(() => inspectHandlers("lehr"), []);
  const doorRef = useRef<THREE.Group>(null);
  const needleRef = useRef<THREE.Mesh>(null);
  const innerLightRef = useRef<THREE.PointLight>(null);

  const frontSlab = useMemo(
    () =>
      buildArchedSlab({
        face: "pz",
        xMin: L.minX,
        xMax: L.maxX,
        zMin: L.minZ,
        zMax: L.maxZ,
        height: L.height,
        thickness: 0.32,
        hole: {
          cxWorld: L.doorX,
          halfWidth: L.doorHalfW,
          bottom: L.doorBottom,
          spring: L.doorSpring,
          top: L.doorTop,
        },
      }),
    [L],
  );
  const doorGeo = useMemo(() => buildArchDoor(1.36, 1.02, 0.08), []);
  const rimGeo = useMemo(
    () =>
      buildArchRing({
        face: "pz",
        at: L.maxZ + 0.005,
        cxWorld: L.doorX,
        halfWidth: L.doorHalfW,
        bottom: L.doorBottom,
        spring: L.doorSpring,
        top: L.doorTop,
        band: 0.095,
        depth: 0.06,
      }),
    [L],
  );
  useEffect(
    () => () => {
      frontSlab.dispose();
      doorGeo.dispose();
      rimGeo.dispose();
    },
    [frontSlab, doorGeo, rimGeo],
  );

  const plaque = useMemo(
    () => labelTexture(["ANNEALING LEHR", "SLOW COOL  ·  30 MIN CYCLE"], { width: 640, height: 150 }),
    [],
  );
  const dial = useMemo(
    () =>
      labelTexture(["TEMP °C", "0      300      600"], {
        width: 256,
        height: 128,
        bg: "#efe4c8",
        fg: "#241b14",
        accent: "#7a5a30",
      }),
    [],
  );

  const innerGlow = useMemo(() => {
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#3b1c0e"),
      roughness: 0.92,
      metalness: 0.02,
      emissive: new THREE.Color("#ff6a22"),
      emissiveIntensity: 0.55,
    });
    return mat;
  }, []);
  useEffect(() => () => innerGlow.dispose(), [innerGlow]);

  const brick = M.brick(1.6, 1.2, "warm");
  const brickDark = M.brick(1.6, 1.2, "sooty");
  const iron = M.iron(2);
  const dark = M.darkIron();
  const brass = M.brass();
  const innerDark = M.brick(1.2, 0.8, "dark");

  // The gallery camera looks across the lehr roof, so the roof gets its own
  // top cap with brickwork scaled to the slab instead of a stretched box UV.
  const roofCap = useMemo(() => {
    const tex = getTextures();
    const L2 = LAYOUT.lehr;
    const rx = (L2.maxX - L2.minX) / 0.62;
    const rz = (L2.maxZ - L2.minZ) / 0.62;
    const map = tex.brick.clone();
    map.repeat.set(rx, rz);
    map.needsUpdate = true;
    const rough = tex.brickRough.clone();
    rough.repeat.set(rx, rz);
    rough.needsUpdate = true;
    const mat = new THREE.MeshStandardMaterial({
      map,
      roughnessMap: rough,
      bumpMap: map,
      bumpScale: 1.1,
      roughness: 0.96,
      metalness: 0.02,
      color: new THREE.Color(0x6f6057),
    });
    return { mat, rx, rz };
  }, []);
  useEffect(
    () => () => {
      roofCap.mat.map?.dispose();
      roofCap.mat.roughnessMap?.dispose();
      roofCap.mat.dispose();
    },
    [roofCap],
  );

  // Geometry of the hollow shell behind the front slab.
  const backFaceZ = L.minZ + 0.52; // interior cavity back wall (front face)
  const shellZ0 = L.minZ;
  const shellZ1 = L.maxZ - 0.32;
  const shellDepth = shellZ1 - shellZ0;
  const shellMidZ = (shellZ0 + shellZ1) / 2;
  const shellMidX = (L.minX + L.maxX) / 2;
  const shellW = L.maxX - L.minX;
  const cavityMinX = L.doorX - L.doorHalfW - 0.16;
  const cavityMaxX = L.doorX + L.doorHalfW + 0.16;
  const cavityTop = L.doorTop + 0.05;

  useFrame(() => {
    const dt = fxState.dt;
    const t = sceneState.lehrDoor;
    const door = doorRef.current;
    if (door) door.position.y = 0.935 + t * 1.06;
    const needle = needleRef.current;
    if (needle) {
      const p = engine.phase === "annealing" ? engine.annealProgress : engine.phase === "finished" ? 1 : 0;
      needle.rotation.z = lerp(-2.3, 2.3, p);
    }
    // Interior glow: hot during anneal, embers once finished.
    const annealing = engine.phase === "annealing";
    const glowColor = new THREE.Color().setRGB(1, 0.42, 0.14);
    const targetGlow = annealing ? 0.9 + 2.2 * (1 - engine.annealProgress * 0.5) : engine.phase === "finished" ? 0.42 : 0.55;
    innerGlow.emissiveIntensity += (targetGlow - innerGlow.emissiveIntensity) * Math.min(1, dt * 3 + 0.02);
    if (innerLightRef.current) {
      const flicker = 0.9 + 0.1 * Math.sin(fxState.time * 6.3) + 0.05 * Math.sin(fxState.time * 15.1);
      const target = annealing ? (16 + 26 * (1 - clamp01(engine.annealProgress))) * flicker : 5 * flicker;
      innerLightRef.current.intensity += (target - innerLightRef.current.intensity) * Math.min(1, dt * 4 + 0.02);
      innerLightRef.current.color.copy(glowColor);
    }
  });

  return (
    <group>
      {/* ---------------- Outer shell ---------------- */}
      <group {...handlers}>
        <mesh geometry={frontSlab} material={brick} castShadow receiveShadow />
        {/* Side walls (left and right of the cavity, full height) */}
        <mesh position={[L.minX + 0.14, L.height / 2, shellMidZ]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[0.28, L.height, shellDepth]} />
        </mesh>
        <mesh position={[L.maxX - 0.14, L.height / 2, shellMidZ]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[0.28, L.height, shellDepth]} />
        </mesh>
        {/* Back wall */}
        <mesh position={[shellMidX, L.height / 2, shellZ0 + 0.14]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[shellW - 0.56, L.height, 0.28]} />
        </mesh>
        {/* Roof slab */}
        <mesh position={[shellMidX, L.height - 0.16, shellMidZ - 0.16]} material={brickDark} castShadow receiveShadow>
          <boxGeometry args={[shellW + 0.02, 0.34, shellDepth - 0.32]} />
        </mesh>
        {/* Properly scaled brickwork cap across the whole roof */}
        <mesh position={[shellMidX, L.height + 0.012, (L.minZ + L.maxZ) / 2]} material={roofCap.mat} receiveShadow>
          <boxGeometry args={[L.maxX - L.minX + 0.04, 0.024, L.maxZ - L.minZ + 0.02]} />
        </mesh>
        {/* Lower body blocks beside/under the cavity: left, right, sill */}
        <mesh position={[(L.minX + cavityMinX) / 2, L.height / 2, shellMidZ]} material={brickDark} receiveShadow>
          <boxGeometry args={[cavityMinX - L.minX, L.height, shellDepth]} />
        </mesh>
        <mesh position={[(L.maxX + cavityMaxX) / 2, L.height / 2, shellMidZ]} material={brickDark} receiveShadow>
          <boxGeometry args={[L.maxX - cavityMaxX, L.height, shellDepth]} />
        </mesh>
        <mesh position={[L.doorX, L.doorBottom / 2, shellMidZ]} material={brickDark} receiveShadow>
          <boxGeometry args={[cavityMaxX - cavityMinX, L.doorBottom, shellDepth]} />
        </mesh>
        {/* Header above the cavity */}
        <mesh position={[L.doorX, (cavityTop + L.height) / 2, shellMidZ]} material={brickDark} receiveShadow>
          <boxGeometry args={[cavityMaxX - cavityMinX, L.height - cavityTop, shellDepth]} />
        </mesh>
        {/* Interior cavity walls: back, left, right, ceiling, bed */}
        <mesh position={[L.doorX, L.doorBottom + 0.58, backFaceZ]} material={innerGlow} receiveShadow>
          <boxGeometry args={[cavityMaxX - cavityMinX, 1.18, 0.05]} />
        </mesh>
        <mesh position={[cavityMinX + 0.03, L.doorBottom + 0.58, (backFaceZ + shellZ1) / 2]} material={innerGlow} receiveShadow>
          <boxGeometry args={[0.05, 1.18, shellZ1 - backFaceZ]} />
        </mesh>
        <mesh position={[cavityMaxX - 0.03, L.doorBottom + 0.58, (backFaceZ + shellZ1) / 2]} material={innerGlow} receiveShadow>
          <boxGeometry args={[0.05, 1.18, shellZ1 - backFaceZ]} />
        </mesh>
        <mesh position={[L.doorX, cavityTop - 0.03, (backFaceZ + shellZ1) / 2]} material={innerGlow}>
          <boxGeometry args={[cavityMaxX - cavityMinX, 0.05, shellZ1 - backFaceZ]} />
        </mesh>
        <mesh position={[L.doorX, L.doorBottom - 0.04, (backFaceZ + shellZ1) / 2]} material={innerDark} receiveShadow>
          <boxGeometry args={[cavityMaxX - cavityMinX, 0.08, shellZ1 - backFaceZ]} />
        </mesh>
        {/* Steel setter tray the vessel rests on */}
        <mesh position={[L.bay.x, L.bedY - 0.012, (backFaceZ + L.bay.z + 0.42) / 2]} material={M.steel(2)} receiveShadow>
          <boxGeometry args={[1.0, 0.024, 1.15]} />
        </mesh>
        {[L.bay.z - 0.22, L.bay.z + 0.22].map((z) => (
          <mesh key={z} position={[L.bay.x, L.bedY - 0.05, z]} material={dark}>
            <boxGeometry args={[1.04, 0.05, 0.04]} />
          </mesh>
        ))}
        {/* Heating elements: glowing coils along both interior walls */}
        {[cavityMinX + 0.075, cavityMaxX - 0.075].map((x) => (
          <mesh key={x} position={[x, L.doorBottom + 0.5, (backFaceZ + shellZ1) / 2]} rotation={[Math.PI / 2, 0, 0]} material={innerGlow}>
            <cylinderGeometry args={[0.022, 0.022, 0.82, 8]} />
          </mesh>
        ))}
      </group>

      {/* Rim and lintel */}
      <mesh geometry={rimGeo} material={brick} />
      <ArchBrickLintel />

      {/* Sliding door leaf */}
      <group ref={doorRef} position={[L.doorX, 0.935, L.maxZ + 0.05]}>
        <mesh geometry={doorGeo} material={M.brick(1.2, 0.8, "dark")} castShadow />
        {/* Iron straps and handle on the door */}
        {[-0.32, 0.32].map((x) => (
          <mesh key={x} position={[x, 0.5, 0.055]} material={iron}>
            <boxGeometry args={[0.06, 0.98, 0.025]} />
          </mesh>
        ))}
        <mesh position={[0, 0.86, 0.055]} material={iron}>
          <boxGeometry args={[1.1, 0.06, 0.025]} />
        </mesh>
        <mesh position={[0, 0.16, 0.075]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
          <cylinderGeometry args={[0.03, 0.03, 0.22, 12]} />
        </mesh>
        {[-0.13, 0.13].map((x) => (
          <mesh key={x} position={[x, 0.16, 0.055]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
            <cylinderGeometry args={[0.022, 0.022, 0.06, 10]} />
          </mesh>
        ))}
      </group>

      {/* Door guide rails rising above the opening */}
      {[-0.76, 0.76].map((dx) => (
        <mesh key={dx} position={[L.doorX + dx, 1.72, L.maxZ + 0.075]} material={iron}>
          <boxGeometry args={[0.07, 1.62, 0.05]} />
        </mesh>
      ))}
      <mesh position={[L.doorX, 2.5, L.maxZ + 0.075]} material={iron}>
        <boxGeometry args={[1.62, 0.09, 0.07]} />
      </mesh>

      {/* Iron banding around the shell */}
      {[L.doorX - 1.0, L.doorX + 1.62].map((x) => (
        <mesh key={x} position={[x, L.height / 2, shellMidZ]} material={iron}>
          <boxGeometry args={[0.075, L.height + 0.03, shellDepth + 0.02]} />
        </mesh>
      ))}
      <mesh position={[shellMidX, L.height - 0.02, shellMidZ]} material={iron}>
        <boxGeometry args={[shellW + 0.02, 0.07, shellDepth + 0.02]} />
      </mesh>
      {/* Concrete plinth */}
      <mesh position={[shellMidX, 0.16, shellMidZ]} material={M.concrete(2, 1)} receiveShadow>
        <boxGeometry args={[shellW + 0.14, 0.32, shellDepth + 0.14]} />
      </mesh>

      {/* Flue stack */}
      <mesh position={[6.25, 2.85, -1.25]} material={brickDark} castShadow>
        <cylinderGeometry args={[0.24, 0.28, 1.2, 14]} />
      </mesh>
      <mesh position={[6.25, 2.32, -1.25]} material={iron}>
        <cylinderGeometry args={[0.31, 0.31, 0.07, 14]} />
      </mesh>
      <mesh position={[6.25, 3.45, -1.25]} material={iron}>
        <cylinderGeometry args={[0.27, 0.27, 0.06, 14]} />
      </mesh>

      {/* Brass maker plaque on the header */}
      <mesh position={[L.doorX, 2.08, L.maxZ + 0.03]} rotation={[0, 0, 0]}>
        <planeGeometry args={[0.86, 0.2]} />
        <meshStandardMaterial map={plaque} roughness={0.42} metalness={0.6} />
      </mesh>

      {/* ---------------- Control box on the right ---------------- */}
      <group position={[L.doorX + 1.12, 1.28, L.maxZ + 0.09]} {...handlers}>
        <mesh material={dark} castShadow>
          <boxGeometry args={[0.46, 0.62, 0.18]} />
        </mesh>
        <mesh position={[0, 0, 0.095]} material={M.matte(0x2c2823, 0.6, 0.5)}>
          <boxGeometry args={[0.4, 0.56, 0.02]} />
        </mesh>
        {/* Dial face */}
        <mesh position={[-0.08, 0.1, 0.112]}>
          <circleGeometry args={[0.125, 28]} />
          <meshStandardMaterial map={dial} roughness={0.5} metalness={0.1} />
        </mesh>
        {/* Dial bezel */}
        <mesh position={[-0.08, 0.1, 0.115]} material={brass}>
          <torusGeometry args={[0.128, 0.014, 8, 28]} />
        </mesh>
        {/* Needle */}
        <mesh ref={needleRef} position={[-0.08, 0.1, 0.122]}>
          <boxGeometry args={[0.012, 0.1, 0.008]} />
          <meshBasicMaterial color="#7a1f12" toneMapped={false} />
        </mesh>
        <mesh position={[-0.08, 0.1, 0.125]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
          <cylinderGeometry args={[0.02, 0.02, 0.02, 10]} />
        </mesh>
        {/* Indicator lamps */}
        <mesh position={[0.11, 0.19, 0.112]}>
          <sphereGeometry args={[0.026, 12, 10]} />
          <meshBasicMaterial color="#ff5a1f" toneMapped={false} />
        </mesh>
        <mesh position={[0.11, 0.12, 0.112]}>
          <sphereGeometry args={[0.026, 12, 10]} />
          <meshBasicMaterial color="#3a2a1e" />
        </mesh>
        {/* Switch lever */}
        <mesh position={[0.1, -0.06, 0.13]} rotation={[0.5, 0, 0]} material={brass}>
          <cylinderGeometry args={[0.016, 0.02, 0.14, 8]} />
        </mesh>
        <mesh position={[0.1, -0.04, 0.108]} rotation={[Math.PI / 2, 0, 0]} material={iron}>
          <cylinderGeometry args={[0.036, 0.036, 0.03, 12]} />
        </mesh>
        {/* Conduit down to the floor */}
        <mesh position={[0, -0.62, 0]} material={iron}>
          <cylinderGeometry args={[0.025, 0.025, 0.64, 8]} />
        </mesh>
      </group>

      {/* Interior warm light */}
      <pointLight ref={innerLightRef} position={[L.doorX, 1.5, -0.98]} color="#ff7a2c" intensity={5} distance={6.5} decay={2} />
    </group>
  );
}

/** Row of upright bricks standing over the door arch as a lintel. */
function ArchBrickLintel() {
  const L = LAYOUT.lehr;
  const mesh = useMemo(() => {
    const geo = new THREE.BoxGeometry(0.17, 0.12, 0.12);
    const mat = M.brick(0.6, 0.4, "sooty");
    const count = 9;
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const rx = L.doorHalfW + 0.07;
    const ry = L.doorTop - L.doorSpring + 0.07;
    const cy = L.doorSpring;
    const cx = L.doorX;
    for (let i = 0; i < count; i++) {
      const a = Math.PI - ((i + 0.5) / count) * Math.PI;
      const x = cx + rx * Math.cos(a);
      const y = cy + ry * Math.sin(a);
      // Tangent direction of ellipse → rotate brick around Z.
      const tx = -rx * Math.sin(a);
      const ty = ry * Math.cos(a);
      e.set(0, 0, Math.atan2(ty, tx));
      q.setFromEuler(e);
      m.compose(new THREE.Vector3(x, y, L.maxZ + 0.02), q, new THREE.Vector3(1, 1, 1));
      inst.setMatrixAt(i, m);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    return inst;
  }, [L]);
  useEffect(() => () => mesh.geometry.dispose(), [mesh]);
  return <primitive object={mesh} />;
}
