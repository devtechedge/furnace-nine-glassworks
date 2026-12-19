import { FORM_BLUEPRINTS } from "../geometry/vesselProfile";
import {
  COLOUR_IDS,
  FORM_IDS,
  SIM,
  STAGE_META,
  STAGE_ORDER,
  TOOL_IDS,
  type ColourId,
  type FormId,
  type ToolId,
} from "../simulation/constants";
import type { EngineSnapshot } from "../simulation/engine";
import { workabilityLabel } from "../simulation/temperature";
import { GLASS_TINTS } from "../materials/materials";
import type { IconName } from "./icons";

export const TOOL_ICONS: Record<ToolId, IconName> = {
  block: "block",
  jacks: "jacks",
  shears: "shears",
  paddle: "paddle",
  marver: "marver",
};

export interface ToolMeta {
  id: ToolId;
  name: string;
  key: string;
  blurb: string;
  effect: string;
}

export const TOOL_META: Record<ToolId, ToolMeta> = {
  block: {
    id: "block",
    name: "Wood block",
    key: "1",
    blurb: "A soaked wooden cup that rounds and smooths the belly.",
    effect: "Rounds belly · cools 13 °C",
  },
  jacks: {
    id: "jacks",
    name: "Jacks",
    key: "2",
    blurb: "Steel jaws that pinch a narrower neck and draw the shoulder up.",
    effect: "Narrows neck · cools 15 °C",
  },
  shears: {
    id: "shears",
    name: "Shears",
    key: "3",
    blurb: "Twin blades that trim the lip and tidy the opening.",
    effect: "Trims rim · cools 19 °C",
  },
  paddle: {
    id: "paddle",
    name: "Paddle",
    key: "4",
    blurb: "A flat wooden blade that widens and flattens one band.",
    effect: "Widens band · cools 13 °C",
  },
  marver: {
    id: "marver",
    name: "Marver",
    key: "5",
    blurb: "The steel plate on the bench. It centres the gather and sets the base.",
    effect: "Centres gather · cools 8 °C",
  },
};

export const TOOL_LIST: readonly ToolMeta[] = TOOL_IDS.map((id) => TOOL_META[id]);

export const COLOUR_META: Record<ColourId, { name: string; note: string; css: string }> = {
  amber: { name: "Amber", note: "Iron-sulphur honey", css: GLASS_TINTS.amber.css },
  cobalt: { name: "Cobalt", note: "Deep midnight blue", css: GLASS_TINTS.cobalt.css },
  seagreen: { name: "Sea green", note: "Sea-glass teal", css: GLASS_TINTS.seagreen.css },
};

export const COLOUR_LIST: readonly ColourId[] = COLOUR_IDS;
export const FORM_LIST: readonly FormId[] = FORM_IDS;

export interface StageStep {
  id: (typeof STAGE_ORDER)[number];
  index: number;
  title: string;
}

export const STAGE_STEPS: readonly StageStep[] = STAGE_ORDER.map((id) => ({
  id,
  index: STAGE_META[id].index,
  title: STAGE_META[id].title,
}));

export type StageStatus = "done" | "active" | "upcoming";

export function stageStatusList(current: EngineSnapshot["stage"], phase: EngineSnapshot["phase"]): StageStatus[] {
  const idx = STAGE_ORDER.indexOf(current);
  return STAGE_ORDER.map((id, i) => {
    if (phase === "finished" && id === "reveal") return "active";
    if (i < idx) return "done";
    if (i === idx) return "active";
    return "upcoming";
  });
}

export interface GuidanceProgress {
  label: string;
  value: number;
  text: string;
}

export interface GuidanceCheck {
  label: string;
  ok: boolean;
}

export interface Guidance {
  stepTitle: string;
  instruction: string;
  detail: string;
  actionLabel: string;
  hold: boolean;
  progress?: GuidanceProgress;
  checks?: GuidanceCheck[];
  warn?: string | null;
  busy?: boolean;
}

/** Convert a temperature in Celsius to a rough blackbody glow colour for UI dots. */
export function tempCss(temp: number): string {
  if (temp < 120) return "var(--temp-cold)";
  if (temp < 360) return "var(--temp-cool)";
  if (temp < 600) return "var(--temp-warm)";
  if (temp < 820) return "var(--temp-hot)";
  if (temp < 1000) return "var(--temp-glow)";
  return "var(--temp-bright)";
}

export function formatTemp(temp: number): string {
  return `${Math.round(temp)} °C`;
}

export function formLabel(form: FormId): string {
  return FORM_BLUEPRINTS[form].label;
}

export function toolLabel(tool: ToolId): string {
  return TOOL_META[tool].name;
}

/**
 * Human guidance for the current stage. The engine owns the rules; this
 * function only translates the live snapshot into the next useful action.
 */
