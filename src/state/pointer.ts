/**
 * High-frequency interaction state that the render loop reads directly.
 * Keeping it out of React avoids re-rendering the interface on every pointer
 * move, drag or held key.
 */
export const heldInput = {
  blowing: false,
  marvering: false,
  pointerHeld: false,
};

/** Pointer aim height along the vessel, 0 base .. 1 rim. */
export const pointerState = {
  u: 0.55,
  overVessel: false,
};
