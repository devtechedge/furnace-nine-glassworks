import { create } from "zustand";
import {
  FORM_BLUEPRINTS,
  cloneRadii,
} from "../geometry/vesselProfile";
import {
  SIM,
  TOOL_IDS,
  type ColourId,
  type FormId,
  type ToolId,
} from "../simulation/constants";
import { CraftEngine, type CameraCue, type EngineEvent, type EngineSnapshot, type GameMode } from "../simulation/engine";
import { clamp, clamp01 } from "../simulation/math";
import { heldInput, pointerState } from "./pointer";

export { heldInput };
import {
  makeSpecimen,
  parseSpecimenImport,
  readShareTokenFromSearch,
  validateSpecimen,
  type Specimen,
} from "../simulation/specimen";

export type CameraPresetId = CameraCue;
export type InspectTarget = "furnace" | "gloryhole" | "blowpipe" | "toolrack" | "vessel" | "lehr" | "shelf";
export type QualityTier = "high" | "medium" | "low";
export type ToastTone = "info" | "good" | "warn";

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
}

/** The single craft engine instance. 3D components read it directly in useFrame. */
export const engine = new CraftEngine();

interface PersistedSettings {
  muted?: boolean;
  quality?: QualityTier;
  mode?: GameMode;
  selectedTool?: ToolId;
}

export interface HotshopState {
  hud: EngineSnapshot;
  selectedTool: ToolId;
  pointerU: number;
  paused: boolean;
  muted: boolean;
  quality: QualityTier;
  cameraPreset: CameraPresetId;
  cameraNonce: number;
  inspectorTarget: InspectTarget | null;
  /** Specimen the gallery / shelf camera settles on after a reveal or click. */
  shelfFocusId: string | null;
  galleryOpen: boolean;
  helpOpen: boolean;
  specimens: Specimen[];
  latestSpecimenId: string | null;
  toasts: Toast[];
  ready: boolean;
  fps: number;

  syncFromEngine: () => void;
  flush: () => void;
  setFps: (fps: number) => void;
  pushToast: (message: string, tone?: ToastTone) => void;
  dismissToast: (id: number) => void;

  init: () => void;
  setMode: (mode: GameMode) => void;
  setSelectedTool: (tool: ToolId) => void;
  setPointerU: (u: number) => void;
  setPressure: (p: number) => void;
  setRotation: (rpm: number) => void;
  setForm: (form: FormId) => void;
  setColour: (colour: ColourId) => void;
  setPaused: (paused: boolean) => void;
  togglePaused: () => void;
  setMuted: (muted: boolean) => void;
  toggleMuted: () => void;
  setQuality: (q: QualityTier) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  cycleCamera: () => void;
  resetCamera: () => void;
  inspect: (target: InspectTarget, focusId?: string | null) => void;
  exitInspection: () => void;
  focusOnShelf: (id: string) => void;
  setGalleryOpen: (open: boolean) => void;
  setHelpOpen: (open: boolean) => void;

  startGather: () => void;
  startReheat: () => void;
  startTransfer: () => void;
  toggleAnnealFast: () => void;
  applySelectedTool: () => void;
  applyToolAt: (tool: ToolId, u: number) => void;
  pressPrimary: () => void;
  releasePrimary: () => void;
  setBlowing: (on: boolean) => void;
  setMarvering: (on: boolean) => void;
  resetPiece: () => void;

  importSpecimens: (text: string) => boolean;
  addSpecimen: (specimen: Specimen) => void;
  removeSpecimen: (id: string) => void;
  showLatestOnShelf: () => void;
}

let toastSeq = 0;
let syncing = false;

function loadSpecimens(): Specimen[] {
  try {
    const raw = localStorage.getItem(SIM.storageKey);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: Specimen[] = [];
    for (const item of data.slice(0, SIM.maxSpecimens)) {
      const res = validateSpecimen(item, "local");
      if (res.ok) out.push(res.specimen);
    }
    return out;
  } catch {
    return [];
  }
}

function saveSpecimens(specimens: Specimen[]): void {
  try {
    localStorage.setItem(SIM.storageKey, JSON.stringify(specimens.slice(0, SIM.maxSpecimens)));
  } catch {
    // Storage can be full or blocked; the in-memory gallery still works.
  }
}

