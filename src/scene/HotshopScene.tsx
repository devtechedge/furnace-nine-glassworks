import { useCallback, useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { useHotshop } from "../state/store";
import { CAMERA_POSES } from "./layout";
import { SceneRoot } from "./SceneRoot";

export function HotshopScene() {
  const quality = useHotshop((s) => s.quality);
  const [contextLost, setContextLost] = useState(false);
  const cleanup = useRef<(() => void) | null>(null);

  useEffect(() => () => cleanup.current?.(), []);

  const onCreated = useCallback(({ gl }: { gl: THREE.WebGLRenderer }) => {
    const el = gl.domElement;
    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    el.addEventListener("webglcontextlost", onLost);
    el.addEventListener("webglcontextrestored", onRestored);
    cleanup.current = () => {
      el.removeEventListener("webglcontextlost", onLost);
      el.removeEventListener("webglcontextrestored", onRestored);
    };
  }, []);

  const dpr: number | [number, number] = quality === "high" ? [1, 1.75] : quality === "medium" ? [1, 1.25] : 1;
  const shadows = quality !== "low";

  return (
    <div className="canvas-wrap" data-quality={quality}>
      <Canvas
        shadows={shadows}
        dpr={dpr}
        camera={{ fov: 42, near: 0.08, far: 80, position: CAMERA_POSES.overview.position }}
        gl={{
          antialias: quality !== "low",
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.06,
          alpha: false,
          stencil: false,
        }}
        onCreated={onCreated}
      >
        <color attach="background" args={["#0b0807"]} />
        <fog attach="fog" args={["#100b0a", 12.5, 31]} />
        <SceneRoot quality={quality} />
      </Canvas>
      {contextLost && (
        <div className="context-lost" role="alert">
          <div>
            <h2>The hotshop paused</h2>
            <p>The graphics context was lost. Your progress is safe. Reload to relight the furnaces.</p>
            <button type="button" className="btn primary" onClick={() => window.location.reload()}>
              Reload the hotshop
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
