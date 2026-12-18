import {
  FORM_BLUEPRINTS,
  GATHER_HEIGHT,
  GATHER_RADII,
  K,
  cloneRadii,
  fillFraction,
  neckRatio,
  radiusAtU,
} from "../geometry/vesselProfile";
import { annealEntryLabel, annealQualityFromEntry, annealTemperature, hasThermalStressRisk } from "./annealing";
import {
  SIM,
  STAGE_ORDER,
  TOOL_IDS,
  type ColourId,
  type FormId,
  type StageId,
  type ToolId,
} from "./constants";
import { clamp, clamp01, mean, smoothstep, TAU } from "./math";
import { computeMetrics, emptyToolCounts, type ToolCounts } from "./metrics";
import { applyBlow, applyToolPass, TOO_STIFF_WORKABILITY } from "./shaping";
import { coolTemperature, reheatTemperature, workabilityFromTemp } from "./temperature";
import { makeSpecimen, type Specimen } from "./specimen";

export type GameMode = "guided" | "free";
export type Phase = "empty" | "gathered" | "annealing" | "finished";
export type ActivityKind = "none" | "gather" | "reheat" | "transfer";
export type CameraCue = "overview" | "furnace" | "bench" | "lehr" | "gallery";
export type ToastTone = "info" | "good" | "warn";

export type EngineEvent =
  | { type: "toast"; message: string; tone: ToastTone }
  | { type: "stage"; stage: StageId }
  | { type: "camera"; preset: CameraCue }
  | { type: "annealComplete"; specimen: Specimen }
  | { type: "tool"; tool: ToolId; pointerU: number }
  | { type: "reset" };

export interface FrameInputs {
  blowing: boolean;
  marvering: boolean;
  pointerHeld: boolean;
  tool: ToolId;
  pointerU: number;
  /** When false the simulation clock is paused. */
  running: boolean;
}

export interface FinishChecks {
  refined: boolean;
  neck: boolean;
  ready: boolean;
}

export interface EngineSnapshot {
  mode: GameMode;
  stage: StageId;
  phase: Phase;
  temperature: number;
  workability: number;
  pressure: number;
  pressureKpa: number;
  /** Blow pressure slider target, 0..1. */
  targetPressure: number;
  rotation: number;
  form: FormId;
  colour: ColourId;
  fill: number;
  heightScale: number;
  wobble: number;
  belly: number;
  neck: number;
  neckRatio: number;
  strokeCounts: ToolCounts;
  strokes: number;
  shapeStrokes: number;
  shapeDistinctTools: number;
  marverProgress: number;
  centringQuality: number;
  annealProgress: number;
  annealFast: boolean;
  annealEntryTemp: number;
  annealQuality: number;
  annealElapsed: number;
  finishChecks: FinishChecks;
  activityKind: ActivityKind;
  activityProgress: number;
  gatherAmount: number;
  toolPulse: number;
  lastTool: ToolId | null;
  activeToolU: number;
  volumeMl: number;
  projectedScore: number;
  projectedGrade: string;
  formLabel: string;
  peakTemp: number;
  simTime: number;
  reheatCount: number;
  thermalRisk: boolean;
}

const SHAPE_TOOLS: readonly ToolId[] = ["block", "jacks", "shears", "paddle"];

/**
 * Deterministic craft engine. The class owns all continuous simulation state
 * and is stepped once per rendered frame with a clamped delta. It knows
 * nothing about React or Three.js, which keeps the rules unit-testable.
 */
export class CraftEngine {
  mode: GameMode = "guided";
  stage: StageId = "gather";
  phase: Phase = "empty";

  temperature: number = SIM.ambientTemp;
  radii: number[] = cloneRadii(GATHER_RADII);
  heightScale: number = GATHER_HEIGHT;
  wobble: number = 0;
  pressure: number = 0;
  targetPressure: number = SIM.defaultPressure;
  rotation: number = SIM.defaultRotation;
  angle: number = 0;
  form: FormId = "bottle";
  colour: ColourId = "amber";

  marverProgress: number = 0;
  centringQuality = 1;
  private marverQualityAccum = 0;
  private marverQualityWeight = 0;

