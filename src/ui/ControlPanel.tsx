import { audio } from "../audio/audio";
import type { ColourId, FormId } from "../simulation/constants";
import { useHotshop } from "../state/store";
import { COLOUR_LIST, COLOUR_META, FORM_LIST, formLabel } from "./meta";

/** Vessel blueprint, glass colour, blow pressure and rotation controls. */
export function ControlPanel() {
  const hud = useHotshop((s) => s.hud);
  const setForm = useHotshop((s) => s.setForm);
  const setColour = useHotshop((s) => s.setColour);
  const setPressure = useHotshop((s) => s.setPressure);
  const setRotation = useHotshop((s) => s.setRotation);

  const pickForm = (form: FormId) => {
    audio.unlock();
    setForm(form);
  };
  const pickColour = (colour: ColourId) => {
    audio.unlock();
    setColour(colour);
  };

  return (
    <div className="control-panel">
      <div className="control-group">
        <div className="control-head">
          <span className="control-title">Intended form</span>
          <span className="control-note">{formLabel(hud.form)}</span>
        </div>
        <div className="form-grid" role="group" aria-label="Intended form">
          {FORM_LIST.map((form) => {
            const active = hud.form === form;
            return (
              <button
                key={form}
                type="button"
                className={`chip ${active ? "is-active" : ""}`}
                aria-pressed={active}
                data-testid={`form-${form}`}
                onClick={() => pickForm(form)}
              >
                {form === "bottle" ? "Bottle" : form === "vase" ? "Vase" : form === "bulbous" ? "Bulbous" : "Elongated"}
              </button>
            );
          })}
        </div>
      </div>

      <div className="control-group">
        <div className="control-head">
          <span className="control-title">Glass colour</span>
          <span className="control-note">{COLOUR_META[hud.colour].note}</span>
        </div>
        <div className="colour-row" role="group" aria-label="Glass colour">
          {COLOUR_LIST.map((colour) => {
            const active = hud.colour === colour;
            const meta = COLOUR_META[colour];
            return (
              <button
                key={colour}
                type="button"
                className={`colour-btn ${active ? "is-active" : ""}`}
                aria-pressed={active}
                aria-label={meta.name}
                data-testid={`colour-${colour}`}
                title={`${meta.name}: ${meta.note}`}
                onClick={() => pickColour(colour)}
              >
                <span className="swatch" style={{ background: `radial-gradient(circle at 32% 28%, #fff4dd 0%, ${meta.css} 42%, #1a120c 130%)` }} />
                <span>{meta.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="control-group sliders">
        <label className="slider-row">
          <span className="slider-label">
            Blow pressure <output data-testid="pressure-target">{Math.round(hud.targetPressure * 120) / 10} kPa</output>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={hud.targetPressure}
            aria-label="Blow pressure"
            data-testid="pressure-slider"
            onChange={(e) => setPressure(Number(e.target.value))}
          />
        </label>
        <label className="slider-row">
          <span className="slider-label">
            Pipe rotation <output data-testid="rotation-value">{Math.round(hud.rotation)} rpm</output>
          </span>
          <input
            type="range"
            min={0}
            max={110}
            step={1}
            value={Math.round(hud.rotation)}
            aria-label="Pipe rotation"
            data-testid="rotation-slider"
            onChange={(e) => setRotation(Number(e.target.value))}
          />
          <span className="slider-ticks" aria-hidden="true">
            <span>0</span>
            <span>steady from 34</span>
            <span>110</span>
          </span>
        </label>
      </div>
    </div>
  );
}
