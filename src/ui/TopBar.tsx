import { audio } from "../audio/audio";
import { useHotshop } from "../state/store";
import { BrandMark, Icon } from "./icons";
import { ThemeToggle } from "./ThemeToggle";

/** Utility button used across the top bar and panels. */
export function IconButton({
  label,
  icon,
  onClick,
  active = false,
  badge,
  testId,
  className = "",
}: {
  label: string;
  icon: Parameters<typeof Icon>[0]["name"];
  onClick: () => void;
  active?: boolean;
  badge?: number;
  testId?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`icon-btn ${active ? "is-active" : ""} ${className}`}
      aria-label={label}
      title={label}
      data-testid={testId}
      onClick={() => {
        audio.unlock();
        onClick();
      }}
    >
      <Icon name={icon} size={18} />
      {typeof badge === "number" && badge > 0 && <span className="badge">{badge}</span>}
    </button>
  );
}

export function TopBar() {
  const mode = useHotshop((s) => s.hud.mode);
  const paused = useHotshop((s) => s.paused);
  const muted = useHotshop((s) => s.muted);
  const count = useHotshop((s) => s.specimens.length);
  const galleryOpen = useHotshop((s) => s.galleryOpen);
  const helpOpen = useHotshop((s) => s.helpOpen);
  const setMode = useHotshop((s) => s.setMode);
  const togglePaused = useHotshop((s) => s.togglePaused);
  const toggleMuted = useHotshop((s) => s.toggleMuted);
  const setGalleryOpen = useHotshop((s) => s.setGalleryOpen);
  const setHelpOpen = useHotshop((s) => s.setHelpOpen);
  const resetPiece = useHotshop((s) => s.resetPiece);

  return (
    <header className="topbar" data-testid="topbar">
      <div className="brand">
        <BrandMark size={36} />
        <div className="brand-text">
          <h1 className="brand-title">
            FURNACE <span>NINE</span>
          </h1>
          <p className="brand-sub">The Glassmaker&apos;s Night Shift</p>
        </div>
      </div>

      <div className="mode-switch" role="group" aria-label="Play mode">
        <button
          type="button"
          className={`mode-btn ${mode === "guided" ? "is-active" : ""}`}
          aria-pressed={mode === "guided"}
          aria-label="Guided shift"
          data-testid="mode-guided"
          onClick={() => {
            audio.unlock();
            setMode("guided");
          }}
        >
          <span className="mode-long">Guided shift</span>
          <span className="mode-short">Guided</span>
        </button>
        <button
          type="button"
          className={`mode-btn ${mode === "free" ? "is-active" : ""}`}
          aria-pressed={mode === "free"}
          aria-label="Free bench"
          data-testid="mode-free"
          onClick={() => {
            audio.unlock();
            setMode("free");
          }}
        >
          <span className="mode-long">Free bench</span>
          <span className="mode-short">Free</span>
        </button>
      </div>

      <div className="topbar-actions">
        <IconButton
          label="Specimen gallery (G)"
          icon="gallery"
          badge={count}
          active={galleryOpen}
          testId="open-gallery"
          onClick={() => setGalleryOpen(!galleryOpen)}
        />
        <IconButton
          label="Sound on or off (M)"
          icon={muted ? "mute" : "sound"}
          active={!muted}
          testId="toggle-sound"
          onClick={toggleMuted}
        />
        <IconButton
          label={paused ? "Resume the shift (P)" : "Pause the shift (P)"}
          icon={paused ? "play" : "pause"}
          active={paused}
          testId="toggle-pause"
          onClick={togglePaused}
        />
        <IconButton
          label="Start a fresh piece"
          icon="reset"
          testId="reset-piece"
          className="hide-sm"
          onClick={resetPiece}
        />
        <IconButton
          label="Help and settings (H)"
          icon="help"
          active={helpOpen}
          testId="open-help"
          onClick={() => setHelpOpen(!helpOpen)}
        />
        <ThemeToggle />
      </div>
    </header>
  );
}