  activityKind: ActivityKind = "none";
  activityElapsed = 0;
  activityDuration = 0;
  gatherAmount = 0;

  annealProgress = 0;
  annealFast = false;
  annealEntryTemp = 0;
  annealQuality = 0;
  annealElapsed = 0;

  counts: ToolCounts = emptyToolCounts();
  shapeStrokes = 0;
  private shapeToolMask = 0;
  strokesSinceReheat = 0;
  reheatCount = 0;
  peakTemp: number = SIM.ambientTemp;
  simTime = 0;
  serial = 0;

  toolPulse = 0;
  lastTool: ToolId | null = null;
  activeToolU = 0.5;
  private toolRepeatTimer = 0;
  private marverStrokeTimer = 0;

  events: EngineEvent[] = [];

  // -------------------------------------------------------------------------
  // Configuration setters (discrete UI state)
  // -------------------------------------------------------------------------

  emit(event: EngineEvent): void {
    this.events.push(event);
  }

  drainEvents(): EngineEvent[] {
    if (this.events.length === 0) return [];
    const out = this.events;
    this.events = [];
    return out;
  }

  setMode(mode: GameMode): void {
    this.mode = mode;
    if (mode === "guided") {
      // Re-enter the guide at the stage that matches the current piece.
      if (this.phase === "empty") this.stage = "gather";
      else if (this.phase === "annealing") this.stage = "anneal";
      else if (this.phase === "finished") this.stage = "reveal";
      else if (this.marverProgress < 1 && this.fill < SIM.blowCompleteFill) this.stage = "centre";
      else if (this.fill < SIM.blowCompleteFill) this.stage = "blow";
      else this.stage = "shape";
    }
  }

  setForm(form: FormId): void {
    if (this.phase === "annealing") return;
    this.form = form;
  }

  setColour(colour: ColourId): void {
    // A piece that is already in the lehr or on the shelf keeps its colour.
    if (this.phase === "annealing" || this.phase === "finished") return;
    this.colour = colour;
  }

  setRotation(rpm: number): void {
    this.rotation = clamp(rpm, SIM.rotationMin, SIM.rotationMax);
  }

  setTargetPressure(p: number): void {
    this.targetPressure = clamp01(p);
  }

  setAnnealFast(fast: boolean): void {
    this.annealFast = fast;
  }

  // -------------------------------------------------------------------------
  // Derived readings
  // -------------------------------------------------------------------------

  get workability(): number {
    return workabilityFromTemp(this.temperature);
  }

  get fill(): number {
    return fillFraction(this.radii, this.form);
  }

  get finishChecks(): FinishChecks {
    const refined = this.phase === "gathered" && this.strokesSinceReheat >= 1;
    const neck = this.phase === "gathered" && neckRatio(this.radii) <= SIM.finishNeckRatio;
    return { refined, neck, ready: refined && neck };
  }

  get busy(): boolean {
    return this.activityKind !== "none";
  }

  snapshot(): EngineSnapshot {
    const w = this.workability;
    const quality = this.phase === "annealing" || this.phase === "finished" ? this.annealQuality : 0.85;
    const metrics = computeMetrics(this.radii, this.heightScale, this.wobble, this.form, this.counts, quality);
    const checks = this.finishChecks;
    return {
      mode: this.mode,
      stage: this.stage,
      phase: this.phase,
      temperature: this.temperature,
      workability: w,
      pressure: this.pressure,
      pressureKpa: this.pressure * SIM.pressureMaxKpa,
      targetPressure: this.targetPressure,
      rotation: this.rotation,
      form: this.form,
      colour: this.colour,
      fill: this.fill,
      heightScale: this.heightScale,
      wobble: this.wobble,
      belly: metrics.belly,
      neck: metrics.neck,
      neckRatio: metrics.neckRatio,
      strokeCounts: { ...this.counts },
      strokes: metrics.strokes,
      shapeStrokes: this.shapeStrokes,
      shapeDistinctTools: popcount(this.shapeToolMask),
      marverProgress: this.marverProgress,
      centringQuality: this.centringQuality,
      annealProgress: this.annealProgress,
      annealFast: this.annealFast,
      annealEntryTemp: this.annealEntryTemp,
      annealQuality: this.annealQuality,
      annealElapsed: this.annealElapsed,
      finishChecks: checks,
      activityKind: this.activityKind,
      activityProgress: this.activityDuration > 0 ? clamp01(this.activityElapsed / this.activityDuration) : 0,
      gatherAmount: this.gatherAmount,
      toolPulse: this.toolPulse,
      lastTool: this.lastTool,
      activeToolU: this.activeToolU,
      volumeMl: metrics.volumeMl,
      projectedScore: metrics.score,
      projectedGrade: metrics.grade,
      formLabel: metrics.formLabel,
      peakTemp: this.peakTemp,
      simTime: this.simTime,
      reheatCount: this.reheatCount,
      thermalRisk:
        (this.phase === "annealing" || this.phase === "finished") && hasThermalStressRisk(this.annealEntryTemp),
    };
  }

