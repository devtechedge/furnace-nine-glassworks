import { useEffect, useRef, useState } from "react";
import { audio } from "../audio/audio";
import { SIM } from "../simulation/constants";
import { useHotshop } from "../state/store";
import { CameraBar } from "./CameraBar";
import { ControlPanel } from "./ControlPanel";
import { Icon } from "./icons";
import { TOOL_META, getGuidance, stageStatusList, STAGE_STEPS } from "./meta";
import { PrimaryAction } from "./PrimaryAction";
import { ReadingsPanel } from "./ReadingsPanel";
import { RevealCard } from "./RevealCard";
import { BenchActions } from "./StageTracker";
import { ToolRail } from "./ToolRail";

type SheetTab = "stage" | "tools" | "controls" | "readings";

const TABS: { id: SheetTab; label: string }[] = [
  { id: "stage", label: "Stage" },
  { id: "tools", label: "Tools" },
  { id: "controls", label: "Controls" },
  { id: "readings", label: "Readings" },
];

/**
 * Phone layout: a compact stage strip, a scrollable camera row, and a bottom
 * sheet that keeps the primary action one thumb tap away at all times.
 */
export function MobileHud() {
  const hud = useHotshop((s) => s.hud);
  const selectedTool = useHotshop((s) => s.selectedTool);
  const specimens = useHotshop((s) => s.specimens);
  const latestId = useHotshop((s) => s.latestSpecimenId);
  const resetPiece = useHotshop((s) => s.resetPiece);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<SheetTab>("stage");
  const guidance = getGuidance(hud, selectedTool);
  const guided = hud.mode === "guided";
  const statuses = stageStatusList(hud.stage, hud.phase);
  const stepIndex = STAGE_STEPS.find((s) => s.id === hud.stage)?.index ?? 1;
  const latest = latestId ? specimens.find((s) => s.id === latestId) ?? specimens[0] : specimens[0];
  const showReveal = hud.stage === "reveal" && hud.phase === "finished" && Boolean(latest);
  const wasReveal = useRef(false);

  // When a guided piece finishes, open the sheet on the reveal so the visitor
  // sees the result and the next actions right away.
  useEffect(() => {
    if (showReveal && !wasReveal.current) {
      setOpen(true);
      setTab("stage");
    }
    wasReveal.current = showReveal;
  }, [showReveal]);

  return (
    <>
      <div className="mobile-strip" data-testid="mobile-strip">
        <div className="mobile-strip-top">
          <span className="stage-pill">
            {guided ? `${String(stepIndex).padStart(2, "0")} / 08 · ${guidance.stepTitle}` : "Free bench"}
          </span>
          {guidance.progress && (
            <span className="mobile-progress-val">{guidance.progress.text}</span>
          )}
        </div>
        <p className="mobile-strip-text" data-testid="mobile-guidance">
          {guidance.instruction}
        </p>
        {guidance.progress && (
          <div className="meter-track slim">
            <div
              className="meter-fill"
              style={{ width: `${Math.round(Math.max(0, Math.min(1, guidance.progress.value)) * 100)}%` }}
            />
          </div>
        )}
      </div>

      <div className="mobile-cam">
        <CameraBar variant="strip" />
      </div>

      <section className={`sheet ${open ? "is-open" : ""}`} aria-label="Craft controls" data-testid="mobile-sheet">
        <div className="sheet-head">
          <PrimaryAction showKey={false} />
          <button
            type="button"
            className="sheet-toggle"
            aria-expanded={open}
            aria-label={open ? "Collapse controls" : "Expand controls"}
            data-testid="sheet-toggle"
            onClick={() => {
              audio.unlock();
              setOpen((v) => !v);
            }}
          >
            <Icon name={open ? "chevronDown" : "chevronUp"} size={20} />
          </button>
        </div>

        {open && (
          <div className="sheet-body">
            <div className="sheet-tabs" role="tablist" aria-label="Control sections">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  className={`sheet-tab ${tab === t.id ? "is-active" : ""}`}
                  data-testid={`sheet-tab-${t.id}`}
                  onClick={() => setTab(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="sheet-panel" role="tabpanel">
              {tab === "stage" && (
                <div className="sheet-stage">
                  {guided && (
                    <ol className="stage-dots" aria-label="Stage progress">
                      {STAGE_STEPS.map((step, i) => (
                        <li key={step.id} className={`is-${statuses[i] ?? "upcoming"}`} title={step.title}>
                          <span>{statuses[i] === "done" ? <Icon name="check" size={10} /> : step.index}</span>
                        </li>
                      ))}
                    </ol>
                  )}
                  <p className="guide-text">{guidance.detail}</p>
                  {guidance.checks && (
                    <ul className="checks">
                      {guidance.checks.map((c) => (
                        <li key={c.label} className={c.ok ? "is-ok" : ""}>
                          <span className="check-mark" aria-hidden="true">
                            {c.ok ? <Icon name="check" size={12} /> : <span className="dot" />}
                          </span>
                          <span>{c.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {guidance.warn && (
                    <p className="guide-warn" role="status">
                      <Icon name="info" size={14} /> {guidance.warn}
                    </p>
                  )}
                  {!guided && <BenchActions />}
                  {showReveal && latest && <RevealCard specimen={latest} />}
                  <div className="sheet-row">
                    <button
                      type="button"
                      className="btn sm ghost"
                      onClick={() => {
                        audio.unlock();
                        resetPiece();
                      }}
                      data-testid="mobile-reset"
                    >
                      <Icon name="reset" size={15} /> Fresh piece
                    </button>
                    {hud.phase === "annealing" && hud.activityKind === "none" && (
                      <span className="sheet-note">
                        {Math.ceil(((1 - hud.annealProgress) * SIM.annealDuration) / (hud.annealFast ? SIM.annealFastFactor : 1))} s left
                      </span>
                    )}
                  </div>
                </div>
              )}

              {tab === "tools" && (
                <div className="sheet-tools">
                  <ToolRail variant="grid" />
                  <p className="tool-blurb">
                    <strong>{TOOL_META[selectedTool].name}:</strong> {TOOL_META[selectedTool].blurb}
                  </p>
                </div>
              )}

              {tab === "controls" && <ControlPanel />}
              {tab === "readings" && <ReadingsPanel />}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
