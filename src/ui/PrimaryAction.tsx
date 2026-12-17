import type { KeyboardEvent, PointerEvent } from "react";
import { audio } from "../audio/audio";
import { useHotshop } from "../state/store";
import { getGuidance } from "./meta";
import { Icon } from "./icons";

/**
 * Context aware primary control. Press and hold (or tap) to perform whatever
 * the current stage calls for; mirrors the Space key and the in-scene actions.
 */
export function PrimaryAction({ className = "", showKey = true }: { className?: string; showKey?: boolean }) {
  const hud = useHotshop((s) => s.hud);
  const selectedTool = useHotshop((s) => s.selectedTool);
  const guidance = getGuidance(hud, selectedTool);

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    audio.unlock();
    useHotshop.getState().pressPrimary();
  };
  const release = () => {
    useHotshop.getState().releasePrimary();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter" && !e.repeat) {
      e.preventDefault();
      audio.unlock();
      useHotshop.getState().pressPrimary();
    }
  };
  const onKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Enter") release();
  };

  return (
    <div className={`primary-wrap ${className}`}>
      <button
        type="button"
        className={`primary-btn ${guidance.hold ? "is-hold" : ""}`}
        data-testid="primary-action"
        data-stage={hud.stage}
        data-hold={guidance.hold ? "true" : "false"}
        aria-label={guidance.actionLabel}
        disabled={guidance.busy}
        onPointerDown={onPointerDown}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={(e) => {
          if (e.buttons > 0) release();
        }}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => e.preventDefault()}
      >
        <span className="primary-glyph" aria-hidden="true">
          <Icon name={hud.stage === "anneal" || hud.stage === "reheat" ? "flame" : "spark"} size={20} />
        </span>
        <span className="primary-label">
          <strong>{guidance.actionLabel}</strong>
          <small>{guidance.hold ? "Press and hold" : guidance.busy ? "In progress" : "Click or press Space"}</small>
        </span>
        {showKey && <kbd className="primary-key">Space</kbd>}
      </button>
    </div>
  );
}
