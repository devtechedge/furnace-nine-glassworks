import type { InspectTarget } from "../state/store";
import { CAMERA_POSES, LAYOUT, shelfSlot, type CameraPose, type CameraPresetKey } from "./layout";

export type ShelfSlot = ReturnType<typeof shelfSlot>;

/**
 * Close-up inspection poses for clickable workshop objects. The shelf pose
 * looks from the aisle behind the annealing lehr across the whole display.
 */
export const INSPECT_POSES: Record<InspectTarget, CameraPose> = {
  furnace: { position: [-0.35, 2.3, 3.9], target: [-4.0, 1.9, 0.95] },
  gloryhole: { position: [-0.05, 1.52, 2.8], target: [-2.3, 1.36, 0.95] },
  blowpipe: { position: [1.95, 2.05, 4.15], target: [0.2, 1.34, 1.0] },
  toolrack: { position: [-0.75, 1.98, -0.55], target: [-0.82, 2.02, -5.1] },
  vessel: { position: [0.45, 1.74, 3.6], target: [-0.72, 1.52, 1.0] },
  lehr: { position: [3.1, 1.76, 2.4], target: [4.42, 1.36, -0.82] },
  // Whole-shelf inspection from the aisle behind the lehr.
  shelf: { position: [5.15, 2.28, -1.92], target: [5.15, 1.92, -4.98] },
};

export const MOBILE_PULLBACK = 1.34;

/**
 * Portrait screens are narrow (about 20 degrees across), so the leather-framed
 * presets get their own long-lens positions instead of a generic pull-back.
 * The furnace shot threads past the glory hole on the open left side, and the
 * lehr shot shifts right so the temperature gauge clears the edge of the frame.
 */
export const MOBILE_POSES: Partial<Record<CameraPresetKey | InspectTarget, CameraPose>> = {
  furnace: { position: [3.24, 2.95, -1.95], target: [-3.35, 1.62, 0.6] },
  lehr: { position: [1.2, 2.42, 5.05], target: [4.78, 1.24, -0.95] },
};

/** Column span of the lower shelf tier, used to centre portrait shelf views. */
export const LOWER_SHELF_COLUMNS = 6;

/**
 * Close framing for one shelf slot: the lens sits in the aisle between the
 * annealing lehr and the back wall, so nothing stands between it and the piece.
 */
export function focusPose(slot: ShelfSlot, mobile: boolean): CameraPose {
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

/**
 * Resolve the focused specimen to its physical shelf slot. Only the first
 * twelve pieces are displayed; older specimens live in the gallery drawer.
 */
export function shelfFocusSlot(
  specimens: readonly { id: string }[],
  shelfFocusId: string | null,
): ShelfSlot | null {
  if (!shelfFocusId) return null;
  const idx = specimens.findIndex((s) => s.id === shelfFocusId);
  if (idx < 0 || idx >= LOWER_SHELF_COLUMNS * 2) return null;
  return shelfSlot(idx);
}

/** Horizontal centre of the occupied columns on the lower shelf tier. */
export function shelfCentreX(count: number): number {
  const n = Math.min(Math.max(Math.trunc(count), 0), LOWER_SHELF_COLUMNS);
  if (n <= 0) return (LAYOUT.shelf.minX + LAYOUT.shelf.maxX) / 2;
  return (shelfSlot(0).x + shelfSlot(n - 1).x) / 2;
}

/**
 * Pick the pose the camera rig should settle on. Order of precedence:
 *  1. a focused specimen while the gallery or shelf inspector is active,
 *  2. a portrait full-shelf framing centred on the occupied columns,
 *  3. an inspection pose when inspecting, otherwise the camera preset,
 *     with a tuned or pulled-back mobile variant.
 */
export function resolvePose(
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
