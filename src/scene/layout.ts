/**
 * Shared spatial layout for the hotshop, in metres (Y up). Every component
 * reads from here so the pipe axis, furnace mouths, rail line, lehr bay and
 * shelf slots agree.
 */
export const LAYOUT = {
  room: { minX: -7.4, maxX: 7.4, minZ: -5.2, maxZ: 5.7, height: 5.2 },

  pipe: {
    y: 1.44,
    z: 1.0,
    restTipX: -0.2,
    pipeLength: 3.15,
    carriageRestX: 1.25,
    /** Distance from the pipe tip back to the carriage rollers. */
    carriageLead: 1.45,
    /** The trolley stops short of the glory hole block; the pipe slides through it. */
    carriageMinX: -1.15,
    radius: 0.036,
  },
  travel: {
    /** Tip offset while gathering from the melting furnace. */
    gatherDx: -4.05,
    /** Tip offset while reheating in the glory hole. */
    reheatDx: -1.95,
  },

  bench: { minX: -1.8, maxX: 2.95, minZ: 0.3, maxZ: 1.7, topY: 0.88, thickness: 0.13 },
  rails: { zNear: 0.74, zFar: 1.26, y: 0.915, radius: 0.035, minX: -3.34, maxX: 2.95 },
  marver: { minX: -1.55, maxX: -0.02, minZ: 0.58, maxZ: 1.42, bottomY: 0.88, topY: 1.005 },

  furnace: {
    minX: -7.1,
    maxX: -3.35,
    minZ: -2.05,
    maxZ: 2.85,
    height: 3.75,
    mouthZ: 1.0,
    mouthHalfW: 0.78,
    mouthBottom: 0.88,
    mouthSpring: 1.86,
    mouthTop: 2.72,
    cavernBackX: -6.62,
    floorY: 0.88,
  },

  glory: {
    minX: -3.35,
    maxX: -1.82,
    minZ: 0.42,
    maxZ: 1.58,
    height: 2.06,
    mouthZ: 1.0,
    mouthHalfW: 0.38,
    mouthBottom: 0.88,
    mouthSpring: 1.56,
    mouthTop: 1.94,
    tunnelMinZ: 0.62,
    tunnelMaxZ: 1.38,
    tunnelInnerH: 1.94,
  },

  lehr: {
    minX: 2.95,
    maxX: 7.05,
    minZ: -1.85,
    maxZ: -0.45,
    height: 2.25,
    doorX: 4.35,
    doorHalfW: 0.62,
    doorBottom: 0.96,
    doorSpring: 1.56,
    doorTop: 1.86,
    bedY: 0.95,
    bay: { x: 4.35, y: 0.95, z: -1.12 },
    /** Display scale of the vessel while it sits inside the lehr. */
    vesselScale: 0.7,
  },

  shelf: {
    minX: 3.2,
    maxX: 7.1,
    minY: 1.02,
    maxY: 2.8,
    z: -4.98,
    depth: 0.36,
    tierLowerY: 1.38,
    tierUpperY: 2.08,
    columns: 6,
    specimenScale: 0.4,
  },

  window: { centerX: 1.55, halfWidth: 1.28, bottom: 1.5, spring: 3.15, top: 3.98, z: -5.185 },

  toolWall: { minX: -1.7, maxX: 0.05, boardY: 1.38, boardTop: 2.62, z: -5.12 },

  toolStand: { x: 3.2, z: 0.95, topY: 1.02, width: 0.72, depth: 0.58 },
} as const;

export type CameraPresetKey = "overview" | "furnace" | "bench" | "lehr" | "gallery";

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
}

/** Camera poses for the presets. Mobile pulls back and lifts the target. */
export const CAMERA_POSES: Record<CameraPresetKey, CameraPose> = {
  overview: { position: [0.9, 2.75, 9.4], target: [-0.35, 1.62, -1.1] },
  // Low front-right diagonal that slips past the left side of the glory hole
  // block and looks into the furnace mouth where the gather actually happens.
  furnace: { position: [1.0, 1.95, -0.6], target: [-5.4, 1.4, 1.05] },
  bench: { position: [1.15, 1.86, 4.35], target: [-0.62, 1.42, 1.0] },
  lehr: { position: [1.75, 2.1, 3.55], target: [4.45, 1.32, -0.95] },
  // The shelf hangs on the back wall behind the annealing lehr, so the gallery
  // view slips into the aisle between kiln and shelf for a level, clear look.
  gallery: { position: [4.72, 2.46, -1.5], target: [5.15, 1.96, -4.98] },
};

export const CAMERA_LABELS: Record<CameraPresetKey, string> = {
  overview: "Workshop Overview",
  furnace: "Furnace Interior",
  bench: "Shaping Bench",
  lehr: "Annealing Kiln",
  gallery: "Finished Gallery",
};

/** Target slot (0..11) for a shelf specimen index. Even slots fill the lower tier first. */
export function shelfSlot(slot: number): { x: number; y: number; z: number } {
  const s = LAYOUT.shelf;
  const col = ((slot % s.columns) + s.columns) % s.columns;
  const tier = Math.floor(slot / s.columns) % 2;
  const width = s.maxX - s.minX;
  return {
    x: s.minX + ((col + 0.5) * width) / s.columns,
    y: tier === 0 ? s.tierLowerY : s.tierUpperY,
    z: s.z + 0.02,
  };
}
