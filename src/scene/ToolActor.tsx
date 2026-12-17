import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { fxState, sceneState } from "../effects/fxState";
import { radiusAtU } from "../geometry/vesselProfile";
import { M } from "../materials/materials";
import { SIM, type ToolId } from "../simulation/constants";
import { smoothstep } from "../simulation/math";
import { engine } from "../state/store";
import { LAYOUT } from "./layout";

/**
 * A hand tool that darts in from the front of the bench to touch the vessel
 * whenever a shaping pass lands. It reads engine.toolPulse, so every button,
 * click or held repeat pass produces a matching visible tool motion.
 */
export function ToolActor() {
  const groupRef = useRef<THREE.Group>(null);
  const rest = useMemo(() => new THREE.Vector3(), []);
  const contact = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const g = groupRef.current;
    if (!g) return;
    const active =
      engine.toolPulse > 0.03 &&
      engine.phase === "gathered" &&
      !engine.busy &&
      engine.lastTool !== null &&
      engine.lastTool !== "marver";
    if (!active) {
      if (g.visible) g.visible = false;
      return;
    }
    const tool = engine.lastTool as ToolId;
    const H = SIM.vesselHeight * engine.heightScale;
    const u = engine.activeToolU;
    const r = radiusAtU(engine.radii, u);
    const px = sceneState.tipX - u * H;
    const py = LAYOUT.pipe.y + r * 0.72;
    const pz = LAYOUT.pipe.z + r * 0.82;
    contact.set(px, py, pz);
    rest.set(px + 0.28, py + 0.72, pz + 1.15);
    const k = smoothstep(0.02, 0.26, engine.toolPulse);
    g.visible = true;
    g.position.lerpVectors(rest, contact, k);
    // Small working wiggle while in contact.
    if (k > 0.85) {
      g.position.x += Math.sin(fxState.time * 46) * 0.012;
      g.position.y += Math.cos(fxState.time * 38) * 0.01;
    }
    g.rotation.set(0.12, tool === "paddle" ? 1.72 : 1.9, tool === "paddle" ? -0.25 : 0.1);
  });

  return (
    <group ref={groupRef} visible={false}>
      <ToolModels />
    </group>
  );
}

/** Model switch is driven by tool visibility by toggling child groups imperatively. */
function ToolModels() {
  const blockRef = useRef<THREE.Group>(null);
  const paddleRef = useRef<THREE.Group>(null);
  const jacksRef = useRef<THREE.Group>(null);
  const shearsRef = useRef<THREE.Group>(null);
  const wood = M.matte(0xc59a66, 0.7, 0.02);
  const woodDark = M.matte(0x8f6238, 0.78, 0.02);
  const steel = M.steel(2);
  const brass = M.brass();

  useFrame(() => {
    const t = engine.lastTool;
    if (blockRef.current) blockRef.current.visible = t === "block";
    if (paddleRef.current) paddleRef.current.visible = t === "paddle";
    if (jacksRef.current) jacksRef.current.visible = t === "jacks";
    if (shearsRef.current) shearsRef.current.visible = t === "shears";
  });

  return (
    <>
      {/* Block: open wooden cup facing +X */}
      <group ref={blockRef} visible={false}>
        <mesh position={[-0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={wood} castShadow>
          <cylinderGeometry args={[0.15, 0.165, 0.3, 18, 1, true]} />
        </mesh>
        <mesh position={[-0.31, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={wood} castShadow>
          <cylinderGeometry args={[0.165, 0.165, 0.03, 18]} />
        </mesh>
        <mesh position={[-0.012, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={woodDark}>
          <torusGeometry args={[0.15, 0.018, 8, 22]} />
        </mesh>
        <mesh position={[-0.44, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={woodDark}>
          <cylinderGeometry args={[0.028, 0.032, 0.24, 10]} />
        </mesh>
      </group>

      {/* Paddle: flat wooden blade facing the glass with a long handle */}
      <group ref={paddleRef} visible={false}>
        <mesh position={[0.02, 0, 0]} material={wood} castShadow>
          <boxGeometry args={[0.26, 0.035, 0.2]} />
        </mesh>
        <mesh position={[0.16, 0, 0]} material={woodDark}>
          <boxGeometry args={[0.05, 0.045, 0.2]} />
        </mesh>
        <mesh position={[-0.4, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={woodDark} castShadow>
          <cylinderGeometry args={[0.022, 0.026, 0.56, 10]} />
        </mesh>
      </group>

      {/* Jacks: two curved steel jaws on long handles */}
      <group ref={jacksRef} visible={false}>
        {[-0.045, 0.045].map((z) => (
          <mesh key={z} position={[0.02, 0, z]} rotation={[Math.PI / 2, 0, Math.PI / 2]} material={steel}>
            <torusGeometry args={[0.11, 0.016, 8, 16, Math.PI * 0.85]} />
          </mesh>
        ))}
        <mesh position={[-0.05, 0, 0]} rotation={[Math.PI / 2, 0, 0]} material={brass}>
          <cylinderGeometry args={[0.024, 0.024, 0.15, 10]} />
        </mesh>
        {[-0.04, 0.04].map((z) => (
          <mesh key={z} position={[-0.42, 0, z]} rotation={[0, 0, Math.PI / 2]} material={steel}>
            <cylinderGeometry args={[0.013, 0.015, 0.62, 8]} />
          </mesh>
        ))}
      </group>

      {/* Shears: twin steel blades with ring handles */}
      <group ref={shearsRef} visible={false}>
        <mesh position={[0.12, 0, 0.02]} rotation={[0, 0.1, 0]} material={steel}>
          <boxGeometry args={[0.42, 0.016, 0.045]} />
        </mesh>
        <mesh position={[0.12, 0, -0.02]} rotation={[0, -0.1, 0]} material={steel}>
          <boxGeometry args={[0.42, 0.016, 0.045]} />
        </mesh>
        <mesh position={[-0.18, 0, 0.075]} rotation={[0, 0.42, 0]} material={steel}>
          <boxGeometry args={[0.24, 0.016, 0.032]} />
        </mesh>
        <mesh position={[-0.18, 0, -0.075]} rotation={[0, -0.42, 0]} material={steel}>
          <boxGeometry args={[0.24, 0.016, 0.032]} />
        </mesh>
        {[-0.33, 0.33].map((z) => (
          <mesh key={z} position={[-0.35, 0, z]} material={steel}>
            <torusGeometry args={[0.06, 0.013, 8, 16]} />
          </mesh>
        ))}
        <mesh position={[0.02, 0, 0]} material={brass}>
          <sphereGeometry args={[0.028, 10, 8]} />
        </mesh>
      </group>
    </>
  );
}
