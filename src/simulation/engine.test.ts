import { describe, expect, it } from "vitest";
import { FORM_BLUEPRINTS, cloneRadii, fillFraction, neckRatio } from "../geometry/vesselProfile";
import { SIM } from "./constants";
import { CraftEngine, type EngineEvent, type FrameInputs } from "./engine";
import { workabilityFromTemp } from "./temperature";

const DT = 1 / 30;
const idle: FrameInputs = {
  blowing: false,
  marvering: false,
  pointerHeld: false,
  tool: "jacks",
  pointerU: 0.62,
  running: true,
};

function step(engine: CraftEngine, seconds: number, overrides: Partial<FrameInputs> = {}): EngineEvent[] {
  const events: EngineEvent[] = [];
  const frames = Math.max(1, Math.round(seconds / DT));
  for (let i = 0; i < frames; i++) {
    engine.update(DT, { ...idle, ...overrides });
    events.push(...engine.drainEvents());
  }
  return events;
}

function gatherAndCentre(engine: CraftEngine): void {
  expect(engine.startGather()).toBe(true);
  step(engine, SIM.gatherDuration + 0.2);
  expect(engine.phase).toBe("gathered");
  expect(engine.stage).toBe("centre");
  step(engine, 4.5, { marvering: true });
  expect(engine.stage).toBe("blow");
  expect(engine.marverProgress).toBe(1);
}

