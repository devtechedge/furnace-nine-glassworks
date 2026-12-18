import { useEffect, useMemo, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useHotshop, type InspectTarget } from "../state/store";
import { CAMERA_POSES, LAYOUT, shelfSlot, type CameraPose, type CameraPresetKey } from "./layout";

type OrbitRef = ComponentRef<typeof OrbitControls>;
type ShelfSlot = ReturnType<typeof shelfSlot>;

const INSPECT_POSES: Record<InspectTarget, CameraPose> = {
  furnace: { position: [-0.35, 2.3, 3.9], target: [-4.0, 1.9, 0.95] },
  gloryhole: { position: [-0.05, 1.52, 2.8], target: [-2.3, 1.36, 0.95] },
  blowpipe: { position: [1.95, 2.05, 4.15], target: [0.2, 1.34, 1.0] },
  toolrack: { position: [-0.75, 1.98, -0.55], target: [-0.82, 2.02, -5.1] },
  vessel: { position: [0.45, 1.74, 3.6], target: [-0.72, 1.52, 1.0] },
  lehr: { position: [3.1, 1.76, 2.4], target: [4.42, 1.36, -0.82] },
  // Whole-shelf inspection from the aisle behind the lehr.
  shelf: { position: [5.15, 2.28, -1.92], target: [5.15, 1.92, -4.98] },
};

const MOBILE_PULLBACK = 1.34;

/**
 * Portrait screens are narrow (about 20 degrees across), so the leather-framed
 * presets get their own long-lens positions instead of a generic pull-back.
 * The furnace shot threads past the glory hole on the open left side, and the
 * lehr shot shifts right so the temperature gauge clears the edge of the frame.
 */
const MOBILE_POSES: Partial<Record<CameraPresetKey | InspectTarget, CameraPose>> = {
  furnace: { position: [3.24, 2.95, -1.95], target: [-3.35, 1.62, 0.6] },
  lehr: { position: [1.2, 2.42, 5.05], target: [4.78, 1.24, -0.95] },
};

/**
 * Close framing for one shelf slot: the lens sits in the aisle between the
 * annealing lehr and the back wall, so nothing stands between it and the piece.
 */
function focusPose(slot: ShelfSlot, mobile: boolean): CameraPose {
  const targetY = slot.y + 0.2;
  if (mobile) {
    return {
      position: [slot.x + 0.16, slot.y + 0.58, slot.z + 3.05],
      target: [slot.x, targetY + 0.02, slot.z],
    };
  }
  return {
    position: [slot.x + 0.38, slot.y + 0.62, slot.z + 2.5],
    target: [slot.x, targetY, slot.z],
  };
}

function resolvePose(
  preset: CameraPresetKey,
  inspect: InspectTarget | null,
  mobile: boolean,
  focus: ShelfSlot | null,
  shelfCenterX: number,
): CameraPose {
  if (focus && (inspect === "shelf" || (!inspect && preset === "gallery"))) return focusPose(focus, mobile);
  // Portrait full-shelf view: pull back over the lehr roof and centre on the
  // occupied columns so one or two pieces are never cropped off the edge.
  if (mobile && (inspect === "shelf" || (!inspect && preset === "gallery"))) {
    return {
      position: [shelfCenterX - 0.25, 3.7, 1.4],
      target: [shelfCenterX, 1.95, -4.98],
    };
  }
  const base = inspect ? INSPECT_POSES[inspect] : CAMERA_POSES[preset] ?? CAMERA_POSES.overview;
  if (!mobile) return base;
  const tuned = MOBILE_POSES[inspect ?? preset];
  if (tuned) return tuned;
  // Other mobile framings pull the desktop pose back and lift it a little so
  // the wider scene still fits between the top strip and the bottom sheet.
  const target: [number, number, number] = [base.target[0], base.target[1] - 0.12, base.target[2]];
  const position: [number, number, number] = [
    target[0] + (base.position[0] - base.target[0]) * MOBILE_PULLBACK,
    target[1] + (base.position[1] - base.target[1]) * MOBILE_PULLBACK + 0.24,
    target[2] + (base.position[2] - base.target[2]) * MOBILE_PULLBACK,
  ];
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
  const specimens = useHotshop((s) => s.specimens);
  const shelfFocusId = useHotshop((s) => s.shelfFocusId);
  const mobile = width <= 820;

  // Resolve the focused specimen to its shelf slot (only the first twelve are
  // physically displayed; older pieces live in the gallery drawer).
  const focus = useMemo<ShelfSlot | null>(() => {
    if (!shelfFocusId) return null;
    const idx = specimens.findIndex((s) => s.id === shelfFocusId);
    if (idx < 0 || idx >= 12) return null;
    return shelfSlot(idx);
  }, [shelfFocusId, specimens]);

  // Horizontal centre of the occupied part of the lower shelf tier (six slots).
  const shelfCenterX = useMemo(() => {
    const n = Math.min(specimens.length, 6);
    if (n <= 0) return (LAYOUT.shelf.minX + LAYOUT.shelf.maxX) / 2;
    return (shelfSlot(0).x + shelfSlot(n - 1).x) / 2;
  }, [specimens]);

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