  // -------------------------------------------------------------------------
  // Discrete actions
  // -------------------------------------------------------------------------

  private setStage(next: StageId, toast?: string): void {
    if (this.stage === next) return;
    this.stage = next;
    this.emit({ type: "stage", stage: next });
    if (toast) this.emit({ type: "toast", message: toast, tone: "good" });
  }

  private reject(message: string): false {
    this.emit({ type: "toast", message, tone: "warn" });
    return false;
  }

  private clearPiece(): void {
    this.radii = cloneRadii(GATHER_RADII);
    this.heightScale = GATHER_HEIGHT;
    this.wobble = 0;
    this.pressure = 0;
    this.marverProgress = 0;
    this.centringQuality = 1;
    this.marverQualityAccum = 0;
    this.marverQualityWeight = 0;
    this.counts = emptyToolCounts();
    this.shapeStrokes = 0;
    this.shapeToolMask = 0;
    this.strokesSinceReheat = 0;
    this.reheatCount = 0;
    this.peakTemp = SIM.ambientTemp;
    this.annealProgress = 0;
    this.annealElapsed = 0;
    this.annealEntryTemp = 0;
    this.annealQuality = 0;
    this.lastTool = null;
    this.activeToolU = 0.5;
    this.toolPulse = 0;
  }

  /** Clear the pipe and start the guide over. The gallery is untouched. */
  resetPiece(): void {
    this.clearPiece();
    this.phase = "empty";
    this.temperature = SIM.ambientTemp;
    this.activityKind = "none";
    this.activityElapsed = 0;
    this.activityDuration = 0;
    this.gatherAmount = 0;
    this.annealFast = false;
    this.stage = "gather";
    this.emit({ type: "reset" });
    this.emit({ type: "stage", stage: "gather" });
    this.emit({ type: "camera", preset: "bench" });
    this.emit({ type: "toast", message: "Fresh pipe ready. Gather glass from the furnace.", tone: "info" });
  }

  startGather(): boolean {
    if (this.busy) return false;
    if (this.phase === "annealing") return this.reject("The lehr is running. Wait for the anneal cycle.");
    if (this.mode === "guided") {
      if (this.stage !== "gather" || this.phase !== "empty") {
        return this.reject("Follow the current step, or switch to free exploration.");
      }
    } else if (this.phase !== "empty") {
      // Free mode: gathering again discards the current piece on the pipe.
      this.clearPiece();
      this.phase = "empty";
    }
    this.activityKind = "gather";
    this.activityElapsed = 0;
    this.activityDuration = SIM.gatherDuration;
    this.gatherAmount = 0;
    this.pressure = 0;
    this.emit({ type: "camera", preset: "furnace" });
    this.emit({ type: "toast", message: "Blowpipe sliding into the melting furnace.", tone: "info" });
    return true;
  }

