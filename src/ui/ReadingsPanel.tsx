import { useHotshop } from "../state/store";
import { formatTemp, tempCss, workabilityText, workabilityTone } from "./meta";

/** Live telemetry: heat, workability, shape, pressure and anneal progress. */
export function ReadingsPanel() {
  const hud = useHotshop((s) => s.hud);
  const fps = useHotshop((s) => s.fps);
  const quality = useHotshop((s) => s.quality);
  const symmetry = Math.max(0, Math.round((1 - hud.wobble) * 100));
  const fillPct = Math.round(hud.fill * 100);
  const tempPct = Math.max(0, Math.min(100, (hud.temperature / 1215) * 100));
  const workPct = Math.round(hud.workability * 100);
  const showAnneal = hud.phase === "annealing" || hud.phase === "finished";

  return (
    <div className="readings" data-testid="readings">
      <div className="reading-hero">
        <div className="reading-temp">
          <span className="reading-dot" style={{ background: tempCss(hud.temperature), boxShadow: `0 0 12px ${tempCss(hud.temperature)}` }} />
          <div>
            <span className="reading-cap">Glass temperature</span>
            <strong className="reading-big" data-testid="temp-value">
              {formatTemp(hud.temperature)}
            </strong>
          </div>
        </div>
        <div className="reading-work">
          <span className="reading-cap">Workability</span>
          <strong className="reading-mid" style={{ color: workabilityTone(hud.workability) }} data-testid="workability-value">
            {workabilityText(hud.workability)}
          </strong>
        </div>
      </div>

      <div className="bar-row">
        <div className="bar">
          <div className="bar-fill heat" style={{ width: `${tempPct}%` }} />
        </div>
        <div className="bar">
          <div className="bar-fill" style={{ width: `${workPct}%`, background: workabilityTone(hud.workability) }} />
        </div>
      </div>

      <dl className="stat-grid">
        <div>
          <dt>Fill</dt>
          <dd data-testid="fill-value">{fillPct}%</dd>
        </div>
        <div>
          <dt>Symmetry</dt>
          <dd data-testid="symmetry-value">{symmetry}%</dd>
        </div>
        <div>
          <dt>Pressure</dt>
          <dd data-testid="pressure-value">{hud.pressureKpa.toFixed(1)} kPa</dd>
        </div>
        <div>
          <dt>Spin</dt>
          <dd>{Math.round(hud.rotation)} rpm</dd>
        </div>
        <div>
          <dt>Neck / belly</dt>
          <dd>{Math.round(hud.neckRatio * 100)}%</dd>
        </div>
        <div>
          <dt>Volume</dt>
          <dd>{hud.volumeMl} ml</dd>
        </div>
      </dl>

      {showAnneal && (
        <div className="anneal-box" data-testid="anneal-box">
          <div className="meter-top">
            <span>Anneal {hud.annealFast ? "(4x)" : "(1x)"}</span>
            <span className="meter-val">{Math.round(hud.annealProgress * 100)}%</span>
          </div>
          <div className="meter-track">
            <div className="meter-fill cool" style={{ width: `${Math.round(hud.annealProgress * 100)}%` }} />
          </div>
          <div className="anneal-meta">
            <span>Entry {Math.round(hud.annealEntryTemp)} °C</span>
            <span>Quality {Math.round(hud.annealQuality * 100)}%</span>
          </div>
        </div>
      )}

      <div className="reading-foot">
        <span>
          Projected{" "}
          <strong data-testid="projected-score">
            {hud.projectedScore} · {hud.projectedGrade}
          </strong>
        </span>
        <span className="reading-meta">
          {hud.strokes} passes · {hud.formLabel}
        </span>
      </div>
      <div className="reading-foot subtle">
        <span>
          {fps} fps · {quality} detail
        </span>
        <span>
          <span className="live-dot" aria-hidden="true" /> live simulation
        </span>
      </div>
    </div>
  );
}
