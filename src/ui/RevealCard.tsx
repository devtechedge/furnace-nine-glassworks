import { audio } from "../audio/audio";
import type { Specimen } from "../simulation/specimen";
import { useHotshop } from "../state/store";
import { Icon } from "./icons";
import { SpecimenSilhouette } from "./SpecimenSilhouette";
import { exportSpecimen, shareSpecimen } from "./specimenActions";

/** Reveal panel shown when a guided piece finishes annealing. */
export function RevealCard({ specimen }: { specimen: Specimen }) {
  const resetPiece = useHotshop((s) => s.resetPiece);
  const setGalleryOpen = useHotshop((s) => s.setGalleryOpen);
  const symmetry = Math.round(specimen.symmetry * 100);
  const anneal = Math.round(specimen.annealQuality * 100);

  return (
    <section className="reveal-card" data-testid="reveal-card" aria-label="Finished vessel">
      <div className="reveal-head">
        <div>
          <p className="eyebrow">Fresh from the lehr</p>
          <h2 className="reveal-name">{specimen.name}</h2>
        </div>
        <span className={`grade grade-${specimen.grade}`} title="Craft grade">
          {specimen.grade}
        </span>
      </div>

      <div className="reveal-body">
        <div className="reveal-sil">
          <SpecimenSilhouette
            radii={specimen.radii}
            heightScale={specimen.heightScale}
            colour={specimen.colour}
            wobble={specimen.wobble}
            size={86}
          />
        </div>
        <dl className="reveal-stats">
          <div>
            <dt>Score</dt>
            <dd>{specimen.score}</dd>
          </div>
          <div>
            <dt>Form</dt>
            <dd>{specimen.formLabel}</dd>
          </div>
          <div>
            <dt>Symmetry</dt>
            <dd>{symmetry}%</dd>
          </div>
          <div>
            <dt>Anneal</dt>
            <dd>{anneal}%</dd>
          </div>
          <div>
            <dt>Volume</dt>
            <dd>{specimen.volumeMl} ml</dd>
          </div>
          <div>
            <dt>Strokes</dt>
            <dd>{specimen.strokes}</dd>
          </div>
        </dl>
      </div>

      <p className="reveal-note">
        {specimen.entryTemp < 360
          ? `Entered the lehr cool at ${specimen.entryTemp} °C, so some stress stays in the glass. Transfer warmer next time.`
          : `Entered the lehr at ${specimen.entryTemp} °C and cooled through a ${specimen.cycleSeconds} second cycle.`}
      </p>

      <div className="reveal-actions">
        <button type="button" className="btn primary sm" onClick={resetPiece} data-testid="new-piece">
          <Icon name="spark" size={15} /> Start a new piece
        </button>
        <button
          type="button"
          className="btn sm"
          data-testid="reveal-share"
          onClick={() => {
            audio.unlock();
            void shareSpecimen(specimen);
          }}
        >
          <Icon name="share" size={15} /> Share link
        </button>
        <button
          type="button"
          className="btn sm"
          data-testid="reveal-export"
          onClick={() => {
            audio.unlock();
            exportSpecimen(specimen);
          }}
        >
          <Icon name="download" size={15} /> Export
        </button>
        <button
          type="button"
          className="btn ghost sm"
          onClick={() => {
            setGalleryOpen(true);
            useHotshop.getState().setCameraPreset("gallery");
          }}
        >
          <Icon name="gallery" size={15} /> Gallery
        </button>
      </div>
    </section>
  );
}
