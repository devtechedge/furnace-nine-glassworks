/**
 * High-frequency interaction state that the render loop reads directly.
 * Keeping it out of React avoids re-rendering the interface on every pointer
 * move, drag or held key.
 */
export const heldInput = {
  blowing: false,
  marvering: false,
  pointerHeld: false,
  /** Frame-clock timestamp when the current pointer hold began, or null when not timed. */
  pointerHeldSince: null as number | null,
};

/**
 * Portion of a simulation frame during which a pointer hold was really down.
 * A press that lands mid-frame must not replay held tool passes across the
 * earlier, unheld slices when slow frames arrive as a catch-up batch.
 */
export function heldPointerSeconds(
  frameDt: number,
  frameEndMs: number,
  heldSinceMs: number | null,
): number {
  if (heldSinceMs === null) return frameDt;
  const held = (frameEndMs - heldSinceMs) / 1000;
  return held < 0 ? 0 : held > frameDt ? frameDt : held;
}

/** Pointer aim height along the vessel, 0 base .. 1 rim. */
export const pointerState = {
  u: 0.55,
  overVessel: false,
};