  startReheat(): boolean {
    if (this.busy) return false;
    if (this.phase !== "gathered") {
      return this.reject("There is no vessel on the pipe to reheat.");
    }
    if (this.mode === "guided" && !["blow", "shape", "finish", "reheat"].includes(this.stage)) {
      if (this.stage === "centre") return this.reject("Finish centring the gather on the marver first.");
      return this.reject("Reheating is available once the gather is centred.");
    }
    this.activityKind = "reheat";
    this.activityElapsed = 0;
    this.activityDuration = SIM.reheatDuration;
    this.pressure = 0;
    this.emit({ type: "camera", preset: "bench" });
    this.emit({ type: "toast", message: "Returning the vessel to the glory hole.", tone: "info" });
    if (this.mode === "guided") this.setStage("reheat");
    return true;
  }

  startTransfer(): boolean {
    if (this.busy) return false;
    if (this.phase !== "gathered") {
      return this.reject("There is no vessel on the pipe to transfer.");
    }
    if (this.mode === "guided" && this.stage !== "finish") {
      return this.reject("Finish shaping and reheating before transferring.");
    }
    const checks = this.finishChecks;
    if (this.mode === "guided" && !checks.ready) {
      return this.reject(
        !checks.neck
          ? "Narrow the neck with jacks or shears before transferring."
          : "Make one finishing pass with a tool, then transfer.",
      );
    }
    this.activityKind = "transfer";
    this.activityElapsed = 0;
    this.activityDuration = SIM.transferDuration;
    this.pressure = 0;
    this.emit({ type: "camera", preset: "lehr" });
    this.emit({ type: "toast", message: "Transferring the vessel into the annealing lehr.", tone: "info" });
    return true;
  }

  private allowTool(tool: ToolId): boolean {
    if (this.busy) {
      return this.reject(
        this.activityKind === "reheat" ? "The vessel is in the glory hole." : "Wait for the pipe to come to rest.",
      );
    }
    if (this.phase !== "gathered") {
      return this.reject(
        this.phase === "annealing" || this.phase === "finished"
          ? "This piece is finished on the pipe."
          : "Gather glass from the furnace first.",
      );
    }
    if (this.mode === "guided") {
      if (this.stage === "centre" && tool !== "marver") {
        return this.reject("Centre the gather on the marver first (hold Space).");
      }
      if (this.stage === "reheat") {
        return this.reject("Take the vessel back to the glory hole to reheat it.");
      }
      if (!["blow", "shape", "finish", "centre"].includes(this.stage)) {
        return this.reject("Gather and centre first.");
      }
      if (this.stage === "centre" && tool === "marver") {
        return this.reject("Hold Space or press and hold Work on marver to centre.");
      }
    }
    return true;
  }

  /** Quiet check used for held-pointer repeat passes so rejections never spam. */
  private canToolNow(tool: ToolId): boolean {
    if (this.busy || this.phase !== "gathered") return false;
    if (this.workability < TOO_STIFF_WORKABILITY) return false;
    if (this.mode === "guided") {
      if (this.stage === "centre") return false;
      if (!["blow", "shape", "finish"].includes(this.stage)) return false;
      if (tool === "marver") return false;
    }
    return true;
  }

  /** Apply one discrete shaping pass with the chosen tool at height u. */
  applyTool(tool: ToolId, pointerU: number, quiet = false): boolean {
    if (quiet) {
      if (!this.canToolNow(tool)) return false;
    } else if (!this.allowTool(tool)) {
      return false;
    }
    const work = this.workability;
    if (work < TOO_STIFF_WORKABILITY) {
      if (quiet) return false;
      return this.reject("Glass is too stiff to shape. Reheat at the glory hole.");
    }
    const outcome = applyToolPass({
      radii: this.radii,
      heightScale: this.heightScale,
      wobble: this.wobble,
      tool,
      pointerU: clamp01(pointerU),
      workability: work,
      rotation: this.rotation,
    });
    if (!outcome.changed) return this.reject(outcome.message);
    this.radii = outcome.radii;
    this.heightScale = outcome.heightScale;
    this.wobble = outcome.wobble;
    this.temperature = clamp(
      this.temperature - SIM.toolCost[tool],
      SIM.ambientTemp,
      SIM.maxTemp,
    );
    this.counts[tool] += 1;
    this.strokesSinceReheat += 1;
    if (tool !== "marver") {
      this.shapeStrokes += 1;
      const idx = SHAPE_TOOLS.indexOf(tool);
      if (idx >= 0) this.shapeToolMask |= 1 << idx;
    } else if (this.mode === "guided" && this.stage === "centre") {
      const rf = this.centringFactor();
      this.marverProgress = clamp01(this.marverProgress + 0.2 * rf * (0.25 + 0.75 * work));
      this.noteMarverQuality(rf);
    }
    this.lastTool = tool;
    this.activeToolU = clamp01(pointerU);
    this.toolPulse = 1;
    this.toolRepeatTimer = SIM.toolRepeatSeconds;
    this.emit({ type: "tool", tool, pointerU: clamp01(pointerU) });
    this.afterCraftChange();
    return true;
  }

