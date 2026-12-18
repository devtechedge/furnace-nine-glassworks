import { audio } from "../audio/audio";
import type { ToolId } from "../simulation/constants";
import { useHotshop } from "../state/store";
import { Icon } from "./icons";
import { TOOL_ICONS, TOOL_LIST, TOOL_META } from "./meta";

/** Five shaping tools with their liquid-glass keys and current selection. */
export function ToolRail({ variant = "rail" }: { variant?: "rail" | "grid" }) {
  const selected = useHotshop((s) => s.selectedTool);
  const setSelectedTool = useHotshop((s) => s.setSelectedTool);
  const counts = useHotshop((s) => s.hud.strokeCounts);

  const pick = (tool: ToolId) => {
    audio.unlock();
    setSelectedTool(tool);
  };

  return (
    <div className={`tool-rail is-${variant}`} role="group" aria-label="Glassmaking tools">
      {TOOL_LIST.map((tool) => {
        const active = selected === tool.id;
        return (
          <button
            key={tool.id}
            type="button"
            className={`tool-btn ${active ? "is-active" : ""}`}
            aria-pressed={active}
            data-testid={`tool-${tool.id}`}
            title={`${tool.name} (${tool.key})`}
            onClick={() => pick(tool.id)}
          >
            <span className="tool-icon" aria-hidden="true">
              <Icon name={TOOL_ICONS[tool.id]} size={variant === "rail" ? 17 : 20} />
            </span>
            <span className="tool-text">
              <span className="tool-name">{tool.name}</span>
              {variant === "rail" && <span className="tool-sub">{tool.effect}</span>}
            </span>
            {counts[tool.id] > 0 && <span className="tool-count" title="Passes applied">{counts[tool.id]}</span>}
            <kbd className="tool-key">{tool.key}</kbd>
          </button>
        );
      })}
      {variant === "rail" && (
        <p className="tool-blurb" data-testid="tool-blurb">
          <strong>{TOOL_META[selected].name}:</strong> {TOOL_META[selected].blurb}
        </p>
      )}
    </div>
  );
}
