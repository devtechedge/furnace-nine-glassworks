import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useHotshop } from "../state/store";
import { resolvePose, shelfCentreX, shelfFocusSlot } from "./cameraPoses";
import { CAMERA_POSES } from "./layout";

type OrbitRef = ComponentRef<typeof OrbitControls>;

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
  const specimens = useHotshop((s) => s.specimens);
  const shelfFocusId = useHotshop((s) => s.shelfFocusId);
  const mobile = width <= 820;

  // Resolve the focused specimen to its shelf slot (only the first twelve are
  // physically displayed; older pieces live in the gallery drawer).
  const focus = useMemo(() => shelfFocusSlot(specimens, shelfFocusId), [shelfFocusId, specimens]);

  // Horizontal centre of the occupied part of the lower shelf tier.
  const shelfCenterX = useMemo(() => shelfCentreX(specimens.length), [specimens]);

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
    const pose = resolvePose(preset, inspect, mobile, focus, shelfCenterX);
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
  }, [preset, inspect, nonce, mobile, camera, reduced, focus, shelfCenterX]);

  // Set the initial orbit target once the controls are mounted.
  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const pose = resolvePose(preset, inspect, mobile, focus, shelfCenterX);
    controls.target.set(...pose.target);
    controls.update();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;
    if (goal.current.active) {
      // Smoothing follows real frame time, capped at two seconds so a software
      // rasteriser frame still covers the same span as a normal frame would.
      const dt = Math.min(delta, 2);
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
    // Bounds reach the back-wall shelf so specimen close-ups stay centred.
    const t = controls.target;
    t.x = THREE.MathUtils.clamp(t.x, -6.6, 7.0);
    t.y = THREE.MathUtils.clamp(t.y, 0.35, 3.6);
    t.z = THREE.MathUtils.clamp(t.z, -5.02, 4.2);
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
