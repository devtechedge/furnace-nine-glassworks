import { audio } from "../audio/audio";
import { useHotshop, type CameraPresetId } from "../state/store";
import { CAMERA_LABELS } from "../scene/layout";
import { Icon } from "./icons";

const ORDER: readonly CameraPresetId[] = ["overview", "furnace", "bench", "lehr", "gallery"];
const SHORT: Record<CameraPresetId, string> = {
  overview: "Overview",
  furnace: "Furnace",
  bench: "Bench",
  lehr: "Lehr",
  gallery: "Gallery",
};

/** Camera preset bar: full dock on desktop, scrollable strip on phones. */
export function CameraBar({ variant = "dock" }: { variant?: "dock" | "strip" }) {
  const preset = useHotshop((s) => s.cameraPreset);
  const inspector = useHotshop((s) => s.inspectorTarget);
  const setCameraPreset = useHotshop((s) => s.setCameraPreset);
  const resetCamera = useHotshop((s) => s.resetCamera);

  return (
    <nav className={`camera-bar is-${variant}`} aria-label="Camera presets" data-testid="camera-bar">
      {variant === "dock" && <span className="camera-cap">Camera</span>}
      {ORDER.map((key) => {
        const active = !inspector && preset === key;
        return (
          <button
            key={key}
            type="button"
            className={`cam-btn ${active ? "is-active" : ""}`}
            aria-pressed={active}
            title={`${CAMERA_LABELS[key]} (C cycles)`}
            data-testid={`camera-${key}`}
            onClick={() => {
              audio.unlock();
              setCameraPreset(key);
            }}
          >
            {variant === "dock" ? CAMERA_LABELS[key] : SHORT[key]}
          </button>
        );
      })}
      <button
        type="button"
        className="cam-btn cam-reset"
        title="Reset view to the current preset"
        aria-label="Reset view"
        data-testid="camera-reset"
        onClick={() => {
          audio.unlock();
          resetCamera();
        }}
      >
        <Icon name="reset" size={15} />
        {variant === "dock" && <span>Reset view</span>}
      </button>
    </nav>
  );
}