  private centringFactor(): number {
    const spin = smoothstep(8, 26, this.rotation);
    const fast = this.rotation > 92 ? 0.9 : 1;
    return spin * fast;
  }

  private noteMarverQuality(rf: number): void {
    this.marverQualityWeight += 1;
    this.marverQualityAccum += rf;
    this.centringQuality = clamp01(this.marverQualityAccum / Math.max(1, this.marverQualityWeight));
  }

  private afterCraftChange(): void {
    if (this.mode !== "guided") return;
    if (this.stage === "centre" && this.marverProgress >= 1) {
      this.centringQuality = clamp01(this.centringQuality);
      this.setStage("blow", "Gather centred. Apply pressure to blow the vessel.");
    } else if (this.stage === "blow" && this.fill >= SIM.blowCompleteFill) {
      this.shapeStrokes = 0;
      this.shapeToolMask = 0;
      this.setStage("shape", "Form inflated. Shape it with three passes of two tools.");
    } else if (
      this.stage === "shape" &&
      this.shapeStrokes >= 3 &&
      popcount(this.shapeToolMask) >= 2
    ) {
      this.setStage("reheat", "Shaped. Reheat at the glory hole before finishing.");
    }
  }

  // -------------------------------------------------------------------------
  // Continuous step
  // -------------------------------------------------------------------------

  finishAnneal(): void {
    this.phase = "finished";
    this.annealProgress = 1;
    this.annealElapsed = SIM.annealDuration;
    this.temperature = SIM.ambientTemp + 2;
    this.serial += 1;
    const specimen = makeSpecimen({
      radii: this.radii,
      heightScale: this.heightScale,
      wobble: this.wobble,
      colour: this.colour,
      intendedForm: this.form,
      counts: this.counts,
      annealQuality: this.annealQuality,
      peakTemp: this.peakTemp,
      entryTemp: this.annealEntryTemp,
      cycleSeconds: SIM.annealDuration,
      index: this.serial,
      source: "local",
    });
    this.emit({ type: "annealComplete", specimen });
    if (this.mode === "guided") {
      this.setStage("reveal", "The vessel is annealed and saved to the specimen shelf.");
    } else {
      this.emit({ type: "toast", message: "Anneal cycle complete. The vessel is on the specimen shelf.", tone: "good" });
    }
    this.emit({ type: "camera", preset: "gallery" });
  }

