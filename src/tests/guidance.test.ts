import { describe, expect, it } from "vitest";
import { STAGE_ORDER, type StageId } from "../simulation/constants";
import type { EngineSnapshot } from "../simulation/engine";
import {
  STAGE_STEPS,
  TOOL_LIST,
  COLOUR_LIST,
  formatDate,
  formatTemp,
  formatTime,
  getGuidance,
  stageStatusList,
  tempCss,
  workabilityTone,
} from "../ui/meta";

function makeHud(overrides: Partial<EngineSnapshot> = {}): EngineSnapshot {
  return {
    mode: "guided",
    stage: "gather",
    phase: "empty",
    temperature: 26,
    workability: 0,
    pressure: 0,
    pressureKpa: 0,
    targetPressure: 0.65,
    rotation: 48,
    form: "bottle",
    colour: "amber",
    fill: 0,
    heightScale: 0.5,
    wobble: 0,
    belly: 0.2,
    neck: 0.2,
    neckRatio: 1,
    strokeCounts: { block: 0, jacks: 0, shears: 0, paddle: 0, marver: 0 },
    strokes: 0,
    shapeStrokes: 0,
    shapeDistinctTools: 0,
    marverProgress: 0,
    centringQuality: 1,
    annealProgress: 0,
    annealFast: false,
    annealEntryTemp: 560,
    annealQuality: 0,
    annealElapsed: 0,
    finishChecks: { neck: false, refined: false, ready: false },
    activityKind: "none",
    activityProgress: 0,
    gatherAmount: 0,
    toolPulse: 0,
    lastTool: null,
    activeToolU: 0.5,
    volumeMl: 0,
    projectedScore: 56,
    projectedGrade: "C",
    formLabel: "Rounded bottle",
    peakTemp: 26,
    simTime: 0,
    reheatCount: 0,
    thermalRisk: false,
    ...overrides,
  };
}

