import { useEffect, useMemo } from "react";
import { Environment as DreiEnvironment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import type { QualityTier } from "../state/store";
import { LAYOUT } from "./layout";

/**
 * Scene lighting: a cool night key from the back window, a warm practical
 * spot over the bench and a pre-filtered procedural environment for glass and
 * metal reflections. Furnace, glory hole, lehr and vessel carry their own
 * flickering lights so every warm source follows the action.
 */
export function Environment({ quality }: { quality: QualityTier }) {
  const shadows = quality !== "low";
  const shadowSize = quality === "high" ? 1536 : 1024;

  const benchTarget = useMemo(() => new THREE.Object3D(), []);
  const windowTarget = useMemo(() => new THREE.Object3D(), []);
  useEffect(() => {
    benchTarget.position.set(-0.45, 1.15, 1.0);
    benchTarget.updateMatrixWorld();
    windowTarget.position.set(-0.6, 0.6, 2.2);
    windowTarget.updateMatrixWorld();
  }, [benchTarget, windowTarget]);

  return (
    <>
      {/* Dim cool sky bounce over warm floor bounce */}
      <hemisphereLight args={["#6f84b4", "#40261a", 0.62]} />

      {/* Practical lamp over the shaping bench */}
      <primitive object={benchTarget} />
      <spotLight
        position={[0.85, 4.55, 3.25]}
        target={benchTarget}
        color="#ffd6a8"
        intensity={135}
        distance={13}
        angle={0.66}
        penumbra={0.72}
        decay={2}
        castShadow={shadows}
        shadow-mapSize-width={shadowSize}
        shadow-mapSize-height={shadowSize}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-camera-near={0.6}
        shadow-camera-far={12}
      />

      {/* Cool spill from the arched night window across the back wall */}
      <primitive object={windowTarget} />
      <directionalLight position={[LAYOUT.window.centerX + 0.6, 3.9, -4.55]} target={windowTarget} color="#5f86d8" intensity={1.45} />

      {/* Warm fill high in the roof to lift the rear brickwork */}
      <pointLight position={[-2.2, 4.2, -2.4]} color="#ffb27a" intensity={16} distance={11} decay={2} />
      <pointLight position={[3.6, 4.1, -3.2]} color="#ffc08a" intensity={10} distance={10} decay={2} />

      {quality !== "low" && (
        <DreiEnvironment resolution={64} frames={1} environmentIntensity={0.85}>
          {/* Dark room envelope */}
          <mesh scale={40}>
            <sphereGeometry args={[1, 16, 10]} />
            <meshBasicMaterial color="#07080d" side={THREE.BackSide} />
          </mesh>
          {/* Overhead warm practical */}
          <Lightformer form="rect" intensity={2.4} color="#ffd7a6" position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[11, 9, 1]} />
          {/* Furnace fire glow from the left */}
          <Lightformer form="rect" intensity={3.6} color="#ff7c2c" position={[-8, 2.4, 0.5]} rotation-y={Math.PI / 2} scale={[6, 4.5, 1]} />
          {/* Cool window from behind */}
          <Lightformer form="rect" intensity={2.6} color="#5c82d8" position={[1.5, 3.2, -8]} scale={[5.5, 4.5, 1]} />
          {/* Low warm bounce right */}
          <Lightformer form="rect" intensity={0.9} color="#bd9a72" position={[8, 1.8, 1.5]} rotation-y={-Math.PI / 2} scale={[4, 2.5, 1]} />
          {/* Narrow overhead strip for crisp glass highlights */}
          <Lightformer form="rect" intensity={4.5} color="#fff2df" position={[-1, 6.5, 0]} rotation-x={Math.PI / 2} scale={[0.9, 9, 1]} />
        </DreiEnvironment>
      )}
    </>
  );
}