export function getGuidance(hud: EngineSnapshot, selectedTool: ToolId): Guidance {
  const meta = STAGE_META[hud.stage];
  const base = { stepTitle: meta.title, detail: meta.blurb, warn: null as string | null };
  const pct = (v: number) => `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
  const tool = TOOL_META[selectedTool];

  if (hud.mode === "free") {
    switch (hud.phase) {
      case "empty":
        return {
          ...base,
          stepTitle: "Free bench",
          instruction: hud.activityKind === "gather"
            ? "The blowpipe is in the furnace, collecting a gather."
            : "Gather molten glass to begin. Every tool and furnace is open to you.",
          detail: "Free exploration: experiment with pressure, rotation, heat and all five tools.",
          actionLabel: hud.activityKind === "gather" ? "Gathering..." : "Gather glass",
          hold: false,
          busy: hud.activityKind === "gather",
          progress:
            hud.activityKind === "gather"
              ? { label: "Gather", value: hud.activityProgress, text: pct(hud.activityProgress) }
              : undefined,
        };
      case "gathered": {
        if (hud.activityKind === "reheat") {
          return {
            ...base,
            stepTitle: "Glory hole",
            instruction: "The vessel is in the glory hole, soaking up heat.",
            actionLabel: "Reheating...",
            hold: false,
            busy: true,
            progress: { label: "Reheat", value: hud.activityProgress, text: pct(hud.activityProgress) },
          };
        }
        const warn =
          hud.workability < 0.3
            ? "The glass is stiff. Reheat at the glory hole before shaping."
            : hud.rotation < 24 && hud.pressure > 0.05
              ? "Low rotation lets the gather slump oval. Raise spin above 34 rpm."
              : null;
        return {
          ...base,
          stepTitle: "Free bench",
          instruction: "Hold Space or the blow button to blow, apply the selected tool by clicking the vessel, or reheat to keep the glass workable.",
          detail: `Pressure ${hud.pressureKpa.toFixed(1)} kPa · rotation ${Math.round(hud.rotation)} rpm · fill ${pct(hud.fill)}.`,
          actionLabel: "Hold to blow",
          hold: true,
          warn,
        };
      }
      case "annealing":
        if (hud.activityKind === "transfer") {
          return {
            ...base,
            stepTitle: "Transfer",
            instruction: "The vessel is sliding off the blowpipe into the lehr.",
            actionLabel: "Transferring...",
            hold: false,
            busy: true,
            progress: { label: "Transfer", value: hud.activityProgress, text: pct(hud.activityProgress) },
            warn:
              hud.annealEntryTemp > 0 && hud.annealEntryTemp < SIM.annealMinTemp
                ? "The vessel entered cool. A warmer transfer anneals more cleanly."
                : null,
          };
        }
        return {
          ...base,
          stepTitle: "Annealing",
          instruction: "The lehr is cooling the vessel slowly. Stress leaves the glass as it anneals.",
          actionLabel: hud.annealFast ? "Switch to 1x speed" : "Anneal at 4x speed",
          hold: false,
          progress: {
            label: "Annealing",
            value: hud.annealProgress,
            text: `${pct(hud.annealProgress)}${hud.annealFast ? " · 4x" : ""}`,
          },
          warn: null,
        };
      default:
        return {
          ...base,
          stepTitle: "Reveal",
          instruction: "The vessel is annealed and on the specimen shelf.",
          actionLabel: "Start a new piece",
          hold: false,
        };
    }
  }

  // Guided mode
  switch (hud.stage) {
    case "gather":
      if (hud.activityKind === "gather") {
        return {
          ...base,
          instruction: "The blowpipe is inside Furnace Nine. Molten glass is gathering on the tip.",
          actionLabel: "Gathering...",
          hold: false,
          busy: true,
          progress: { label: "Gather", value: hud.activityProgress, text: pct(hud.activityProgress) },
        };
      }
      return {
        ...base,
        instruction: "Slide the blowpipe into Furnace Nine and collect a glowing gather.",
        actionLabel: "Gather glass",
        hold: false,
      };
    case "centre":
      return {
        ...base,
        instruction: "Press and hold to roll the gather on the steel marver while the pipe spins.",
        actionLabel: "Hold to centre",
        hold: true,
        progress: { label: "Centred", value: hud.marverProgress, text: pct(hud.marverProgress) },
        warn: hud.rotation < 24 ? "Rotation is too slow to centre cleanly. Raise spin above 24 rpm." : null,
      };
    case "blow": {
      const target = SIM.blowCompleteFill;
      const value = Math.min(1, hud.fill / target);
      return {
        ...base,
        instruction: "Press and hold to push air into the gather. Release early to keep the walls thick.",
        actionLabel: "Hold to blow",
        hold: true,
        progress: { label: "Inflation", value, text: `${pct(hud.fill)} of ${pct(target)} target` },
        warn:
          hud.workability < 0.3
            ? "The glass is going stiff. A quick reheat will make blowing easier."
            : hud.wobble > 0.35
              ? "The gather is slumping oval. Raise rotation above 34 rpm while you blow."
              : null,
      };
    }
    case "shape": {
      let warn: string | null = null;
      if (hud.workability < 0.32) warn = "The glass is too stiff to shape well. Reheat at the glory hole.";
      else if (hud.workability < 0.5) warn = "The glass is firming up. Finish the passes or reheat soon.";
      else if (selectedTool === "marver") warn = "Marver passes count as block passes here. Pick block, jacks, shears or paddle.";
      return {
        ...base,
        instruction: "Pick a tool, aim at the vessel and press. Three passes with two different tools shape the form.",
        actionLabel: `Apply ${tool.name.toLowerCase()}`,
        hold: true,
        progress: {
          label: "Shaping",
          value: Math.min(1, hud.shapeStrokes / 3),
          text: `${hud.shapeStrokes} of 3 passes · ${hud.shapeDistinctTools} of 2 tools`,
        },
        warn,
      };
    }
    case "reheat":
      if (hud.activityKind === "reheat") {
        return {
          ...base,
          instruction: "The vessel is inside the glory hole, soaking up heat until the glass flows again.",
          actionLabel: "Reheating...",
          hold: false,
          busy: true,
          progress: { label: "Reheat", value: hud.activityProgress, text: pct(hud.activityProgress) },
        };
      }
      if (hud.activityKind === "transfer") {
        return {
          ...base,
          instruction: "The vessel is on its way to the annealing lehr.",
          actionLabel: "Transferring...",
          hold: false,
          busy: true,
          progress: { label: "Transfer", value: hud.activityProgress, text: pct(hud.activityProgress) },
        };
      }
      return {
        ...base,
        instruction: "Return the vessel to the glory hole so the glass softens for the finishing touches.",
        actionLabel: "Reheat at glory hole",
        hold: false,
      };
    case "finish": {
      const { neck, refined, ready } = hud.finishChecks;
      const checks: GuidanceCheck[] = [
        { label: `Neck narrowed (${pct(hud.neckRatio)} of belly, need ${pct(SIM.finishNeckRatio)} or less)`, ok: neck },
        { label: "One finishing pass after reheat", ok: refined },
      ];
      let instruction: string;
      if (!neck) instruction = "Narrow the neck: select the jacks, aim near the top of the vessel and press.";
      else if (!refined) instruction = "The neck is ready. Make one finishing pass with any shaping tool.";
      else instruction = "Neck and finish are ready. Send the vessel to the annealing lehr.";
      const warn =
        !neck && selectedTool !== "jacks" && selectedTool !== "shears"
          ? "Jacks or shears narrow the neck best. Switch tools and aim near the rim."
          : hud.workability < 0.3 && !ready
            ? "The glass is stiff. It may need another reheat before finishing."
            : null;
      return {
        ...base,
        instruction,
        actionLabel: ready ? "Transfer to lehr" : `Apply ${tool.name.toLowerCase()}`,
        hold: !ready,
        checks,
        warn,
      };
    }
    case "anneal":
      if (hud.activityKind === "transfer") {
        return {
          ...base,
          instruction: "The vessel is sliding off the blowpipe into the lehr.",
          actionLabel: "Transferring...",
          hold: false,
          busy: true,
          progress: { label: "Transfer", value: hud.activityProgress, text: pct(hud.activityProgress) },
        };
      }
      return {
        ...base,
        instruction: "The lehr is cooling the vessel slowly so stress can leave the glass without cracking.",
        actionLabel: hud.annealFast ? "Switch to 1x speed" : "Anneal at 4x speed",
        hold: false,
        progress: {
          label: "Annealing",
          value: hud.annealProgress,
          text: `${pct(hud.annealProgress)} · ${Math.max(0, Math.ceil((SIM.annealDuration - hud.annealProgress * SIM.annealDuration) / (hud.annealFast ? SIM.annealFastFactor : 1)))} s left`,
        },
        warn: hud.thermalRisk ? "Entered cool, so the anneal quality will be lower." : null,
      };
    default:
      return {
        ...base,
        instruction: "Your vessel is annealed and saved to the specimen shelf. Inspect it, export it or start again.",
        actionLabel: "Start a new piece",
        hold: false,
      };
  }
}

export function workabilityTone(w: number): string {
  if (w >= 0.82) return "var(--tone-hot)";
  if (w >= 0.6) return "var(--tone-warm)";
  if (w >= 0.36) return "var(--tone-mid)";
  if (w >= 0.14) return "var(--tone-low)";
  return "var(--tone-cold)";
}

export function workabilityText(w: number): string {
  return workabilityLabel(w);
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

export function formatDate(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return "";
  }
}
