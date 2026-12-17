import type { ReactNode } from "react";
import { audio } from "../audio/audio";
import { SIM } from "../simulation/constants";
import { useHotshop, type InspectTarget } from "../state/store";
import { Icon } from "./icons";
import { TOOL_ICONS, TOOL_LIST, formatTemp, tempCss, workabilityText, workabilityTone } from "./meta";

interface Stat {
  label: string;
  value: string;
}

const TITLES: Record<InspectTarget, { eyebrow: string; title: string; body: string }> = {
  furnace: {
    eyebrow: "Station 01",
    title: "Furnace Nine · melting tank",
    body: "The furnace holds molten glass at 1180 °C behind a working door. Sliding the blowpipe in collects a gather in about two and a half seconds.",
  },
  gloryhole: {
    eyebrow: "Station 02",
    title: "Glory hole · reheating chamber",
    body: "A gas-fired tunnel that brings stiff glass back to 1215 °C in under three seconds. Reheating heals wobble and lets you keep shaping without cracking.",
  },
  blowpipe: {
    eyebrow: "Station 03",
    title: "Blowpipe and carriage",
    body: "The steel blowpipe rides a wheeled carriage along twin rails. It reaches the furnace, rests over the bench and swings back to the glory hole. Air pressure inflates the gather while steady rotation keeps it round.",
  },
  toolrack: {
    eyebrow: "Station 04",
    title: "Tool wall",
    body: "Five traditional tools hang over the counter. Pick one, aim at the vessel with the pointer and press to shape the glass at that height. Every pass cools the glass a little.",
  },
  vessel: {
    eyebrow: "Work in progress",
    title: "Vessel on the blowpipe",
    body: "The glass changes shape and glow as you work it. Hot glass is bright and fluid; cool glass turns darker, stiffer and glassier. Aim low for the base and high for the neck.",
  },
  lehr: {
    eyebrow: "Station 05",
    title: "Annealing lehr",
    body: "The annealing kiln cools the finished vessel slowly through a controlled cycle so internal stress can leave the glass. A hotter entry gives a cleaner anneal and a higher score.",
  },
  shelf: {
    eyebrow: "Gallery",
    title: "Specimen shelf",
    body: "Every annealed vessel is saved to the shelf and kept in this browser. Older pieces slide along the shelf; the full archive is always available in the specimen gallery.",
  },
};