  private finishActivity(): void {
    const kind = this.activityKind;
    this.activityKind = "none";
    this.activityElapsed = 0;
    this.activityDuration = 0;
    if (kind === "gather") {
      this.phase = "gathered";
      this.gatherAmount = 1;
      this.temperature = SIM.gatherTemp;
      this.peakTemp = Math.max(this.peakTemp, this.temperature);
      this.radii = cloneRadii(GATHER_RADII);
      this.heightScale = GATHER_HEIGHT;
      this.wobble = 0;
      this.marverProgress = 0;
      this.centringQuality = 1;
      this.marverQualityAccum = 0;
      this.marverQualityWeight = 0;
      this.marverStrokeTimer = 0;
      // Bring the camera back from the furnace mouth to the shaping bench so
      // the fresh gather and the marver are both in view.
      this.emit({ type: "camera", preset: "bench" });
      if (this.mode === "guided") {
        this.setStage("centre", "Gather collected at 1180 °C. Work it on the marver to centre.");
      } else {
        this.emit({ type: "toast", message: "Gather collected at 1180 °C.", tone: "good" });
      }
    } else if (kind === "reheat") {
      this.temperature = Math.max(this.temperature, SIM.maxTemp - 15);
      this.peakTemp = Math.max(this.peakTemp, this.temperature);
      this.reheatCount += 1;
      this.strokesSinceReheat = 0;
      this.emit({ type: "toast", message: "Reheat complete. The glass is flowing again.", tone: "good" });
      if (this.mode === "guided" && this.stage === "reheat") {
        this.setStage("finish", "Glass is hot. Refine the neck and opening, then transfer.");
      }
    } else if (kind === "transfer") {
      this.phase = "annealing";
      this.annealProgress = 0;
      this.annealElapsed = 0;
      this.annealEntryTemp = this.temperature;
      this.annealQuality = annealQualityFromEntry(this.temperature);
      this.pressure = 0;
      const entryNote = annealEntryLabel(this.temperature);
      if (hasThermalStressRisk(this.temperature)) {
        this.emit({
          type: "toast",
          message: `${entryNote}. A cool entry lowers the anneal quality.`,
          tone: "warn",
        });
      } else {
        this.emit({ type: "toast", message: `Vessel is in the lehr. ${entryNote}.`, tone: "good" });
      }
      if (this.mode === "guided") {
        this.setStage("anneal");
      }
    }
  }

  update(dtRaw: number, input: FrameInputs): void {
    const dt = clamp(dtRaw, 0, SIM.maxDelta);
    if (dt <= 0) return;
    if (!input.running) return;

    this.simTime += dt;
    this.angle = (this.angle + (this.rotation / 60) * TAU * dt) % TAU;
    this.toolPulse = Math.max(0, this.toolPulse - dt * 2.6);

    if (this.activityKind !== "none") {
      this.updateActivity(dt);
      this.peakTemp = Math.max(this.peakTemp, this.temperature);
      return;
    }

    if (this.phase === "annealing") {
      this.annealElapsed += dt * (this.annealFast ? SIM.annealFastFactor : 1);
      this.annealProgress = clamp01(this.annealElapsed / SIM.annealDuration);
      this.temperature = annealTemperature(this.annealEntryTemp, this.annealProgress);
      this.pressure = 0;
      if (this.annealProgress >= 1) this.finishAnneal();
      return;
    }

    if (this.phase === "gathered") {
      const toolTouch = input.pointerHeld || input.marvering;
      const extra = this.pressure * SIM.coolBlow + (toolTouch ? SIM.coolContact : 0);
      this.temperature = coolTemperature(this.temperature, dt, extra);
      this.peakTemp = Math.max(this.peakTemp, this.temperature);

      // Pressure ramps toward the blow pressure while the blower holds.
      const canBlow = this.mode === "free" || ["blow", "shape", "finish"].includes(this.stage);
      const wantBlow = input.blowing && canBlow;
      const target = wantBlow ? this.targetPressure : 0;
      const rate = target > this.pressure ? 5.5 : 7.5;
      const dp = target - this.pressure;
      this.pressure += clamp(dp, -rate * dt, rate * dt);
      this.pressure = clamp01(this.pressure);

      const work = this.workability;
      if (this.pressure > 0.01) {
        const out = applyBlow(this.radii, this.heightScale, this.form, this.pressure, work, dt);
        this.heightScale = out.heightScale;
      }

      // Centring on the marver while the action is held.
      const canMarver = this.mode === "free" || this.stage === "centre";
      if (input.marvering && canMarver) {
        this.applyMarverHold(dt, work);
      }

      // Repeated tool passes while the pointer is held down on the glass.
      if (input.pointerHeld) {
        this.toolRepeatTimer -= dt;
        if (this.toolRepeatTimer <= 0) {
          this.toolRepeatTimer = SIM.toolRepeatSeconds;
          this.applyTool(input.tool, input.pointerU, true);
        }
      } else {
        this.toolRepeatTimer = Math.min(this.toolRepeatTimer, 0.12);
      }

      // Rotation keeps the form symmetrical; slow spinning lets it slump oval.
      const lowRot = this.rotation < SIM.rotationIdeal ? 1 - this.rotation / SIM.rotationIdeal : 0;
      const blowLoad = this.pressure > 0.05 ? 1 : 0.25;
      this.wobble += SIM.wobbleGain * lowRot * blowLoad * dt;
      if (this.rotation >= SIM.rotationIdeal && work > 0.25) {
        this.wobble -= SIM.wobbleHeal * dt;
      }
      this.wobble = clamp01(this.wobble);
    } else {
      this.pressure = Math.max(0, this.pressure - 8 * dt);
      this.temperature = coolTemperature(this.temperature, dt);
    }

    this.afterCraftChange();
  }

