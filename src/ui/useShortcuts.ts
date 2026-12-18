import { useEffect } from "react";
import { audio } from "../audio/audio";
import { TOOL_IDS } from "../simulation/constants";
import { engine, useHotshop } from "../state/store";
import { isShortcutBlocked, toolIndexFromCode } from "./keymap";

/**
 * Global keyboard shortcuts. Every handler ignores events from text fields and
 * modifier combinations so typing and browser shortcuts keep working.
 */
export function useShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // Any key press is a user gesture: unlock audio before handling logic.
      audio.unlock();
      if (isShortcutBlocked(e)) return;

      const st = useHotshop.getState();
      const modalOpen = st.helpOpen || st.galleryOpen;

      if (e.code === "Escape") {
        if (st.helpOpen) st.setHelpOpen(false);
        else if (st.galleryOpen) st.setGalleryOpen(false);
        else if (st.inspectorTarget) st.exitInspection();
        e.preventDefault();
        return;
      }

      if (e.code === "KeyM") {
        st.toggleMuted();
        return;
      }
      if (e.code === "KeyH") {
        st.setHelpOpen(!st.helpOpen);
        return;
      }
      if (e.code === "KeyG") {
        st.setGalleryOpen(!st.galleryOpen);
        return;
      }
      if (modalOpen) return;

      switch (e.code) {
        case "Space": {
          e.preventDefault();
          if (e.repeat) return;
          st.pressPrimary();
          break;
        }
        case "KeyA": {
          if (e.repeat) return;
          st.setRotation(engine.rotation - 6);
          break;
        }
        case "KeyD": {
          if (e.repeat) return;
          st.setRotation(engine.rotation + 6);
          break;
        }
        case "KeyC": {
          if (e.repeat) return;
          st.cycleCamera();
          break;
        }
        case "KeyP": {
          if (e.repeat) return;
          st.togglePaused();
          break;
        }
        default: {
          const index = toolIndexFromCode(e.code, TOOL_IDS.length);
          if (index > 0) st.setSelectedTool(TOOL_IDS[index - 1]!);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        useHotshop.getState().releasePrimary();
      }
    };

    const onBlur = () => {
      useHotshop.getState().releasePrimary();
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);
}