function loadSettings(): PersistedSettings {
  try {
    const raw = localStorage.getItem(SIM.settingsKey);
    if (!raw) return {};
    const data = JSON.parse(raw) as PersistedSettings;
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

function saveSettings(state: HotshopState): void {
  try {
    const data: PersistedSettings = {
      muted: state.muted,
      quality: state.quality,
      mode: state.hud.mode,
      selectedTool: state.selectedTool,
    };
    localStorage.setItem(SIM.settingsKey, JSON.stringify(data));
  } catch {
    // Ignore private-mode storage failures.
  }
}

function prefersReducedMotion(): boolean {
  try {
    return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export const useHotshop = create<HotshopState>((set, get) => {
  const applyEvent = (event: EngineEvent, collected: Specimen[]): void => {
    switch (event.type) {
      case "toast":
        get().pushToast(event.message, event.tone);
        break;
      case "camera":
        set({ cameraPreset: event.preset, inspectorTarget: null, shelfFocusId: null });
        break;
      case "annealComplete":
        collected.push(event.specimen);
        break;
      case "reset":
        heldInput.blowing = false;
        heldInput.marvering = false;
        heldInput.pointerHeld = false;
        heldInput.pointerHeldSince = null;
        break;
      default:
        break;
    }
  };

  const flush = (): void => {
    if (syncing) return;
    syncing = true;
    try {
      const events = engine.drainEvents();
      const collected: Specimen[] = [];
      for (const ev of events) applyEvent(ev, collected);
      const hud = engine.snapshot();
      if (collected.length > 0) {
        const existing = get().specimens;
        const fresh = collected.filter((s) => !existing.some((e) => e.id === s.id));
        if (fresh.length > 0) {
          const specimens = [...fresh.slice().reverse(), ...existing].slice(0, SIM.maxSpecimens);
          saveSpecimens(specimens);
          set({
            specimens,
            latestSpecimenId: fresh[fresh.length - 1]!.id,
            cameraPreset: "gallery",
            inspectorTarget: null,
            shelfFocusId: fresh[fresh.length - 1]!.id,
          });
        }
      }
      set({ hud });
    } finally {
      syncing = false;
    }
  };

  const init = (): void => {
    if (get().ready) return;
    const settings = loadSettings();
    if (settings.selectedTool && TOOL_IDS.includes(settings.selectedTool)) set({ selectedTool: settings.selectedTool });
    let forcedQuality: string | null;
    try {
      forcedQuality = new URLSearchParams(window.location.search).get("quality");
    } catch {
      forcedQuality = null;
    }
    if (forcedQuality !== "high" && forcedQuality !== "medium" && forcedQuality !== "low") {
      if (settings.quality === "high" || settings.quality === "medium" || settings.quality === "low") {
        set({ quality: settings.quality });
      }
    }
    if (settings.muted) set({ muted: true });
    if (settings.mode === "free" || settings.mode === "guided") engine.setMode(settings.mode);
    if (prefersReducedMotion()) engine.setRotation(24);

    const specimens = loadSpecimens();
    engine.serial = specimens.length;
    let latest = specimens[0]?.id ?? null;

    // A shared piece in the URL is validated and restored into the gallery.
    try {
      const shared = readShareTokenFromSearch(window.location.search);
      if (shared) {
        const withId: Specimen = { ...shared, source: "shared" };
        if (!specimens.some((s) => s.id === withId.id)) {
          specimens.unshift(withId);
          specimens.splice(SIM.maxSpecimens);
          saveSpecimens(specimens);
          latest = withId.id;
          get().pushToast(`Shared piece restored: ${withId.name}.`, "good");
        }
        const url = new URL(window.location.href);
        url.searchParams.delete("piece");
        window.history.replaceState({}, "", url.toString());
      } else if (window.location.search.includes("piece=")) {
        get().pushToast("That shared piece link was invalid. Starting with a clean bench.", "warn");
      }
    } catch {
      // URL parsing or storage failures never block the app.
    }

    set({ specimens, latestSpecimenId: latest, ready: true });
    flush();
  };

  return {
    hud: engine.snapshot(),
    selectedTool: "block",
    pointerU: 0.55,
    paused: false,
    muted: false,
    quality: "high",
    cameraPreset: "overview",
    cameraNonce: 0,
    inspectorTarget: null,
    shelfFocusId: null,
    galleryOpen: false,
    helpOpen: false,
    specimens: [],
    latestSpecimenId: null,
    toasts: [],
    ready: false,
    fps: 60,

    syncFromEngine: () => flush(),
    flush,
    setFps: (fps) => {
      if (Math.abs(fps - get().fps) >= 1) set({ fps });
    },

    pushToast: (message, tone = "info") => {
      const id = ++toastSeq;
      const next = [...get().toasts.slice(-2), { id, message, tone }];
      set({ toasts: next });
      window.setTimeout(() => {
        get().dismissToast(id);
      }, 4200);
    },
    dismissToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),

    init,

    setMode: (mode) => {
      if (engine.mode === mode) return;
      get().releasePrimary();
      engine.setMode(mode);
      set({ hud: engine.snapshot() });
      saveSettings(get());
      get().pushToast(
        mode === "guided"
          ? "Guided shift on. Follow the eight stages from gather to reveal."
          : "Free exploration on. Every tool and furnace is open to you.",
        "info",
      );
    },
    setSelectedTool: (tool) => {
      set({ selectedTool: tool, inspectorTarget: null });
      saveSettings(get());
    },
    setPointerU: (u) => {
      const next = clamp01(u);
      pointerState.u = next;
      if (Math.abs(next - get().pointerU) > 0.004) set({ pointerU: next });
    },
    setPressure: (p) => {
      engine.setTargetPressure(clamp01(p));
      set({ hud: engine.snapshot() });
    },
    setRotation: (rpm) => {
      engine.setRotation(clamp(rpm, SIM.rotationMin, SIM.rotationMax));
      set({ hud: engine.snapshot() });
    },
    setForm: (form) => {
      if (engine.phase === "annealing") {
        get().pushToast("The vessel is already in the lehr; its form is locked.", "warn");
        return;
      }
      if (engine.form !== form) {
        engine.setForm(form);
        set({ hud: engine.snapshot() });
        get().pushToast(`Intended form: ${FORM_BLUEPRINTS[form].label}. Blow pressure follows this envelope.`, "info");
      }
    },
    setColour: (colour) => {
      if (engine.phase === "annealing" || engine.phase === "finished") {
        get().pushToast("This piece is finished. Start a new piece to change its glass colour.", "warn");
        return;
      }
      engine.setColour(colour);
      set({ hud: engine.snapshot() });
    },
    setPaused: (paused) => {
      set({ paused });
      if (paused) {
        heldInput.blowing = false;
        heldInput.marvering = false;
        heldInput.pointerHeld = false;
        heldInput.pointerHeldSince = null;
      }
    },
    togglePaused: () => get().setPaused(!get().paused),
    setMuted: (muted) => {
      set({ muted });
      saveSettings(get());
    },
    toggleMuted: () => get().setMuted(!get().muted),
    setQuality: (q) => {
      set({ quality: q });
      saveSettings(get());
      get().pushToast(`Graphics quality: ${q}.`, "info");
    },
    setCameraPreset: (preset) => {
      set({ cameraPreset: preset, inspectorTarget: null, shelfFocusId: null });
    },
    cycleCamera: () => {
      const order: CameraPresetId[] = ["overview", "furnace", "bench", "lehr", "gallery"];
      const idx = order.indexOf(get().cameraPreset);
      set({ cameraPreset: order[(idx + 1) % order.length]!, inspectorTarget: null, shelfFocusId: null });
    },
    resetCamera: () => {
      set({ inspectorTarget: null, shelfFocusId: null, cameraNonce: get().cameraNonce + 1 });
    },
    inspect: (target, focusId = null) =>
      set({ inspectorTarget: target, galleryOpen: false, shelfFocusId: target === "shelf" ? focusId : null }),
    exitInspection: () => set({ inspectorTarget: null }),
    focusOnShelf: (id) =>
      set({
        cameraPreset: "gallery",
        inspectorTarget: null,
        shelfFocusId: id,
        latestSpecimenId: id,
        galleryOpen: false,
      }),
    setGalleryOpen: (open) => set({ galleryOpen: open, helpOpen: open ? false : get().helpOpen }),
    setHelpOpen: (open) => set({ helpOpen: open, galleryOpen: open ? false : get().galleryOpen }),

    startGather: () => {
      engine.startGather();
      flush();
    },
    startReheat: () => {
      engine.startReheat();
      flush();
    },
    startTransfer: () => {
      engine.startTransfer();
      flush();
    },
    toggleAnnealFast: () => {
      engine.setAnnealFast(!engine.annealFast);
      flush();
    },
    applySelectedTool: () => {
      const { selectedTool } = get();
      engine.applyTool(selectedTool, pointerState.u);
      flush();
    },
    applyToolAt: (tool, u) => {
      const next = clamp01(u);
      pointerState.u = next;
      engine.applyTool(tool, next);
      flush();
    },
    pressPrimary: () => {
      const { stage } = engine;
      const { selectedTool, hud } = get();
      const pointerU = pointerState.u;
      if (engine.mode === "guided") {
        switch (stage) {
          case "gather":
            engine.startGather();
            break;
          case "centre":
            heldInput.marvering = true;
            break;
          case "blow":
            heldInput.blowing = true;
            break;
          case "shape":
            engine.applyTool(selectedTool === "marver" ? "block" : selectedTool, pointerU);
            heldInput.pointerHeld = true;
            heldInput.pointerHeldSince = performance.now();
            break;
          case "reheat":
            engine.startReheat();
            break;
          case "finish":
            if (hud.finishChecks.ready) engine.startTransfer();
            else {
              engine.applyTool(selectedTool, pointerU);
              heldInput.pointerHeld = true;
              heldInput.pointerHeldSince = performance.now();
            }
            break;
          case "anneal":
            engine.setAnnealFast(!engine.annealFast);
            break;
          case "reveal":
            engine.resetPiece();
            break;
        }
      } else {
        // Free mode: holding Space always blows when glass is on the pipe.
        if (engine.phase === "gathered" && !engine.busy) heldInput.blowing = true;
        else if (engine.phase === "empty" && !engine.busy) engine.startGather();
        else if (engine.phase === "annealing" && !engine.busy) engine.setAnnealFast(!engine.annealFast);
        else if (engine.phase === "finished" && !engine.busy) engine.resetPiece();
      }
      flush();
    },
    releasePrimary: () => {
      heldInput.blowing = false;
      heldInput.marvering = false;
      heldInput.pointerHeld = false;
      heldInput.pointerHeldSince = null;
    },
    setBlowing: (on) => {
      heldInput.blowing = on;
    },
    setMarvering: (on) => {
      heldInput.marvering = on;
    },
    resetPiece: () => {
      engine.resetPiece();
      flush();
    },

    importSpecimens: (text) => {
      const res = parseSpecimenImport(text, "imported");
      if (!res.ok) {
        get().pushToast(res.error, "warn");
        return false;
      }
      const existing = get().specimens;
      const fresh = res.specimens.filter((s) => !existing.some((e) => e.id === s.id));
      const specimens = [...res.specimens.slice().reverse(), ...existing].slice(0, SIM.maxSpecimens);
      saveSpecimens(specimens);
      set({
        specimens,
        latestSpecimenId: res.specimens[res.specimens.length - 1]!.id,
        cameraPreset: "gallery",
        inspectorTarget: null,
        shelfFocusId: null,
      });
      get().pushToast(
        fresh.length === 1 ? `Restored ${fresh[0]!.name} to the shelf.` : `Restored ${fresh.length} specimens to the shelf.`,
        "good",
      );
      return true;
    },
    addSpecimen: (specimen) => {
      const res = validateSpecimen(specimen, specimen.source ?? "imported");
      if (!res.ok) {
        get().pushToast(res.error, "warn");
        return;
      }
      const existing = get().specimens.filter((s) => s.id !== specimen.id);
      const specimens = [res.specimen, ...existing].slice(0, SIM.maxSpecimens);
      saveSpecimens(specimens);
      set({ specimens, latestSpecimenId: res.specimen.id });
    },
    removeSpecimen: (id) => {
      const specimens = get().specimens.filter((s) => s.id !== id);
      saveSpecimens(specimens);
      set({
        specimens,
        latestSpecimenId: get().latestSpecimenId === id ? (specimens[0]?.id ?? null) : get().latestSpecimenId,
        shelfFocusId: get().shelfFocusId === id ? null : get().shelfFocusId,
      });
    },
    showLatestOnShelf: () =>
      set({ cameraPreset: "gallery", inspectorTarget: null, shelfFocusId: get().latestSpecimenId }),
  };
});

/** Build a specimen-shaped preview for the live piece (used by the HUD mini card). */
export function previewSpecimen(): Specimen {
  const s = engine.snapshot();
  return makeSpecimen({
    radii: cloneRadii(engine.radii),
    heightScale: engine.heightScale,
    wobble: engine.wobble,
    colour: engine.colour,
    intendedForm: engine.form,
    counts: s.strokeCounts,
    annealQuality: s.annealQuality || 0.85,
    peakTemp: s.peakTemp,
    entryTemp: s.annealEntryTemp,
    cycleSeconds: SIM.annealDuration,
    index: engine.serial + 1,
  });
}