/** Floating inspection card opened by clicking objects in the 3D scene. */
export function InspectorPanel() {
  const target = useHotshop((s) => s.inspectorTarget);
  const hud = useHotshop((s) => s.hud);
  const selectedTool = useHotshop((s) => s.selectedTool);
  const specimens = useHotshop((s) => s.specimens);
  const exitInspection = useHotshop((s) => s.exitInspection);
  const startGather = useHotshop((s) => s.startGather);
  const startReheat = useHotshop((s) => s.startReheat);
  const applySelectedTool = useHotshop((s) => s.applySelectedTool);
  const toggleAnnealFast = useHotshop((s) => s.toggleAnnealFast);
  const resetPiece = useHotshop((s) => s.resetPiece);
  const setSelectedTool = useHotshop((s) => s.setSelectedTool);
  const setGalleryOpen = useHotshop((s) => s.setGalleryOpen);

  if (!target) return null;
  const meta = TITLES[target];
  const busy = hud.activityKind !== "none";
  const onPipe = hud.phase === "gathered";
  const symmetry = Math.max(0, Math.round((1 - hud.wobble) * 100));

  let stats: Stat[] = [];
  let actions: ReactNode = null;

  const run = (fn: () => void) => () => {
    audio.unlock();
    fn();
  };

  switch (target) {
    case "furnace":
      stats = [
        { label: "Tank", value: "1180 °C" },
        { label: "Gather time", value: `${SIM.gatherDuration.toFixed(1)} s` },
        { label: "Glass on pipe", value: formatTemp(hud.temperature) },
      ];
      actions = (
        <button
          type="button"
          className="btn primary sm"
          disabled={busy || hud.phase === "annealing"}
          onClick={run(startGather)}
          data-testid="inspect-gather"
        >
          <Icon name="flame" size={15} /> Gather glass
        </button>
      );
      break;
    case "gloryhole":
      stats = [
        { label: "Chamber", value: "1215 °C" },
        { label: "Reheat time", value: `${SIM.reheatDuration.toFixed(1)} s` },
        { label: "Vessel", value: formatTemp(hud.temperature) },
        { label: "Workability", value: workabilityText(hud.workability) },
      ];
      actions = (
        <button
          type="button"
          className="btn primary sm"
          disabled={busy || !onPipe}
          onClick={run(startReheat)}
          data-testid="inspect-reheat"
        >
          <Icon name="flame" size={15} /> Reheat at glory hole
        </button>
      );
      break;
    case "blowpipe":
      stats = [
        { label: "Pressure", value: `${hud.pressureKpa.toFixed(1)} kPa` },
        { label: "Target", value: `${Math.round(hud.targetPressure * SIM.pressureMaxKpa * 10) / 10} kPa` },
        { label: "Spin", value: `${Math.round(hud.rotation)} rpm` },
        { label: "Fill", value: `${Math.round(hud.fill * 100)}%` },
      ];
      actions = <p className="inspect-tip">Hold Space to blow. Change pressure and spin with the sliders in the control dock.</p>;
      break;
    case "toolrack":
      stats = [{ label: "Selected", value: TOOL_LIST.find((t) => t.id === selectedTool)?.name ?? "" }];
      actions = (
        <div className="inspect-tools">
          {TOOL_LIST.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className={`inspect-tool ${selectedTool === tool.id ? "is-active" : ""}`}
              onClick={run(() => setSelectedTool(tool.id))}
            >
              <Icon name={TOOL_ICONS[tool.id]} size={17} />
              <span>
                <strong>{tool.name}</strong>
                <small>{tool.blurb}</small>
              </span>
            </button>
          ))}
        </div>
      );
      break;
    case "vessel":
      stats = [
        { label: "Form", value: hud.formLabel },
        { label: "Fill", value: `${Math.round(hud.fill * 100)}%` },
        { label: "Neck / belly", value: `${Math.round(hud.neckRatio * 100)}%` },
        { label: "Symmetry", value: `${symmetry}%` },
        { label: "Volume", value: `${hud.volumeMl} ml` },
        { label: "Projected", value: `${hud.projectedScore} · ${hud.projectedGrade}` },
      ];
      actions = (
        <div className="inspect-actions">
          <button
            type="button"
            className="btn primary sm"
            disabled={busy || !onPipe}
            onClick={run(applySelectedTool)}
            data-testid="inspect-apply-tool"
          >
            Apply {TOOL_LIST.find((t) => t.id === selectedTool)?.name.toLowerCase()}
          </button>
          <button type="button" className="btn ghost sm" onClick={run(resetPiece)}>
            Reset piece
          </button>
        </div>
      );
      break;
    case "lehr":
      stats = [
        { label: "Phase", value: hud.phase === "annealing" ? "Annealing" : hud.phase === "finished" ? "Complete" : "Idle" },
        { label: "Progress", value: `${Math.round(hud.annealProgress * 100)}%` },
        { label: "Entry", value: hud.annealEntryTemp ? `${Math.round(hud.annealEntryTemp)} °C` : "Waiting" },
        { label: "Quality", value: `${Math.round(hud.annealQuality * 100)}%` },
      ];
      actions =
        hud.phase === "annealing" && hud.activityKind === "none" ? (
          <button
            type="button"
            className="btn sm"
            onClick={run(toggleAnnealFast)}
            data-testid="inspect-anneal-speed"
          >
            {hud.annealFast ? "Switch to 1x speed" : "Anneal at 4x speed"}
          </button>
        ) : (
          <p className="inspect-tip">A vessel transfers to the lehr once its neck and finish are ready.</p>
        );
      break;
    case "shelf":
      stats = [
        { label: "On the shelf", value: `${Math.min(specimens.length, SIM.maxSpecimens)} of ${SIM.maxSpecimens}` },
        { label: "Latest", value: specimens[0]?.name ?? "Empty" },
      ];
      actions = (
        <button
          type="button"
          className="btn primary sm"
          onClick={run(() => setGalleryOpen(true))}
          data-testid="inspect-open-gallery"
        >
          <Icon name="gallery" size={15} /> Open specimen gallery
        </button>
      );
      break;
  }

  return (
    <aside className="inspector card" role="dialog" aria-label={meta.title} data-testid="inspector" data-target={target}>
      <div className="inspector-head">
        <div>
          <p className="eyebrow">{meta.eyebrow}</p>
          <h2>{meta.title}</h2>
        </div>
        <button type="button" className="icon-btn sm" aria-label="Close inspection" data-testid="inspector-close" onClick={exitInspection}>
          <Icon name="close" size={16} />
        </button>
      </div>
      <p className="inspector-body">{meta.body}</p>
      {target === "vessel" && (
        <div className="inspector-live">
          <span className="reading-dot" style={{ background: tempCss(hud.temperature), boxShadow: `0 0 10px ${tempCss(hud.temperature)}` }} />
          <strong>{formatTemp(hud.temperature)}</strong>
          <span style={{ color: workabilityTone(hud.workability) }}>{workabilityText(hud.workability)}</span>
        </div>
      )}
      <dl className="inspect-stats">
        {stats.map((s) => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>
      {actions}
    </aside>
  );
}
