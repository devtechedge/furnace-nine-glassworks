/**
 * Tuning constants for the FURNACE NINE craft simulation.
 * All values are chosen for feel and consistency, not for industrial accuracy.
 */
export const SIM = {
  ambientTemp: 26,
  gatherTemp: 1180,
  maxTemp: 1215,
  /** Below this temperature glass barely moves. */
  workMinTemp: 560,
  /** At or above this temperature glass is fully workable. */
  workMaxTemp: 1120,
  /** Stiff threshold used for guidance messages. */
  stiffTemp: 760,
  /** Newton cooling coefficient, 1/s. */
  coolRad: 0.0255,
  /** Extra cooling while air is moving through the glass. */
  coolBlow: 0.009,
  /** Extra cooling while a tool is in contact. */
  coolContact: 0.012,
  /** Degrees per second inside the glory hole. */
  reheatRate: 320,
  gatherDuration: 2.6,
  reheatDuration: 2.8,
  transferDuration: 2.4,
  /** Annealing cycle seconds at 1x. */
  annealDuration: 30,
  annealFastFactor: 4,
  annealSoakFraction: 0.16,
  /** Entry temperature for a stress-free anneal. */
  annealIdealTemp: 560,
  annealMinTemp: 360,
  radialSegments: 72,
  profileSamples: 40,
  knotCount: 12,
  /** Full-height vessel height in scene metres. */
  vesselHeight: 1.18,
  /** Physical vessel height in centimetres for volume readouts. */
  physicalHeightCm: 32,
  maxRadius: 0.42,
  minRadius: 0.05,
  /** Wall thickness at base and rim in scene metres (before thinning). */
  wallBase: 0.056,
  wallRim: 0.024,
  minInnerRadius: 0.012,
  pressureMaxKpa: 12,
  rotationMin: 0,
  rotationMax: 110,
  rotationIdeal: 34,
  rotationStiff: 18,
  defaultRotation: 48,
  defaultPressure: 0.65,
  /** Blow inflation rate, 1/s at full pressure and workability. */
  blowRate: 0.82,
  /** Height growth rate while blowing. */
  heightRate: 0.7,
  /** Centring rate on the marver, 1/s at ideal rotation. */
  marverRate: 0.34,
  /** How much wobble low rotation can add per second. */
  wobbleGain: 0.3,
  /** How quickly good rotation heals wobble, 1/s. */
  wobbleHeal: 0.2,
  /** Largest simulation step, seconds. */
  maxDelta: 0.05,
  /** Shape-stage target: fill fraction needed to move on. */
  blowCompleteFill: 0.68,
  /** Neck ratio (neck / belly) required before transferring. */
  finishNeckRatio: 0.72,
  /** Temperature drop per tool pass, degrees. */
  toolCost: {
    block: 13,
    jacks: 15,
    shears: 19,
    paddle: 13,
    marver: 8,
  },
  /** Minimum seconds between held-pointer tool passes. */
  toolRepeatSeconds: 0.24,
  /** Maximum specimens kept in local storage. */
  maxSpecimens: 12,
  /** Maximum shaping strokes counted for scoring. */
  parStrokes: 12,
  storageKey: "furnace-nine:specimens:v1",
  settingsKey: "furnace-nine:settings:v1",
} as const;

export type ToolId = "block" | "jacks" | "shears" | "paddle" | "marver";
export const TOOL_IDS: readonly ToolId[] = ["block", "jacks", "shears", "paddle", "marver"];

export type ColourId = "amber" | "cobalt" | "seagreen";
export const COLOUR_IDS: readonly ColourId[] = ["amber", "cobalt", "seagreen"];

export type FormId = "bottle" | "vase" | "bulbous" | "elongated";
export const FORM_IDS: readonly FormId[] = ["bottle", "vase", "bulbous", "elongated"];

export type StageId =
  | "gather"
  | "centre"
  | "blow"
  | "shape"
  | "reheat"
  | "finish"
  | "anneal"
  | "reveal";

export const STAGE_ORDER: readonly StageId[] = [
  "gather",
  "centre",
  "blow",
  "shape",
  "reheat",
  "finish",
  "anneal",
  "reveal",
];

export const STAGE_META: Record<StageId, { index: number; title: string; verb: string; blurb: string }> = {
  gather: {
    index: 1,
    title: "Gather",
    verb: "Gather glass",
    blurb: "Slide the blowpipe into the melting furnace and collect a glowing gather of molten glass.",
  },
  centre: {
    index: 2,
    title: "Centre",
    verb: "Work on marver",
    blurb: "Hold the gather on the steel marver while the pipe spins. Steady rotation centres the glass.",
  },
  blow: {
    index: 3,
    title: "Blow",
    verb: "Hold to blow",
    blurb: "Push air down the blowpipe while it rotates. Pressure inflates the gather inside its intended form.",
  },
  shape: {
    index: 4,
    title: "Shape",
    verb: "Apply tool",
    blurb: "Pick a tool, point at a height on the vessel and press to shape. Three passes with two tools will do.",
  },
  reheat: {
    index: 5,
    title: "Reheat",
    verb: "Reheat at glory hole",
    blurb: "Cool glass turns stiff. Return the vessel to the glory hole to restore its workability.",
  },
  finish: {
    index: 6,
    title: "Finish",
    verb: "Transfer to lehr",
    blurb: "Narrow the neck with jacks, tidy the opening with shears, then transfer the vessel to the lehr.",
  },
  anneal: {
    index: 7,
    title: "Anneal",
    verb: "Anneal cycle",
    blurb: "Inside the lehr the vessel cools slowly so stress can leave the glass without cracking.",
  },
  reveal: {
    index: 8,
    title: "Reveal",
    verb: "Start a new piece",
    blurb: "Your vessel is on the specimen shelf. Inspect it, export it or start a new piece.",
  },
};
