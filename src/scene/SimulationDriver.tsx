import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { audio } from "../audio/audio";
import { fxState, sceneState } from "../effects/fxState";
import { engine, heldInput, useHotshop } from "../state/store";
import { heldPointerSeconds, pointerState } from "../state/pointer";
import { clamp01, smoothstep } from "../simulation/math";
import { LAYOUT } from "./layout";

/** URL override or stored preference pins quality so the FPS monitor never fights it. */
function qualityIsPinned(): boolean {
  try {
    if (new URLSearchParams(window.location.search).has("quality")) return true;
    const raw = localStorage.getItem("furnace-nine:settings:v1");
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { quality?: string };
    return parsed.quality === "high" || parsed.quality === "medium" || parsed.quality === "low";
  } catch {
    return false;
  }
}

/**
 * Frame loop bridge: steps the simulation with a clamped delta, smooths pipe
 * travel and the lehr door, feeds the HUD at 10 Hz, drives audio and watches
 * frame rate to protect weak GPUs.
 */
export function SimulationDriver() {
  const hudTimer = useRef(0);
  const tipInit = useRef(false);
  const fpsFrames = useRef(0);
  const fpsTime = useRef(0);
  const fpsWarmup = useRef(0);
  const fpsPublishTime = useRef(0);
  const fpsPublishFrames = useRef(0);
  const lastNow = useRef<number | null>(null);
  const downgrades = useRef(0);
  const pinned = useRef<boolean | null>(null);
  if (pinned.current === null) pinned.current = qualityIsPinned();

  useFrame((_, delta) => {
    // Simulation runs in stable slices of at most 50 ms. A frame that arrives
    // late, such as a software rasteriser frame around half a second, catches
    // up across several slices so the hotshop stays in real time instead of
    // falling into slow motion. The two second ceiling keeps returning to a
    // stalled tab from replaying a long backlog.
    const frameDt = Math.min(Math.max(delta, 0), 2);
    const dt = Math.min(frameDt, 0.05);
    // Wall-clock time for frame rate reporting and the quality watchdog (capped
    // at one second so returning to a backgrounded tab does not cause a spike).
    const now = performance.now();
    const realDt = lastNow.current === null ? 0 : Math.min(Math.max((now - lastNow.current) / 1000, 0), 1);
    lastNow.current = now;
    const st = useHotshop.getState();
    const paused = st.paused;

    if (!tipInit.current) {
      tipInit.current = true;
      sceneState.tipX = engine.activityKind === "gather" ? LAYOUT.pipe.restTipX + LAYOUT.travel.gatherDx : LAYOUT.pipe.restTipX;
    }

    if (!paused) {
      fxState.time += dt;
      const baseInputs = {
        blowing: heldInput.blowing,
        marvering: heldInput.marvering,
        tool: st.selectedTool,
        pointerU: pointerState.u,
        running: true,
      };
      // A pointer pressed mid-frame only counts for the part of the frame it
      // was actually down, so slow catch-up frames cannot turn a tap into
      // several held tool passes. Unheld slices advance first, then the hold.
      const heldFor = heldInput.pointerHeld
        ? heldPointerSeconds(frameDt, now, heldInput.pointerHeldSince)
        : 0;
      let remaining = frameDt - heldFor;
      while (remaining > 1e-5) {
        const step = Math.min(remaining, 0.05);
        engine.update(step, { ...baseInputs, pointerHeld: false });
        remaining -= step;
      }
      remaining = heldFor;
      while (remaining > 1e-5) {
        const step = Math.min(remaining, 0.05);
        engine.update(step, { ...baseInputs, pointerHeld: true });
        remaining -= step;
      }

      // Smooth pipe slide toward the furnace or glory hole.
      const offset =
        engine.activityKind === "gather"
          ? LAYOUT.travel.gatherDx
          : engine.activityKind === "reheat"
            ? LAYOUT.travel.reheatDx
            : 0;
      const targetTip = LAYOUT.pipe.restTipX + offset;
      const tipK = 1 - Math.exp(-frameDt * 4.4);
      sceneState.tipX += (targetTip - sceneState.tipX) * tipK;

      // Lehr door opens during transfer and stays up while annealing.
      const actProgress = engine.activityDuration > 0 ? clamp01(engine.activityElapsed / engine.activityDuration) : 0;
      const doorTarget =
        engine.activityKind === "transfer"
          ? smoothstep(0, 0.45, actProgress)
          : engine.phase === "annealing"
            ? 1
            : 0;
      const doorK = 1 - Math.exp(-frameDt * 5.2);
      sceneState.lehrDoor += (doorTarget - sceneState.lehrDoor) * doorK;

      // HUD snapshot at 10 Hz keeps React out of the frame loop.
      hudTimer.current += frameDt;
      if (hudTimer.current >= 0.1) {
        hudTimer.current = 0;
        st.syncFromEngine();
      }

      // Publish a smoothed frame rate for the readings panel (twice a second).
      fpsPublishFrames.current += 1;
      fpsPublishTime.current += realDt;
      if (fpsPublishTime.current >= 0.75) {
        const measured = fpsPublishFrames.current / fpsPublishTime.current;
        fpsPublishFrames.current = 0;
        fpsPublishTime.current = 0;
        useHotshop.getState().setFps(Math.round(measured));
      }

      // Frame rate watchdog with at most two downgrades and a warm-up window.
      if (pinned.current === false && downgrades.current < 2) {
        if (fpsWarmup.current <= 4) {
          fpsWarmup.current += realDt;
        } else {
          fpsFrames.current += 1;
          fpsTime.current += realDt;
          if (fpsTime.current >= 2.4) {
            const fps = fpsFrames.current / fpsTime.current;
            fpsFrames.current = 0;
            fpsTime.current = 0;
            const cur = useHotshop.getState().quality;
            if (fps < 23 && cur !== "low") {
              downgrades.current += 1;
              const next = cur === "high" ? "medium" : "low";
              useHotshop.setState({ quality: next });
              useHotshop.getState().pushToast("Lowered graphics quality to keep the hotshop smooth.", "info");
            }
          }
        }
      }
    }

    fxState.dt = paused ? 0 : dt;
    fxState.motion = paused ? 0 : 1;

    audio.sync();
  });

  return null;
}