describe("craft engine: guided sequence", () => {
  it("runs gather, centre, blow, shape, reheat, finish, anneal and reveal end to end", () => {
    const engine = new CraftEngine();
    engine.setForm("vase");
    engine.setColour("cobalt");
    expect(engine.stage).toBe("gather");
    expect(engine.phase).toBe("empty");

    // Step 1: Gather.
    engine.drainEvents();
    expect(engine.startGather()).toBe(true);
    expect(engine.startGather()).toBe(false); // busy
    const gatherEvents = step(engine, SIM.gatherDuration + 0.3);
    expect(engine.phase).toBe("gathered");
    expect(engine.temperature).toBeGreaterThan(1150);
    expect(engine.temperature).toBeLessThanOrEqual(SIM.maxTemp);
    expect(engine.workability).toBeGreaterThan(0.95);
    expect(engine.gatherAmount).toBe(1);
    expect(gatherEvents.some((e) => e.type === "camera" && e.preset === "furnace")).toBe(true);
    expect(gatherEvents.some((e) => e.type === "stage" && e.stage === "centre")).toBe(true);

    // Tools are refused while the guide is still centring.
    expect(engine.applyTool("jacks", 0.6)).toBe(false);
    expect(engine.startTransfer()).toBe(false);

    // Step 2: Centre on the marver.
    const beforeCentre = cloneRadii(engine.radii);
    step(engine, 4.5, { marvering: true });
    expect(engine.stage).toBe("blow");
    expect(engine.centringQuality).toBeGreaterThan(0.9);
    expect(engine.marverProgress).toBe(1);
    // Marvering smooths the gather profile toward its mean.
    expect(engine.radii[10]!).not.toBe(beforeCentre[10]!);

    // Step 3: Blow. Higher pressure inflates faster and further.
    const probe = new CraftEngine();
    probe.phase = "gathered";
    probe.stage = "blow";
    probe.temperature = SIM.gatherTemp;
    probe.setForm("vase");
    probe.setTargetPressure(0.2);
    step(probe, 1.5, { blowing: true });
    const lowPressureFill = probe.fill;

    engine.setTargetPressure(0.75);
    engine.drainEvents();
    const fillBefore = engine.fill;
    step(engine, 1.2, { blowing: true });
    expect(engine.fill).toBeGreaterThan(fillBefore + 0.1);
    expect(engine.fill).toBeGreaterThan(lowPressureFill);
    const blowEvents = step(engine, 8, { blowing: true });
    expect(engine.stage).toBe("shape");
    expect(engine.fill).toBeGreaterThanOrEqual(SIM.blowCompleteFill);
    expect(engine.heightScale).toBeGreaterThan(0.8);
    expect(blowEvents.some((e) => e.type === "stage" && e.stage === "shape")).toBe(true);
    expect(engine.pressure).toBeGreaterThan(0.5);

    // Step 4: Shape with three passes from two different tools.
    const radiiAtShape = cloneRadii(engine.radii);
    const tempBeforeTools = engine.temperature;
    expect(engine.applyTool("jacks", 0.62)).toBe(true);
    expect(engine.radii[7]!).toBeLessThan(radiiAtShape[7]!);
    expect(engine.stage).toBe("shape");
    step(engine, 0.3);
    expect(engine.applyTool("jacks", 0.62)).toBe(true);
    expect(engine.stage).toBe("shape");
    const shapeEvents = [...engine.applyTool("block", 0.3) ? step(engine, 0.2) : []];
    expect(engine.stage).toBe("reheat");
    expect(engine.counts.jacks).toBe(2);
    expect(engine.counts.block).toBe(1);
    expect(engine.temperature).toBeLessThan(tempBeforeTools - 30);
    expect(shapeEvents.some((e) => e.type === "stage" && e.stage === "reheat")).toBe(true);

    // Step 5: Reheat. The glass is stiff before, flowing after.
    step(engine, 18); // let it cool down while deciding
    expect(engine.temperature).toBeLessThan(820);
    const stiffTemp = engine.temperature;
    expect(engine.startReheat()).toBe(true);
    const reheatEvents = step(engine, SIM.reheatDuration + 0.3);
    expect(engine.stage).toBe("finish");
    expect(engine.temperature).toBeGreaterThan(1180);
    expect(engine.temperature).toBeGreaterThan(stiffTemp + 300);
    expect(engine.workability).toBeGreaterThan(0.95);
    expect(engine.reheatCount).toBe(1);
    expect(reheatEvents.some((e) => e.type === "stage" && e.stage === "finish")).toBe(true);

    // Step 6: Finish. Transfer is blocked until the neck is refined.
    expect(engine.finishChecks.refined).toBe(false);
    expect(engine.finishChecks.neck).toBe(true);
    expect(engine.startTransfer()).toBe(false);
    const radiiBeforeFinish = cloneRadii(engine.radii);
    expect(engine.applyTool("shears", 0.82)).toBe(true);
    expect(engine.radii[8]!).toBeLessThan(radiiBeforeFinish[8]!);
    expect(engine.finishChecks.ready).toBe(true);
    engine.drainEvents();
    expect(engine.startTransfer()).toBe(true);
    const transferEvents = step(engine, SIM.transferDuration + 0.3);
    expect(engine.phase).toBe("annealing");
    expect(engine.stage).toBe("anneal");
    expect(engine.annealEntryTemp).toBeGreaterThan(1050);
    expect(engine.annealQuality).toBe(1);
    expect(transferEvents.some((e) => e.type === "camera" && e.preset === "lehr")).toBe(true);

    // Step 7: Anneal (sped up x4 so the test stays quick).
    engine.setAnnealFast(true);
    const radiiAtAnneal = cloneRadii(engine.radii);
    engine.drainEvents();
    const annealEvents = step(engine, SIM.annealDuration / SIM.annealFastFactor + 0.5);
    expect(engine.phase).toBe("finished");
    expect(engine.stage).toBe("reveal");
    expect(engine.annealProgress).toBe(1);
    expect(engine.temperature).toBeLessThan(40);
    const complete = annealEvents.find((e) => e.type === "annealComplete");
    expect(complete).toBeDefined();
    if (complete && complete.type === "annealComplete") {
      const sp = complete.specimen;
      expect(sp.radii).toEqual(radiiAtAnneal);
      expect(sp.colour).toBe("cobalt");
      expect(sp.intendedForm).toBe("vase");
      expect(sp.annealQuality).toBe(1);
      expect(sp.score).toBeGreaterThan(70);
      expect(sp.source).toBe("local");
      expect(sp.name).toContain("Cobalt");
      expect(sp.volumeMl).toBeGreaterThan(100);
    }
    expect(annealEvents.some((e) => e.type === "camera" && e.preset === "gallery")).toBe(true);

    // The piece stays on the pipe afterwards; nothing changes its colour now.
    engine.setColour("amber");
    expect(engine.colour).toBe("cobalt");
    expect(engine.applyTool("jacks", 0.5)).toBe(false);
  });

  it("marks the piece finished once the pipe is clean and keeps the serial counter", () => {
    const engine = new CraftEngine();
    engine.setMode("free");
    gatherAndCentreFree(engine);
    engine.setAnnealFast(true);
    expect(engine.startTransfer()).toBe(true);
    step(engine, SIM.transferDuration + 0.2);
    step(engine, SIM.annealDuration / SIM.annealFastFactor + 0.4);
    expect(engine.phase).toBe("finished");
    expect(engine.serial).toBe(1);
    // Gather a second piece in free mode.
    expect(engine.startGather()).toBe(true);
    step(engine, SIM.gatherDuration + 0.2);
    expect(engine.phase).toBe("gathered");
    expect(engine.counts.jacks).toBe(0);
    expect(engine.annealProgress).toBe(0);
  });
});

