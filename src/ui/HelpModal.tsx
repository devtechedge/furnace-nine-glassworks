import { audio } from "../audio/audio";
import { SIM, STAGE_META, STAGE_ORDER } from "../simulation/constants";
import { useHotshop, type QualityTier } from "../state/store";
import { Icon } from "./icons";

const KEYS: { keys: string[]; label: string }[] = [
  { keys: ["Space"], label: "Primary action: gather, hold to centre, blow or apply the selected tool" },
  { keys: ["A", "D"], label: "Slow down or speed up pipe rotation" },
  { keys: ["1", "2", "3", "4", "5"], label: "Select block, jacks, shears, paddle or marver" },
  { keys: ["C"], label: "Cycle camera presets" },
  { keys: ["G"], label: "Open the specimen gallery" },
  { keys: ["P"], label: "Pause or resume the simulation" },
  { keys: ["M"], label: "Mute or unmute sound" },
  { keys: ["H"], label: "Open this help panel" },
  { keys: ["Esc"], label: "Close panels and leave inspection" },
];

const QUALITY_INFO: Record<QualityTier, string> = {
  high: "High: full shadows, bloom, glass transmission and reflections.",
  medium: "Medium: shadows and bloom at a lower pixel ratio.",
  low: "Low: no shadows or bloom, lighter glass shading for software renderers.",
};

/** Help, controls reference and settings dialog. */
export function HelpModal() {
  const open = useHotshop((s) => s.helpOpen);
  const quality = useHotshop((s) => s.quality);
  const muted = useHotshop((s) => s.muted);
  const count = useHotshop((s) => s.specimens.length);
  const setHelpOpen = useHotshop((s) => s.setHelpOpen);
  const setQuality = useHotshop((s) => s.setQuality);
  const toggleMuted = useHotshop((s) => s.toggleMuted);
  const removeSpecimen = useHotshop((s) => s.removeSpecimen);
  const pushToast = useHotshop((s) => s.pushToast);

  if (!open) return null;

  const clearGallery = () => {
    for (const s of useHotshop.getState().specimens) removeSpecimen(s.id);
    try {
      localStorage.removeItem(SIM.storageKey);
    } catch {
      // Ignore storage failures.
    }
    pushToast("Local specimen gallery cleared.", "info");
  };

  return (
    <div className="modal-scrim" onClick={() => setHelpOpen(false)}>
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label="Help and settings"
        data-testid="help-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <p className="eyebrow">Hotshop manual</p>
            <h2>How the night shift works</h2>
          </div>
          <button
            type="button"
            className="icon-btn sm"
            aria-label="Close help"
            data-testid="help-close"
            onClick={() => setHelpOpen(false)}
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="modal-body">
          <p className="modal-lead">
            You are the glassmaker on the night shift at Furnace Nine. Gather molten glass, centre it on the marver, blow
            it to life, shape it with traditional tools, reheat it at the glory hole, finish the neck and anneal it slowly
            in the lehr so the light survives.
          </p>

          <h3 className="modal-sub">The eight stages</h3>
          <ol className="manual-stages">
            {STAGE_ORDER.map((id) => (
              <li key={id}>
                <span className="manual-num">{String(STAGE_META[id].index).padStart(2, "0")}</span>
                <div>
                  <strong>{STAGE_META[id].title}</strong>
                  <p>{STAGE_META[id].blurb}</p>
                </div>
              </li>
            ))}
          </ol>

          <h3 className="modal-sub">Working the glass</h3>
          <ul className="manual-tips">
            <li>
              <strong>Heat is time.</strong> Glass cools whenever it is out of the furnace. Below about 760 °C it turns
              stiff and tools stop biting, so reheat before it sets.
            </li>
            <li>
              <strong>Spin keeps it round.</strong> Aim for 34 rpm or more while blowing. Slow spinning lets the gather
              slump oval and lowers symmetry.
            </li>
            <li>
              <strong>Pressure shapes the form.</strong> Each intended form has its own envelope: a bulbous vessel needs
              more air, an elongated one less. Lower pressure gives thicker walls.
            </li>
            <li>
              <strong>Aim the tool.</strong> Move the pointer over the vessel and click to shape at that height, or hold
              the primary action to repeat passes at the aim marker. Low on the vessel shapes the base, high shapes the
              neck and rim.
            </li>
            <li>
              <strong>Anneal hot.</strong> Transfer while the vessel is still warm. A vessel that enters the lehr cool
              keeps stress and scores lower.
            </li>
            <li>
              <strong>Explore freely.</strong> Click any furnace, tool, the blowpipe, the lehr or the shelf to inspect it.
              Drag to orbit, scroll or pinch to zoom, right-drag to pan.
            </li>
          </ul>

          <h3 className="modal-sub">Keyboard shortcuts</h3>
          <ul className="key-list">
            {KEYS.map((row) => (
              <li key={row.label}>
                <span className="keys">
                  {row.keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </span>
                <span>{row.label}</span>
              </li>
            ))}
          </ul>
          <p className="modal-fine">Shortcuts pause while you type in a text field.</p>

          <h3 className="modal-sub">Settings</h3>
          <div className="setting-row">
            <span className="setting-label">Graphics quality</span>
            <div className="seg" role="group" aria-label="Graphics quality">
              {(["high", "medium", "low"] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  className={`seg-btn ${quality === q ? "is-active" : ""}`}
                  aria-pressed={quality === q}
                  data-testid={`quality-${q}`}
                  onClick={() => {
                    audio.unlock();
                    setQuality(q);
                  }}
                >
                  {q === "high" ? "High" : q === "medium" ? "Medium" : "Low"}
                </button>
              ))}
            </div>
          </div>
          <p className="modal-fine">{QUALITY_INFO[quality]}</p>

          <div className="setting-row">
            <span className="setting-label">Sound</span>
            <button
              type="button"
              className="btn sm"
              onClick={() => {
                audio.unlock();
                toggleMuted();
              }}
              data-testid="help-sound"
            >
              <Icon name={muted ? "mute" : "sound"} size={15} /> {muted ? "Sound off" : "Sound on"}
            </button>
          </div>

          <div className="setting-row">
            <span className="setting-label">Local gallery ({count})</span>
            <button type="button" className="btn sm ghost danger" onClick={clearGallery} disabled={count === 0} data-testid="clear-gallery">
              <Icon name="trash" size={15} /> Clear saved specimens
            </button>
          </div>

          <p className="modal-fine">
            Everything in FURNACE NINE is generated in your browser: geometry, shaders, textures, sound and the
            simulation. There are no external assets, accounts or network calls. Reduced-motion preferences are honoured
            with calmer camera moves and slower default rotation.
          </p>
        </div>
      </section>
    </div>
  );
}
