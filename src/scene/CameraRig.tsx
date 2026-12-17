import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useHotshop, type InspectTarget } from "../state/store";
import { CAMERA_POSES, type CameraPose, type CameraPresetKey } from "./layout";

type OrbitRef = ComponentRef<typeof OrbitControls>;

const INSPECT_POSES: Record<InspectTarget, CameraPose> = {
  furnace: { position: [-0.95, 1.88, 3.4], target: [-4.65, 1.44, 1.0] },
  gloryhole: { position: [-0.1, 1.68, 3.8], target: [-2.5, 1.4, 1.0] },
  blowpipe: { position: [1.95, 2.05, 4.15], target: [0.2, 1.34, 1.0] },
  toolrack: { position: [-0.75, 1.98, -0.55], target: [-0.82, 2.02, -5.1] },
  vessel: { position: [0.45, 1.74, 3.6], target: [-0.72, 1.52, 1.0] },
  lehr: { position: [3.1, 1.76, 2.4], target: [4.42, 1.36, -0.82] },
  shelf: { position: [3.3, 2.14, -0.85], target: [5.15, 1.88, -4.98] },
};

const MOBILE_PULLBACK = 1.34;

function resolvePose(preset: CameraPresetKey, inspect: InspectTarget | null, mobile: boolean): CameraPose {
  const base = inspect ? INSPECT_POSES[inspect] : CAMERA_POSES[preset] ?? CAMERA_POSES.overview;
  const camera = CAMERA_POSES.overview;
  if (!mobile) return base;
  // Outside the lehr interior the mobile framing pulls back; tight inspection
  // shots of the back wall (tool rack, shelf) keep their angle and just widen.
  const target: [number, number, number] = [base.target[0], base.target[1] - 0.12, base.target[2]];
  const position: [number, number, number] = [
    target[0] + (base.position[0] - base.target[0]) * MOBILE_PULLBACK,
    target[1] + (base.position[1] - base.target[1]) * MOBILE_PULLBACK + 0.24,
    target[2] + (base.position[2] - base.target[2]) * MOBILE_PULLBACK,
  ];
  void camera;
  return { position, target };
}

/**
 * Camera controller: smooth preset transitions, inspection focus poses and
 * free orbit / pinch zoom. Any manual drag cancels an in-flight transition so
 * the camera never fights the user.
 */
export function CameraRig() {
  const controlsRef = useRef<OrbitRef>(null);
  const camera = useThree((s) => s.camera);
  const width = useThree((s) => s.size.width);
  const preset = useHotshop((s) => s.cameraPreset);
  const inspect = useHotshop((s) => s.inspectorTarget);
  const nonce = useHotshop((s) => s.cameraNonce);
  const mobile = width <= 820;

  const goal = useRef<{ pos: THREE.Vector3; target: THREE.Vector3; active: boolean }>({
    pos: new THREE.Vector3(...CAMERA_POSES.overview.position),
    target: new THREE.Vector3(...CAMERA_POSES.overview.target),
    active: false,
  });
  const reduced = useMemo(() => {
    try {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const pose = resolvePose(preset, inspect, mobile);
    const pos = new THREE.Vector3(...pose.position);
    const target = new THREE.Vector3(...pose.target);
    if (reduced) {
      camera.position.copy(pos);
      controls.target.copy(target);
      controls.update();
      goal.current.active = false;
      return;
    }
    goal.current.pos.copy(pos);
    goal.current.target.copy(target);
    goal.current.active = true;
  }, [preset, inspect, nonce, mobile, camera, reduced]);

  // Set the initial orbit target once the controls are mounted.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const pose = resolvePose(preset, inspect, mobile);
    controls.target.set(...pose.target);
    controls.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (goal.current.active) {
      const dt = Math.min(delta, 0.05);
      const k = 1 - Math.exp(-dt * 4.8);
      camera.position.lerp(goal.current.pos, k);
      controls.target.lerp(goal.current.target, k);
      const posDone = camera.position.distanceToSquared(goal.current.pos) < 0.0004;
      const tgtDone = controls.target.distanceToSquared(goal.current.target) < 0.0004;
      if (posDone && tgtDone) {
        camera.position.copy(goal.current.pos);
        controls.target.copy(goal.current.target);
        goal.current.active = false;
      }
    }
    controls.update();
    // Keep panning inside the workshop so the camera can never get lost.
    const t = controls.target;
    t.x = THREE.MathUtils.clamp(t.x, -6.4, 6.6);
    t.y = THREE.MathUtils.clamp(t.y, 0.35, 3.6);
    t.z = THREE.MathUtils.clamp(t.z, -4.9, 4.2);
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.085}
      enablePan
      screenSpacePanning
      panSpeed={0.6}
      rotateSpeed={0.62}
      zoomSpeed={0.75}
      minDistance={2.4}
      maxDistance={15}
      minPolarAngle={0.28}
      maxPolarAngle={Math.PI * 0.497}
      touches={{ ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN }}
      onStart={() => {
        goal.current.active = false;
      }}
    />
  );
}
