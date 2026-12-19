import { useCallback, useEffect, useState } from "react";
import { audio } from "../audio/audio";
import { Icon } from "./icons";
import { readStoredTheme, themeActionLabel, toggleTheme, applyTheme, type Theme } from "./theme";

/**
 * Top-right light/dark switch. The blocking script in index.html has already
 * set the document theme before React mounts, so the initial state only needs
 * to mirror storage. Both icons stay mounted and cross-fade on toggle.
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => readStoredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const onToggle = useCallback(() => {
    audio.unlock();
    setTheme((current) => toggleTheme(current));
  }, []);

  const label = themeActionLabel(theme);

  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      aria-label={label}
      title={label}
      data-testid="theme-toggle"
      data-theme-current={theme}
      onClick={onToggle}
    >
      <Icon name="sun" size={18} className="theme-icon theme-icon-sun" />
      <Icon name="moon" size={18} className="theme-icon theme-icon-moon" />
    </button>
  );
}