describe("stage metadata", () => {
  it("lists eight guided steps in order with titles", () => {
    expect(STAGE_ORDER).toHaveLength(8);
    expect(STAGE_STEPS.map((s) => s.id)).toEqual([...STAGE_ORDER]);
    expect(STAGE_STEPS.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const step of STAGE_STEPS) expect(step.title.length).toBeGreaterThan(2);
    expect(TOOL_LIST.map((t) => t.id)).toEqual(["block", "jacks", "shears", "paddle", "marver"]);
    expect(COLOUR_LIST).toEqual(["amber", "cobalt", "seagreen"]);
  });

  it("marks past, current and upcoming stages", () => {
    expect(stageStatusList("gather", "empty")).toEqual([
      "active",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
    expect(stageStatusList("shape", "gathered")).toEqual([
      "done",
      "done",
      "done",
      "active",
      "upcoming",
      "upcoming",
      "upcoming",
      "upcoming",
    ]);
    expect(stageStatusList("reveal", "finished")).toEqual([
      "done",
      "done",
      "done",
      "done",
      "done",
      "done",
      "done",
      "active",
    ]);
  });
});

describe("guided guidance", () => {
  it("walks through the eight guided stages with the right actions", () => {
    const gather = getGuidance(makeHud({ stage: "gather" }), "block");
    expect(gather.stepTitle).toBe("Gather");
    expect(gather.actionLabel).toBe("Gather glass");
    expect(gather.hold).toBe(false);

    const gathering = getGuidance(makeHud({ stage: "gather", activityKind: "gather", activityProgress: 0.5 }), "block");
    expect(gathering.actionLabel).toBe("Gathering...");
    expect(gathering.busy).toBe(true);
    expect(gathering.hold).toBe(false);
    expect(gathering.progress).toEqual({ label: "Gather", value: 0.5, text: "50%" });

    const centre = getGuidance(makeHud({ stage: "centre", marverProgress: 0.4 }), "block");
    expect(centre.actionLabel).toBe("Hold to centre");
    expect(centre.hold).toBe(true);
    expect(centre.progress?.text).toBe("40%");
    expect(centre.warn).toBeNull();
    expect(getGuidance(makeHud({ stage: "centre", rotation: 12 }), "block").warn).toMatch(/Rotation is too slow/);

    const blow = getGuidance(makeHud({ stage: "blow", fill: 0.34, workability: 0.8 }), "block");
    expect(blow.actionLabel).toBe("Hold to blow");
    expect(blow.hold).toBe(true);
    expect(blow.progress?.text).toBe("34% of 68% target");
    expect(blow.warn).toBeNull();
    expect(getGuidance(makeHud({ stage: "blow", workability: 0.2 }), "block").warn).toMatch(/going stiff/);
    expect(getGuidance(makeHud({ stage: "blow", workability: 0.8, wobble: 0.5 }), "block").warn).toMatch(/slumping oval/);

    const shape = getGuidance(
      makeHud({ stage: "shape", workability: 0.9, shapeStrokes: 1, shapeDistinctTools: 1 }),
      "jacks",
    );
    expect(shape.actionLabel).toBe("Apply jacks");
    expect(shape.hold).toBe(true);
    expect(shape.progress?.text).toBe("1 of 3 passes · 1 of 2 tools");
    expect(shape.warn).toBeNull();
    expect(getGuidance(makeHud({ stage: "shape", workability: 0.2 }), "block").warn).toMatch(/too stiff/);
    expect(getGuidance(makeHud({ stage: "shape", workability: 0.4 }), "block").warn).toMatch(/firming up/);
    expect(getGuidance(makeHud({ stage: "shape", workability: 0.9 }), "marver").warn).toMatch(/Marver passes count as block/);

    const reheat = getGuidance(makeHud({ stage: "reheat" }), "block");
    expect(reheat.actionLabel).toBe("Reheat at glory hole");
    expect(reheat.hold).toBe(false);
    const reheating = getGuidance(makeHud({ stage: "reheat", activityKind: "reheat", activityProgress: 0.25 }), "block");
    expect(reheating.actionLabel).toBe("Reheating...");
    expect(reheating.busy).toBe(true);
    expect(reheating.progress?.text).toBe("25%");
    const transferring = getGuidance(makeHud({ stage: "reheat", activityKind: "transfer", activityProgress: 0.6 }), "block");
    expect(transferring.actionLabel).toBe("Transferring...");
    expect(transferring.busy).toBe(true);

    const finishStart = getGuidance(makeHud({ stage: "finish", workability: 0.8 }), "block");
    expect(finishStart.instruction).toMatch(/^Narrow the neck/);
    expect(finishStart.actionLabel).toBe("Apply wood block");
    expect(finishStart.hold).toBe(true);
    expect(finishStart.checks?.map((c) => c.ok)).toEqual([false, false]);
    expect(finishStart.warn).toMatch(/Jacks or shears narrow the neck/);
    expect(getGuidance(makeHud({ stage: "finish", workability: 0.8 }), "shears").warn).toBeNull();

    const finishNeck = getGuidance(
      makeHud({
        stage: "finish",
        workability: 0.8,
        finishChecks: { neck: true, refined: false, ready: false },
      }),
      "jacks",
    );
    expect(finishNeck.instruction).toMatch(/The neck is ready/);
    expect(finishNeck.actionLabel).toBe("Apply jacks");
    expect(finishNeck.hold).toBe(true);
    expect(finishNeck.checks?.map((c) => c.ok)).toEqual([true, false]);
    expect(getGuidance(makeHud({ stage: "finish", workability: 0.2 }), "jacks").warn).toMatch(/another reheat/);

    const finishReady = getGuidance(
      makeHud({
        stage: "finish",
        workability: 0.2,
        finishChecks: { neck: true, refined: true, ready: true },
      }),
      "jacks",
    );
    expect(finishReady.instruction).toMatch(/ready\. Send the vessel/);
    expect(finishReady.actionLabel).toBe("Transfer to lehr");
    expect(finishReady.hold).toBe(false);
    expect(finishReady.warn).toBeNull();

    const anneal = getGuidance(makeHud({ stage: "anneal", workability: 0.7 }), "block");
    expect(anneal.actionLabel).toBe("Anneal at 4x speed");
    expect(anneal.hold).toBe(false);
    expect(anneal.progress?.text).toBe("0% · 30 s left");
    expect(anneal.warn).toBeNull();

    const annealFast = getGuidance(
      makeHud({ stage: "anneal", annealFast: true, annealProgress: 0.5, thermalRisk: true }),
      "block",
    );
    expect(annealFast.actionLabel).toBe("Switch to 1x speed");
    expect(annealFast.progress?.text).toBe("50% · 4 s left");
    expect(annealFast.warn).toMatch(/Entered cool/);

    const annealTransfer = getGuidance(
      makeHud({ stage: "anneal", activityKind: "transfer", activityProgress: 0.3 }),
      "block",
    );
    expect(annealTransfer.actionLabel).toBe("Transferring...");
    expect(annealTransfer.busy).toBe(true);
    expect(annealTransfer.progress?.text).toBe("30%");

    const reveal = getGuidance(makeHud({ stage: "reveal", phase: "finished" }), "block");
    expect(reveal.stepTitle).toBe("Reveal");
    expect(reveal.actionLabel).toBe("Start a new piece");
    expect(reveal.instruction).toMatch(/shelf/);
    expect(reveal.hold).toBe(false);
  });

  it("names the selected tool in the shaping action", () => {
    const labels = { block: "wood block", jacks: "jacks", shears: "shears", paddle: "paddle" } as const;
    for (const tool of ["block", "jacks", "shears", "paddle"] as const) {
      expect(getGuidance(makeHud({ stage: "shape", workability: 0.9 }), tool).actionLabel).toBe(`Apply ${labels[tool]}`);
    }
  });
});

describe("free bench guidance", () => {
  it("follows the phase instead of the stage list", () => {
    const idle = getGuidance(makeHud({ mode: "free" }), "block");
    expect(idle.stepTitle).toBe("Free bench");
    expect(idle.actionLabel).toBe("Gather glass");
    expect(idle.busy).toBe(false);

    const gathering = getGuidance(makeHud({ mode: "free", activityKind: "gather", activityProgress: 0.3 }), "block");
    expect(gathering.actionLabel).toBe("Gathering...");
    expect(gathering.busy).toBe(true);
    expect(gathering.progress?.text).toBe("30%");

    const hot = getGuidance(
      makeHud({ mode: "free", phase: "gathered", workability: 0.85, rotation: 48, pressure: 0.4 }),
      "block",
    );
    expect(hot.stepTitle).toBe("Free bench");
    expect(hot.actionLabel).toBe("Hold to blow");
    expect(hot.hold).toBe(true);
    expect(hot.warn).toBeNull();

    expect(getGuidance(makeHud({ mode: "free", phase: "gathered", workability: 0.2 }), "block").warn).toMatch(/stiff/);
    expect(
      getGuidance(makeHud({ mode: "free", phase: "gathered", workability: 0.9, rotation: 18, pressure: 0.3 }), "block").warn,
    ).toMatch(/Low rotation/);
    expect(
      getGuidance(makeHud({ mode: "free", phase: "gathered", workability: 0.9, rotation: 18, pressure: 0 }), "block").warn,
    ).toBeNull();

    const glory = getGuidance(makeHud({ mode: "free", phase: "gathered", activityKind: "reheat", activityProgress: 0.6 }), "block");
    expect(glory.stepTitle).toBe("Glory hole");
    expect(glory.actionLabel).toBe("Reheating...");
    expect(glory.busy).toBe(true);

    const anneal = getGuidance(makeHud({ mode: "free", phase: "annealing", annealProgress: 0.25 }), "block");
    expect(anneal.stepTitle).toBe("Annealing");
    expect(anneal.actionLabel).toBe("Anneal at 4x speed");
    expect(anneal.progress?.text).toBe("25%");
    expect(anneal.progress?.value).toBe(0.25);

    const fast = getGuidance(makeHud({ mode: "free", phase: "annealing", annealFast: true, annealProgress: 0.25 }), "block");
    expect(fast.actionLabel).toBe("Switch to 1x speed");
    expect(fast.progress?.text).toBe("25% · 4x");

    const transfer = getGuidance(
      makeHud({ mode: "free", phase: "annealing", activityKind: "transfer", annealEntryTemp: 300, activityProgress: 0.5 }),
      "block",
    );
    expect(transfer.stepTitle).toBe("Transfer");
    expect(transfer.actionLabel).toBe("Transferring...");
    expect(transfer.busy).toBe(true);
    expect(transfer.warn).toMatch(/entered cool/);

    const done = getGuidance(makeHud({ mode: "free", phase: "finished", stage: "reveal" }), "block");
    expect(done.stepTitle).toBe("Reveal");
    expect(done.actionLabel).toBe("Start a new piece");
  });
});

describe("display helpers", () => {
  it("maps temperatures and workability onto bounded tones", () => {
    expect(tempCss(0)).toBe("var(--temp-cold)");
    expect(tempCss(500)).toBe("var(--temp-warm)");
    expect(tempCss(800)).toBe("var(--temp-hot)");
    expect(tempCss(1100)).toBe("var(--temp-bright)");
    expect(formatTemp(1180.4)).toBe("1180 °C");
    expect(workabilityTone(0.9)).toBe("var(--tone-hot)");
    expect(workabilityTone(0.7)).toBe("var(--tone-warm)");
    expect(workabilityTone(0.4)).toBe("var(--tone-mid)");
    expect(workabilityTone(0.2)).toBe("var(--tone-low)");
    expect(workabilityTone(0)).toBe("var(--tone-cold)");
  });

  it("formats annealing times and dates safely", () => {
    expect(formatTime(-3)).toBe("0:00");
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(65.4)).toBe("1:05");
    expect(formatTime(600)).toBe("10:00");
    expect(formatDate("2026-12-17T21:00:00.000Z").length).toBeGreaterThan(4);
    expect(formatDate("not-a-date")).toBe("");
  });

  it("keeps the guided stage list aligned with the engine stage type", () => {
    const stages: StageId[] = ["gather", "centre", "blow", "shape", "reheat", "finish", "anneal", "reveal"];
    expect(STAGE_STEPS.map((s) => s.id)).toEqual(stages);
  });
});
