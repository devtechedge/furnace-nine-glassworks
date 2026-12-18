import { useHotshop } from "../state/store";
import { CameraBar } from "./CameraBar";
import { ControlPanel } from "./ControlPanel";
import { GalleryDrawer } from "./GalleryDrawer";
import { HelpModal } from "./HelpModal";
import { useIsMobile } from "./hooks";
import { Icon } from "./icons";
import { InspectorPanel } from "./InspectorPanel";
import { MobileHud } from "./MobileHud";
import { ReadingsPanel } from "./ReadingsPanel";
import { StageTracker } from "./StageTracker";
import { Toasts } from "./Toasts";
import { ToolRail } from "./ToolRail";
import { TopBar } from "./TopBar";
import { useShortcuts } from "./useShortcuts";

/** All interface chrome layered over the WebGL canvas. */
export function Hud() {
  const mobile = useIsMobile();
  const paused = useHotshop((s) => s.paused);
  const inspectorOpen = useHotshop((s) => s.inspectorTarget !== null);
  useShortcuts();

  return (
    <div className="hud" data-mobile={mobile ? "true" : "false"}>
      <TopBar />
      {paused && (
        <div className="paused-chip" role="status" data-testid="paused-chip">
          <Icon name="pause" size={13} /> Paused · press P to resume
        </div>
      )}

      {mobile ? (
        <MobileHud />
      ) : (
        <>
          {!inspectorOpen && (
            <aside className="hud-left" aria-label="Shift guidance">
              <StageTracker />
            </aside>
          )}

          <aside className="hud-right" aria-label="Tools, controls and readings">
            <section className="card tool-card" aria-label="Tools">
              <div className="card-head">
                <p className="eyebrow">Tools</p>
                <span className="card-note">keys 1 to 5</span>
              </div>
              <ToolRail variant="rail" />
            </section>

            <section className="card control-card" aria-label="Craft controls">
              <div className="card-head">
                <p className="eyebrow">Craft controls</p>
              </div>
              <ControlPanel />
            </section>

            <section className="card reading-card" aria-label="Live readings">
              <div className="card-head">
                <p className="eyebrow">Live readings</p>
              </div>
              <ReadingsPanel />
            </section>
          </aside>

          <div className="hud-bottom">
            <CameraBar variant="dock" />
          </div>

          <p className="hud-hints" aria-hidden="true">
            Hold <kbd>Space</kbd> for the main action · <kbd>A</kbd> <kbd>D</kbd> spin · drag to orbit · scroll to zoom
          </p>
        </>
      )}

      <InspectorPanel />
      <Toasts />
      <GalleryDrawer />
      <HelpModal />
    </div>
  );
}
