/**
 * Shared clock for environment effects (flames, embers, haze). The simulation
 * driver advances it only while the experience is not paused, so pausing
 * freezes the whole hotshop animation consistently.
 */
export const fxState = {
  /** Accumulated effect time in seconds. */
  time: 0,
  /** Delta used by this frame, 0 while paused. */
  dt: 0,
  /** 0..1, drops while paused (for smooth dimming of flicker). */
  motion: 1,
};

export { pointerState } from "../state/pointer";

/** Mutable world-space anchors shared between 3D components (no re-renders). */
export const sceneState = {
  /** Current X of the blowpipe tip. */
  tipX: -0.2,
  /** Current vessel world position and scale (for the attached glow light). */
  vesselX: -0.7,
  vesselY: 1.44,
  vesselZ: 1.0,
  vesselScale: 1,
  /** 0..1 how open the lehr door is. */
  lehrDoor: 0,
};
