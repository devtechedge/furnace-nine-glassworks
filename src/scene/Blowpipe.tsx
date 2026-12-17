import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sceneState } from "../effects/fxState";
import { M } from "../materials/materials";
import { clamp } from "../simulation/math";
import { inspectHandlers } from "./interaction";
import { LAYOUT } from "./layout";

/**
 * The blowpipe, its carriage trolley and the twin steel rails. The pipe is
 * moved every frame from sceneState.tipX so it slides toward the furnace and
 * back without any React re-render.
 */
export function Blowpipe() {
  const P = LAYOUT.pipe;
  const R = LAYOUT.rails;
  const pipeRef = useRef<THREE.Group>(null);
  const carriageRef = useRef<THREE.Group>(null);
  const handlers = useMemo(() => inspectHandlers("blowpipe"), []);

  useFrame(() => {
    const tipX = sceneState.tipX;
    const pipe = pipeRef.current;
    const carriage = carriageRef.current;
    if (pipe) pipe.position.x = tipX;
    if (carriage) {
      carriage.position.x = clamp(tipX + P.carriageLead, P.carriageMinX, P.carriageRestX);
    }
  });

  const steel = M.steel(2);
  const dark = M.darkIron();
  const brass = M.brass();
  const wood = M.timber(1, 1, "dark");
  const radius = P.radius;
  const len = P.pipeLength;

  const wheelGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.075, 0.075, 0.045, 18);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  const hubGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.028, 0.028, 0.06, 10);
    g.rotateX(Math.PI / 2);
    return g;
  }, []);
  useEffect(
    () => () => {
      wheelGeo.dispose();
      hubGeo.dispose();
    },
    [wheelGeo, hubGeo],
  );

  return (
    <group>
      {/* ---------------- Blowpipe (origin at the hot tip, extends +X) ---------------- */}
      <group ref={pipeRef} position={[P.restTipX, P.y, P.z]}>
        <group {...handlers}>
          {/* Main pipe */}
          <mesh position={[len / 2 + 0.04, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={steel} castShadow>
            <cylinderGeometry args={[radius, radius * 1.08, len - 0.1, 18]} />
          </mesh>
          {/* Knop / collar near mid-shaft */}
          <mesh position={[len * 0.62, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={brass}>
            <cylinderGeometry args={[radius * 1.55, radius * 1.55, 0.07, 18]} />
          </mesh>
          {/* Second knop */}
          <mesh position={[len * 0.58, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={steel}>
            <cylinderGeometry args={[radius * 1.3, radius * 1.3, 0.035, 18]} />
          </mesh>
          {/* Slightly swollen nose at the working end */}
          <mesh position={[0.05, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={steel}>
            <cylinderGeometry args={[radius * 1.16, radius * 1.12, 0.1, 18]} />
          </mesh>
          {/* Mouthpiece: tapered tube and flattened brass bit */}
          <mesh position={[len - 0.02, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={steel}>
            <cylinderGeometry args={[radius * 1.28, radius * 1.05, 0.09, 18]} />
          </mesh>
          <mesh position={[len + 0.09, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={steel}>
            <cylinderGeometry args={[radius * 1.3, radius * 1.28, 0.11, 18]} />
          </mesh>
          <mesh position={[len + 0.205, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={brass} castShadow>
            <cylinderGeometry args={[0.028, 0.044, 0.13, 16]} />
          </mesh>
          {/* Rolling collar that rides on the carriage */}
          {[P.carriageLead - 0.16, P.carriageLead + 0.16].map((x) => (
            <mesh key={x} position={[x, 0, 0]} rotation={[0, 0, Math.PI / 2]} material={dark}>
              <cylinderGeometry args={[radius * 1.42, radius * 1.42, 0.05, 18]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* ---------------- Carriage trolley ---------------- */}
      <group ref={carriageRef} position={[P.carriageRestX, 0, P.z]}>
        {/* Four flanged wheels riding on the rails */}
        {[
          [-0.26, R.zNear - P.z],
          [0.26, R.zNear - P.z],
          [-0.26, R.zFar - P.z],
          [0.26, R.zFar - P.z],
        ].map(([dx, dz], i) => (
          <group key={i} position={[dx!, R.y + 0.075, dz!]}>
            <mesh geometry={wheelGeo} material={dark} castShadow />
            <mesh geometry={hubGeo} material={brass} />
          </group>
        ))}
        {/* Side frames */}
        {[-0.26, 0.26].map((dx) => (
          <group key={dx} position={[dx, 0, 0]}>
            {[R.zNear - P.z, R.zFar - P.z].map((dz) => (
              <mesh key={dz} position={[dx * 0.0, 1.1, dz]} material={dark} castShadow>
                <boxGeometry args={[0.07, 0.2, 0.05]} />
              </mesh>
            ))}
            <mesh position={[0, 1.03, 0]} material={dark} castShadow>
              <boxGeometry args={[0.07, 0.05, 0.66]} />
            </mesh>
          </group>
        ))}
        {/* Longitudinal frame bars */}
        {[-0.3, 0.3].map((dz) => (
          <mesh key={dz} position={[0, 1.04, dz]} material={dark} castShadow>
            <boxGeometry args={[0.62, 0.045, 0.05]} />
          </mesh>
        ))}
        {/* Cradle yoke that holds the pipe */}
        <mesh position={[0, 1.25, 0]} material={M.iron(2)} castShadow>
          <boxGeometry args={[0.46, 0.05, 0.07]} />
        </mesh>
        <mesh position={[0, 1.355, 0]} rotation={[0, 0, 0]} material={dark}>
          <cylinderGeometry args={[0.072, 0.072, 0.15, 16, 1, true]} />
        </mesh>
        {/* Wooden push handle */}
        <mesh position={[-0.38, 1.3, 0]} rotation={[Math.PI / 2, 0, 0]} material={wood} castShadow>
          <cylinderGeometry args={[0.026, 0.026, 0.56, 12]} />
        </mesh>
        {[-0.25, 0.25].map((dz) => (
          <mesh key={dz} position={[-0.33, 1.24, dz]} rotation={[0, 0, -0.5]} material={dark}>
            <cylinderGeometry args={[0.018, 0.018, 0.22, 10]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
