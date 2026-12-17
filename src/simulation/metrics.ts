import {
  FORM_BLUEPRINTS,
  bellyRadius,
  classifyForm,
  fillFraction,
  interiorVolumeMl,
  neckRatio,
  neckRadius,
  profileSmoothness,
} from "../geometry/vesselProfile";
import { SIM, TOOL_IDS, type ColourId, type FormId, type ToolId } from "./constants";
import { clamp01, round } from "./math";

export type ToolCounts = Record<ToolId, number>;

export interface CraftMetrics {
  fill: number;
  neckRatio: number;
  symmetry: number;
  smoothness: number;
  form: FormId | "freeform";
  formLabel: string;
  volumeMl: number;
  belly: number;
  neck: number;
  heightCm: number;
  diameterCm: number;
  score: number;
  grade: "S" | "A" | "B" | "C";
  strokes: number;
  distinctTools: number;
}

export function emptyToolCounts(): ToolCounts {
  return { block: 0, jacks: 0, shears: 0, paddle: 0, marver: 0 };
}

export function totalStrokes(counts: ToolCounts): number {
  let n = 0;
  for (const id of TOOL_IDS) n += counts[id];
  return n;
}

export function distinctToolCount(counts: ToolCounts): number {
  let n = 0;
  for (const id of TOOL_IDS) if (counts[id] > 0) n++;
  return n;
}

export interface ScoreInput {
  radii: readonly number[];
  heightScale: number;
  wobble: number;
  form: FormId;
  counts: ToolCounts;
  annealQuality: number;
}

/**
 * Heuristic craft score, 0..100. It rewards centred, smooth, well-inflated,
 * deliberately shaped glass that was annealed from a healthy entry heat.
 */
export function craftScore(input: ScoreInput): { score: number; grade: "S" | "A" | "B" | "C" } {
  const symmetry = clamp01(1 - input.wobble) * 20;
  const smoothness = profileSmoothness(input.radii) * 15;
  const inflation = fillFraction(input.radii, input.form) * 20;
  const strokes = totalStrokes(input.counts);
  const distinct = distinctToolCount(input.counts);
  const craft = clamp01(strokes / 7) * 11 + clamp01(distinct / 3) * 9;
  const anneal = clamp01(input.annealQuality) * 25;
  const score = Math.round(clamp01((symmetry + smoothness + inflation + craft + anneal) / 100) * 100);
  const grade = score >= 88 ? "S" : score >= 76 ? "A" : score >= 60 ? "B" : "C";
  return { score, grade };
}

export function computeMetrics(
  radii: readonly number[],
  heightScale: number,
  wobble: number,
  form: FormId,
  counts: ToolCounts,
  annealQuality = 1,
): CraftMetrics {
  const cls = classifyForm(radii, heightScale);
  const scored = craftScore({ radii, heightScale, wobble, form, counts, annealQuality });
  const cm = SIM.physicalHeightCm / SIM.vesselHeight;
  return {
    fill: round(fillFraction(radii, form), 3),
    neckRatio: round(neckRatio(radii), 3),
    symmetry: round(clamp01(1 - wobble), 3),
    smoothness: round(profileSmoothness(radii), 3),
    form: cls.form,
    formLabel: cls.label,
    volumeMl: Math.round(interiorVolumeMl(radii, heightScale)),
    belly: round(bellyRadius(radii), 4),
    neck: round(neckRadius(radii), 4),
    heightCm: Math.round(SIM.vesselHeight * heightScale * cm),
    diameterCm: Math.round(bellyRadius(radii) * 2 * cm),
    score: scored.score,
    grade: scored.grade,
    strokes: totalStrokes(counts),
    distinctTools: distinctToolCount(counts),
  };
}

const COLOUR_NAMES: Record<ColourId, string> = {
  amber: "Amber",
  cobalt: "Cobalt",
  seagreen: "Sea-green",
};

export function colourName(colour: ColourId): string {
  return COLOUR_NAMES[colour];
}

export function defaultFormLabel(form: FormId): string {
  return FORM_BLUEPRINTS[form].label;
}
