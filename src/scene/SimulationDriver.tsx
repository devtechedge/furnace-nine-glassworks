import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { audio } from "../audio/audio";
import { fxState, sceneState } from "../effects/fxState";
import { engine, heldInput, useHotshop } from "../state/store";
import { pointerState } from "../state/pointer";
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
  const downgrades = useRef(0);
  const pinned = useRef<boolean | null>(null);
  if (pinned.current === null) pinned.current = qualityIsPinned();

  useFrame((_, delta) => {
    const dt = Math.min(Math.max(delta, 0), 0.05);
    const st = useHotshop.getState();
    const paused = st.paused;

    if (!tipInit.current) {
      tipInit.current = true;
      sceneState.tipX = engine.activityKind === "gather" ? LAYOUT.pipe.restTipX + LAYOUT.travel.gatherDx : LAYOUT.pipe.restTipX;
    }

    if (!paused) {
      fxState.time += dt;
      engine.update(dt, {
        blowing: heldInput.blowing,
        marvering: heldInput.marvering,
        pointerHeld: heldInput.pointerHeld,
        tool: st.selectedTool,
        pointerU: pointerState.u,
        running: true,
      });

      // Smooth pipe slide toward the furnace or glory hole.
      const offset =
        engine.activityKind === "gather"
          ? LAYOUT.travel.gatherDx
          : engine.activityKind === "reheat"
            ? LAYOUT.travel.reheatDx
            : 0;
      const targetTip = LAYOUT.pipe.restTipX + offset;
      const tipK = 1 - Math.exp(-dt * 4.4);
      sceneState.tipX += (targetTip - sceneState.tipX) * tipK;

      // Lehr door opens during transfer and stays up while annealing.
      const actProgress = engine.activityDuration > 0 ? clamp01(engine.activityElapsed / engine.activityDuration) : 0;
      const doorTarget =
        engine.activityKind === "transfer"
          ? smoothstep(0, 0.45, actProgress)
          : engine.phase === "annealing"
            ? 1
            : 0;
      const doorK = 1 - Math.exp(-dt * 5.2);
      sceneState.lehrDoor += (doorTarget - sceneState.lehrDoor) * doorK;

      // HUD snapshot at 10 Hz keeps React out of the frame loop.
      hudTimer.current += dt;
      if (hudTimer.current >= 0.1) {
        hudTimer.current = 0;
        st.syncFromEngine();
      }

      // Publish a smoothed frame rate for the readings panel (twice a second).
      fpsPublishFrames.current += 1;
      fpsPublishTime.current += dt;
      if (fpsPublishTime.current >= 0.75) {
        const measured = fpsPublishFrames.current / fpsPublishTime.current;
        fpsPublishFrames.current = 0;
        fpsPublishTime.current = 0;
        useHotshop.getState().setFps(Math.round(measured));
      }

      // Frame rate watchdog with at most two downgrades and a warm-up window.
      if (pinned.current === false && downgrades.current < 2 && fpsWarmup.current > 4) {
        fpsFrames.current += 1;
        fpsTime.current += dt;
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
      } else if (pinned.current === false && fpsWarmup.current <= 4) {
        fpsWarmup.current += dt;
      }
    }

    fxState.dt = paused ? 0 : dt;
    fxState.motion = paused ? 0 : 1;

    audio.sync();
  });

  return null;
}