function gatherAndCentreFree(engine: CraftEngine): void {
  expect(engine.startGather()).toBe(true);
  step(engine, SIM.gatherDuration + 0.2);
  expect(engine.phase).toBe("gathered");
}

describe("craft engine: stiffness, rotation and pressure rules", () => {
  it("stiff glass resists tools and blowing, and reheating restores workability", () => {
    const engine = new CraftEngine();
    engine.phase = "gathered";
    engine.stage = "shape";
    engine.temperature = 640;
    engine.radii = cloneRadii(FORM_BLUEPRINTS.bottle.radii);
    engine.heightScale = 0.94;
    const before = cloneRadii(engine.radii);
    engine.drainEvents();
    expect(engine.applyTool("jacks", 0.6)).toBe(false);
    expect(engine.radii).toEqual(before);
    const toasts = engine.drainEvents().filter((e) => e.type === "toast").map((e) => (e.type === "toast" ? e.message : ""));
    expect(toasts.join(" ")).toMatch(/Reheat/);

    // Blowing at 640 C barely moves the profile.
    const fillBefore = engine.fill;
    step(engine, 1, { blowing: true });
    expect(engine.fill - fillBefore).toBeLessThan(0.05);

    // Reheat and try again.
    expect(engine.startReheat()).toBe(true);
    step(engine, SIM.reheatDuration + 0.2);
    expect(engine.workability).toBeGreaterThan(0.95);
    expect(engine.applyTool("jacks", 0.6)).toBe(true);
  });

  it("low rotation adds wobble and fast rotation heals it", () => {
    const engine = new CraftEngine();
    engine.phase = "gathered";
    engine.stage = "blow";
    engine.temperature = SIM.gatherTemp;
    engine.setRotation(2);
    step(engine, 3, { blowing: true });
    const wobbleSlow = engine.wobble;
    expect(wobbleSlow).toBeGreaterThan(0.15);
    engine.setRotation(70);
    step(engine, 3, { blowing: false });
    expect(engine.wobble).toBeLessThan(wobbleSlow * 0.6);
  });

  it("centring is slower when the pipe spins too slowly", () => {
    const fast = new CraftEngine();
    const slow = new CraftEngine();
    for (const e of [fast, slow]) {
      e.phase = "gathered";
      e.stage = "centre";
      e.temperature = SIM.gatherTemp;
    }
    fast.setRotation(50);
    slow.setRotation(4);
    step(fast, 1.5, { marvering: true });
    step(slow, 1.5, { marvering: true });
    expect(fast.marverProgress).toBeGreaterThan(0.3);
    expect(slow.marverProgress).toBeLessThan(fast.marverProgress * 0.3);
  });

  it("clamps huge frame deltas so a background tab cannot jump the simulation", () => {
    const engine = new CraftEngine();
    engine.phase = "gathered";
    engine.stage = "blow";
    engine.temperature = SIM.gatherTemp;
    engine.update(12, { ...idle, blowing: true });
    // Only maxDelta (0.05 s) of simulation happened.
    expect(engine.simTime).toBeCloseTo(SIM.maxDelta, 5);
    expect(engine.fill).toBeLessThan(0.1);
  });

  it("pauses cleanly when running is false", () => {
    const engine = new CraftEngine();
    engine.phase = "gathered";
    engine.temperature = 1000;
    const t = engine.temperature;
    const time = engine.simTime;
    step(engine, 1, { running: false, blowing: true });
    expect(engine.temperature).toBe(t);
    expect(engine.simTime).toBe(time);
  });

  it("free mode allows any tool at any time once glass is on the pipe", () => {
    const engine = new CraftEngine();
    engine.setMode("free");
    engine.drainEvents();
    expect(engine.startGather()).toBe(true);
    step(engine, SIM.gatherDuration + 0.2);
    expect(engine.stage).toBe("gather"); // guide does not advance in free mode
    expect(engine.applyTool("paddle", 0.3)).toBe(true);
    expect(engine.applyTool("marver", 0.5)).toBe(true);
    expect(engine.finishChecks.ready).toBe(true);
    expect(engine.startTransfer()).toBe(true);
    step(engine, SIM.transferDuration + 0.2);
    expect(engine.phase).toBe("annealing");
    engine.setAnnealFast(true);
    step(engine, SIM.annealDuration / SIM.annealFastFactor + 0.4);
    expect(engine.phase).toBe("finished");
    expect(engine.stage).toBe("gather");
  });

  it("a cold transfer lowers anneal quality and flags thermal risk", () => {
    const engine = new CraftEngine();
    engine.setMode("free");
    engine.phase = "gathered";
    engine.temperature = 300;
    engine.radii = cloneRadii(FORM_BLUEPRINTS.bottle.radii);
    engine.heightScale = 0.94;
    expect(engine.startTransfer()).toBe(true);
    step(engine, SIM.transferDuration + 0.2);
    expect(engine.phase).toBe("annealing");
    expect(engine.annealQuality).toBeLessThan(0.5);
    expect(engine.snapshot().thermalRisk).toBe(true);
    expect(neckRatio(engine.radii)).toBeLessThan(0.5);
    expect(fillFraction(engine.radii, "bottle")).toBeGreaterThan(0.95);
  });

  it("resetPiece clears the pipe and returns to the gather step", () => {
    const engine = new CraftEngine();
    gatherAndCentre(engine);
    engine.setForm("elongated");
    engine.drainEvents();
    engine.resetPiece();
    expect(engine.phase).toBe("empty");
    expect(engine.stage).toBe("gather");
    expect(engine.temperature).toBeCloseTo(SIM.ambientTemp, 3);
    expect(engine.counts.jacks).toBe(0);
    expect(engine.marverProgress).toBe(0);
    expect(engine.drainEvents().some((e) => e.type === "reset")).toBe(true);
  });

  it("switching from free back to guided resumes at a sensible stage", () => {
    const engine = new CraftEngine();
    engine.setMode("free");
    engine.phase = "gathered";
    engine.marverProgress = 1;
    engine.heightScale = 0.9;
    engine.radii = cloneRadii(FORM_BLUEPRINTS.bottle.radii);
    engine.setMode("guided");
    expect(engine.stage).toBe("shape");
  });
});
