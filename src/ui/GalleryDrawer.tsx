import { useRef, useState, type ChangeEvent } from "react";
import { audio } from "../audio/audio";
import { serializeSpecimen, type Specimen } from "../simulation/specimen";
import { useHotshop } from "../state/store";
import { downloadText, slugify } from "./download";
import { Icon } from "./icons";
import { COLOUR_META, formatDate } from "./meta";
import { exportSpecimen, shareSpecimen } from "./specimenActions";
import { SpecimenSilhouette } from "./SpecimenSilhouette";

function sourceLabel(s: Specimen): string | null {
  if (s.source === "imported") return "Imported";
  if (s.source === "shared") return "Shared";
  return null;
}

/** Slide-over specimen archive with validated import, export and share tools. */
export function GalleryDrawer() {
  const open = useHotshop((s) => s.galleryOpen);
  const specimens = useHotshop((s) => s.specimens);
  const latestId = useHotshop((s) => s.latestSpecimenId);
  const setGalleryOpen = useHotshop((s) => s.setGalleryOpen);
  const importSpecimens = useHotshop((s) => s.importSpecimens);
  const removeSpecimen = useHotshop((s) => s.removeSpecimen);
  const setCameraPreset = useHotshop((s) => s.setCameraPreset);
  const pushToast = useHotshop((s) => s.pushToast);

  const fileRef = useRef<HTMLInputElement>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");

  if (!open) return null;

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 120000) {
        pushToast("That file is too large to be a specimen export.", "warn");
        return;
      }
      const text = await file.text();
      importSpecimens(text);
    } catch {
      pushToast("Could not read that file. Try a JSON export.", "warn");
    }
  };

  const onPasteImport = () => {
    audio.unlock();
    if (importSpecimens(pasteText)) {
      setPasteText("");
      setPasteOpen(false);
    }
  };

  const viewOnShelf = (specimen: Specimen) => {
    setCameraPreset("gallery");
    setGalleryOpen(false);
    useHotshop.setState({ latestSpecimenId: specimen.id });
  };

  const exportAll = () => {
    audio.unlock();
    downloadText("furnace-nine-gallery.json", JSON.stringify({ version: 1, specimens }, null, 2), "application/json");
    pushToast(`Exported ${specimens.length} specimen${specimens.length === 1 ? "" : "s"}.`, "good");
  };

  return (
    <>
      <div className="drawer-scrim" onClick={() => setGalleryOpen(false)} aria-hidden="true" />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Specimen gallery" data-testid="gallery-drawer">
        <div className="drawer-head">
          <div>
            <p className="eyebrow">Night shift archive</p>
            <h2>Specimen gallery</h2>
            <p className="drawer-sub" data-testid="gallery-count">
              {specimens.length === 0
                ? "No annealed vessels yet."
                : `${specimens.length} of 12 shelf places filled. Saved in this browser.`}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn sm"
            aria-label="Close gallery"
            data-testid="gallery-close"
            onClick={() => setGalleryOpen(false)}
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="drawer-tools">
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="sr-input"
            aria-label="Import specimen JSON file"
            data-testid="gallery-file-input"
            onChange={onFile}
          />
          <button type="button" className="btn sm" onClick={() => fileRef.current?.click()} data-testid="gallery-import-file">
            <Icon name="upload" size={15} /> Import file
          </button>
          <button
            type="button"
            className="btn sm"
            aria-expanded={pasteOpen}
            onClick={() => setPasteOpen((v) => !v)}
            data-testid="gallery-paste-toggle"
          >
            <Icon name="upload" size={15} /> Paste JSON
          </button>
          <button type="button" className="btn sm" onClick={exportAll} disabled={specimens.length === 0} data-testid="gallery-export-all">
            <Icon name="download" size={15} /> Export all
          </button>
        </div>

        {pasteOpen && (
          <div className="paste-box">
            <label className="sr-only" htmlFor="gallery-paste">
              Paste specimen JSON
            </label>
            <textarea
              id="gallery-paste"
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste a FURNACE NINE specimen export here..."
              rows={4}
              spellCheck={false}
              data-testid="gallery-paste-input"
            />
            <div className="paste-actions">
              <button type="button" className="btn primary sm" onClick={onPasteImport} data-testid="gallery-import-text">
                Validate and import
              </button>
              <span className="paste-hint">Shape values are checked and clamped. Invalid files are rejected with a reason.</span>
            </div>
          </div>
        )}

        <div className="drawer-list" data-testid="gallery-list">
          {specimens.length === 0 ? (
            <div className="empty-gallery">
              <div className="empty-art" aria-hidden="true">
                <SpecimenSilhouette
                  radii={[0.14, 0.2, 0.26, 0.3, 0.31, 0.29, 0.25, 0.19, 0.13, 0.095, 0.085, 0.095]}
                  heightScale={0.92}
                  colour="amber"
                  size={96}
                />
              </div>
              <h3>Nothing annealed yet</h3>
              <p>
                Finish a guided piece from gather to reveal and it will appear here. Imported and shared pieces land on the
                same shelf.
              </p>
              <button type="button" className="btn primary sm" onClick={() => setGalleryOpen(false)}>
                Back to the hotshop
              </button>
            </div>
          ) : (
            specimens.map((s) => {
              const src = sourceLabel(s);
              return (
                <article
                  key={s.id}
                  className={`specimen-card ${s.id === latestId ? "is-latest" : ""}`}
                  data-testid="specimen-card"
                  data-specimen-id={s.id}
                >
                  <div className="specimen-top">
                    <div className="specimen-sil">
                      <SpecimenSilhouette
                        radii={s.radii}
                        heightScale={s.heightScale}
                        colour={s.colour}
                        wobble={s.wobble}
                        size={62}
                      />
                    </div>
                    <div className="specimen-id">
                      <div className="specimen-tags">
                        <span className={`grade grade-${s.grade}`}>{s.grade}</span>
                        <span className="pill">{s.score} pts</span>
                        {src && <span className="pill pill-source">{src}</span>}
                        {s.id === latestId && <span className="pill pill-new">Latest</span>}
                      </div>
                      <h3 title={s.name}>{s.name}</h3>
                      <p className="specimen-meta">
                        {s.formLabel} · {COLOUR_META[s.colour]?.name ?? s.colour} · {formatDate(s.createdAt)}
                      </p>
                    </div>
                  </div>

                  <dl className="specimen-stats">
                    <div>
                      <dt>Symmetry</dt>
                      <dd>{Math.round(s.symmetry * 100)}%</dd>
                    </div>
                    <div>
                      <dt>Anneal</dt>
                      <dd>{Math.round(s.annealQuality * 100)}%</dd>
                    </div>
                    <div>
                      <dt>Volume</dt>
                      <dd>{s.volumeMl} ml</dd>
                    </div>
                    <div>
                      <dt>Height</dt>
                      <dd>{s.heightCm} cm</dd>
                    </div>
                    <div>
                      <dt>Entry</dt>
                      <dd>{s.entryTemp} °C</dd>
                    </div>
                    <div>
                      <dt>Passes</dt>
                      <dd>{s.strokes}</dd>
                    </div>
                  </dl>

                  <div className="specimen-actions">
                    <button type="button" className="btn xs" onClick={() => viewOnShelf(s)} data-testid="specimen-view">
                      View on shelf
                    </button>
                    <button
                      type="button"
                      className="btn xs"
                      onClick={() => {
                        audio.unlock();
                        void shareSpecimen(s);
                      }}
                      data-testid="specimen-share"
                    >
                      <Icon name="share" size={13} /> Share
                    </button>
                    <button
                      type="button"
                      className="btn xs"
                      onClick={() => {
                        audio.unlock();
                        exportSpecimen(s);
                      }}
                      data-testid="specimen-export"
                    >
                      <Icon name="download" size={13} /> JSON
                    </button>
                    <button
                      type="button"
                      className="btn xs ghost danger"
                      aria-label={`Remove ${s.name}`}
                      onClick={() => {
                        removeSpecimen(s.id);
                        pushToast(`Removed ${s.name} from the shelf.`, "info");
                      }}
                      data-testid="specimen-delete"
                    >
                      <Icon name="trash" size={13} />
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>

        <div className="drawer-foot">
          <span>Share links carry only the bounded shape config. Nothing leaves this browser.</span>
          {specimens.length > 0 && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                downloadText(
                  `furnace-nine-${slugify(specimens[0]!.name)}.json`,
                  serializeSpecimen(specimens[0]!),
                  "application/json",
                );
              }}
            >
              Export newest
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