  private updateActivity(dt: number): void {
    this.activityElapsed += dt;
    const p = this.activityDuration > 0 ? clamp01(this.activityElapsed / this.activityDuration) : 1;
    if (this.activityKind === "gather") {
      // The gather swells while the pipe tip sits in the molten glass.
      this.gatherAmount = smoothstep(0.26, 0.64, p);
      this.temperature = reheatTemperature(this.temperature, dt);
    } else if (this.activityKind === "reheat") {
      this.temperature = reheatTemperature(this.temperature, dt);
      // The glory hole also heals a little wobble in the glass.
      this.wobble = Math.max(0, this.wobble - 0.05 * dt);
    } else if (this.activityKind === "transfer") {
      this.temperature = coolTemperature(this.temperature, dt, 0.018);
    }
    if (p >= 1) this.finishActivity();
  }

  private applyMarverHold(dt: number, work: number): void {
    const rf = this.centringFactor();
    const gain = dt * (0.25 + 0.75 * work) * rf;
    if (this.mode === "guided") {
      this.marverProgress = clamp01(this.marverProgress + dt * SIM.marverRate * (0.25 + 0.75 * work) * rf);
      this.marverQualityAccum += rf * dt;
      this.marverQualityWeight += dt;
      this.centringQuality = clamp01(this.marverQualityAccum / Math.max(1e-3, this.marverQualityWeight));
    } else {
      // Free mode: the marver is a continuous hand tool.
      this.centringQuality = clamp01(rf);
    }
    const avg = mean(this.radii);
    const k = 1 - Math.exp(-0.9 * gain);
    for (let i = 0; i < K; i++) {
      this.radii[i] = clamp(this.radii[i]! + (avg - this.radii[i]!) * k, SIM.minRadius, SIM.maxRadius);
    }
    if (this.heightScale < 1) this.heightScale = Math.min(1, this.heightScale + 0.1 * gain);
    this.temperature = clamp(this.temperature - 2.2 * dt, SIM.ambientTemp, SIM.maxTemp);
    this.lastTool = "marver";
    this.activeToolU = 0.5;
    this.toolPulse = Math.max(this.toolPulse, 0.7);
    if (this.mode === "guided" && this.stage === "centre" && this.marverProgress >= 1) {
      this.setStage("blow", "Gather centred. Apply pressure to blow the vessel.");
    } else if (this.mode === "free" && rf > 0.1 && work > 0.1) {
      // Count a real marver stroke once per half second of contact in free mode.
      this.marverStrokeTimer -= dt;
      if (this.marverStrokeTimer <= 0) {
        this.marverStrokeTimer = 0.5;
        this.counts.marver += 1;
        this.strokesSinceReheat += 1;
        this.emit({ type: "tool", tool: "marver", pointerU: 0.5 });
      }
    }
  }
}

function popcount(n: number): number {
  let c = 0;
  let v = n;
  while (v > 0) {
    c += v & 1;
    v >>= 1;
  }
  return c;
}

export const STAGES = STAGE_ORDER;
export const TOOLS = TOOL_IDS;

/** Radius of the vessel surface at height u for tool placement in the scene. */
export function surfaceRadiusAt(radii: readonly number[], u: number): number {
  return radiusAtU(radii, u);
}

export function blueprintCount(): number {
  return Object.keys(FORM_BLUEPRINTS).length;
}
