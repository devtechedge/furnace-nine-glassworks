import { audio } from "../audio/audio";
import { useHotshop } from "../state/store";
import { Icon } from "./icons";
import { STAGE_STEPS, getGuidance, stageStatusList } from "./meta";
import { PrimaryAction } from "./PrimaryAction";
import { RevealCard } from "./RevealCard";

/** Quick bench actions for free exploration mode. */
export function BenchActions() {
  const hud = useHotshop((s) => s.hud);
  const startGather = useHotshop((s) => s.startGather);
  const startReheat = useHotshop((s) => s.startReheat);
  const startTransfer = useHotshop((s) => s.startTransfer);
  const toggleAnnealFast = useHotshop((s) => s.toggleAnnealFast);
  const resetPiece = useHotshop((s) => s.resetPiece);
  const busy = hud.activityKind !== "none";
  const onPipe = hud.phase === "gathered";
  const annealing = hud.phase === "annealing";

  const act = (fn: () => void) => () => {
    audio.unlock();
    fn();
  };

  return (
    <div className="bench-actions" role="group" aria-label="Bench actions">
      <button
        type="button"
        className="btn sm"
        onClick={act(startGather)}
        disabled={busy || annealing || hud.phase === "finished"}
        data-testid="free-gather"
      >
        Gather
      </button>
      <button
        type="button"
        className="btn sm"
        onClick={act(startReheat)}
        disabled={busy || !onPipe}
        data-testid="free-reheat"
      >
        Reheat
      </button>
      <button
        type="button"
        className="btn sm"
        onClick={act(startTransfer)}
        disabled={busy || !onPipe}
        data-testid="free-transfer"
      >
        Transfer
      </button>
      {annealing && (
        <button type="button" className="btn sm" onClick={act(toggleAnnealFast)} data-testid="free-anneal-speed">
          {hud.annealFast ? "1x speed" : "4x speed"}
        </button>
      )}
      {hud.phase === "finished" && (
        <button type="button" className="btn sm" onClick={act(resetPiece)} data-testid="free-reset">
          New piece
        </button>
      )}
    </div>
  );
}

/** Desktop left column: the eight stage guide plus the live instruction card. */
export function StageTracker() {
  const hud = useHotshop((s) => s.hud);
  const selectedTool = useHotshop((s) => s.selectedTool);
  const specimens = useHotshop((s) => s.specimens);
  const latestId = useHotshop((s) => s.latestSpecimenId);
  const guidance = getGuidance(hud, selectedTool);
  const guided = hud.mode === "guided";
  const statuses = stageStatusList(hud.stage, hud.phase);
  const latest = latestId ? specimens.find((s) => s.id === latestId) ?? specimens[0] : specimens[0];
  // Guided pieces finish at the reveal stage; the free bench can finish a vessel too.
  const showReveal = hud.phase === "finished" && latest;

  return (
    <div className="stack">
      <section className="card stage-card" aria-label="Shift stage" data-testid="stage-card">
        {guided ? (
          <>
            <div className="card-head">
              <p className="eyebrow">Guided shift</p>
              <span className="stage-count" data-testid="stage-count">
                {String(STAGE_STEPS.find((s) => s.id === hud.stage)?.index ?? 1).padStart(2, "0")} / 08
              </span>
            </div>
            <ol className="stage-list">
              {STAGE_STEPS.map((step, i) => {
                const status = statuses[i] ?? "upcoming";
                return (
                  <li
                    key={step.id}
                    className={`stage-item is-${status}`}
                    data-testid={`stage-${step.id}`}
                    data-status={status}
                    aria-current={status === "active" ? "step" : undefined}
                  >
                    <span className="stage-dot" aria-hidden="true">
                      {status === "done" ? <Icon name="check" size={11} /> : String(step.index).padStart(2, "0")}
                    </span>
                    <span className="stage-name">{step.title}</span>
                  </li>
                );
              })}
            </ol>
          </>
        ) : (
          <div className="card-head">
            <p className="eyebrow">Free bench</p>
            <span className="stage-count">Open</span>
          </div>
        )}

        <div className="guide">
          <h2 className="guide-title" data-testid="guidance-title">
            {guidance.stepTitle}
          </h2>
          <p className="guide-text" data-testid="guidance-text">
            {guidance.instruction}
          </p>

          {guidance.progress && (
            <div className="meter" data-testid="guide-progress">
              <div className="meter-top">
                <span>{guidance.progress.label}</span>
                <span className="meter-val">{guidance.progress.text}</span>
              </div>
              <div className="meter-track" role="progressbar" aria-label={guidance.progress.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(guidance.progress.value * 100)}>
                <div className="meter-fill" style={{ width: `${Math.round(Math.max(0, Math.min(1, guidance.progress.value)) * 100)}%` }} />
              </div>
            </div>
          )}

          {guidance.checks && (
            <ul className="checks">
              {guidance.checks.map((c) => (
                <li key={c.label} className={c.ok ? "is-ok" : ""}>
                  <span className="check-mark" aria-hidden="true">
                    {c.ok ? <Icon name="check" size={12} /> : <span className="dot" />}
                  </span>
                  <span>{c.label}</span>
                  <span className="sr-only">{c.ok ? "done" : "not yet"}</span>
                </li>
              ))}
            </ul>
          )}

          {guidance.warn && (
            <p className="guide-warn" role="status" data-testid="guide-warn">
              <Icon name="info" size={14} /> {guidance.warn}
            </p>
          )}
        </div>

        <PrimaryAction />
        {guided && hud.stage === "shape" && (
          <p className="guide-foot">
            Click the vessel to shape at that height, or hold the button to repeat passes at the aim marker.
          </p>
        )}
        {!guided && (
          <p className="guide-foot">
            Holding Space blows when glass is on the pipe. Click the vessel to apply the selected tool.
          </p>
        )}
      </section>

      {!guided && (
        <section className="card" aria-label="Bench actions">
          <div className="card-head">
            <p className="eyebrow">Bench actions</p>
          </div>
          <BenchActions />
        </section>
      )}

      {showReveal && latest && <RevealCard specimen={latest} />}
    </div>
  );
}
