import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FORM_BLUEPRINTS, cloneRadii } from "../geometry/vesselProfile";
import { SIM } from "../simulation/constants";
import { encodeShareToken, makeSpecimen, serializeSpecimen, type Specimen } from "../simulation/specimen";
import { engine, heldInput, useHotshop } from "../state/store";
import { heldPointerSeconds } from "../state/pointer";

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  get length(): number {
    return this.map.size;
  }
}

function sampleSpecimen(overrides: Partial<Specimen> = {}, index = 1): Specimen {
  return {
    ...makeSpecimen({
      radii: cloneRadii(FORM_BLUEPRINTS.bottle.radii),
      heightScale: FORM_BLUEPRINTS.bottle.height,
      wobble: 0.02,
      colour: "amber",
      intendedForm: "bottle",
      counts: { block: 2, jacks: 1, shears: 0, paddle: 0, marver: 1 },
      annealQuality: 0.92,
      peakTemp: 1180,
      entryTemp: 560,
      cycleSeconds: 30,
      index,
      now: 1_800_000_000_000 + index * 1000,
    }),
    ...overrides,
  };
}

let storage: MemoryStorage;
let location: { search: string; href: string; origin: string; pathname: string };
let history: { replaceState: ReturnType<typeof vi.fn> };
let win: Record<string, unknown>;

function seedStore(specimens: Specimen[] = []): void {
  useHotshop.setState({
    specimens,
    latestSpecimenId: specimens[0]?.id ?? null,
    cameraPreset: "overview",
    cameraNonce: 0,
    inspectorTarget: null,
    shelfFocusId: null,
    galleryOpen: false,
    helpOpen: false,
    toasts: [],
    selectedTool: "block",
    paused: false,
    muted: false,
    ready: false,
    quality: "high",
    fps: 60,
    pointerU: 0.55,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  storage = new MemoryStorage();
  vi.stubGlobal("localStorage", storage);
  location = { search: "", href: "http://localhost:4173/", origin: "http://localhost:4173", pathname: "/" };
  history = { replaceState: vi.fn() };
  win = {
    setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms) as unknown as number,
    clearTimeout: (id: number) => clearTimeout(id),
    matchMedia: () => ({ matches: false }),
    location,
    history,
  };
  vi.stubGlobal("window", win);

  engine.drainEvents();
  engine.setMode("guided");
  engine.resetPiece();
  engine.drainEvents();
  engine.colour = "amber";
  engine.form = "bottle";
  engine.rotation = SIM.defaultRotation;
  engine.targetPressure = SIM.defaultPressure;
  engine.annealFast = false;
  heldInput.blowing = false;
  heldInput.marvering = false;
  heldInput.pointerHeld = false;
  heldInput.pointerHeldSince = null;
  seedStore();
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("store: inspection and gallery focus", () => {
  it("sets shelf focus only for shelf inspection targets", () => {
    const st = useHotshop.getState();
    useHotshop.setState({ galleryOpen: true });
    st.inspect("shelf", "piece-a");
    expect(useHotshop.getState().inspectorTarget).toBe("shelf");
    expect(useHotshop.getState().shelfFocusId).toBe("piece-a");
    expect(useHotshop.getState().galleryOpen).toBe(false);

    st.inspect("vessel");
    expect(useHotshop.getState().inspectorTarget).toBe("vessel");
    expect(useHotshop.getState().shelfFocusId).toBeNull();

    st.inspect("shelf", "piece-b");
    st.inspect("lehr", "piece-b");
    expect(useHotshop.getState().shelfFocusId).toBeNull();
  });

  it("focusOnShelf moves the camera, closes overlays and marks the piece latest", () => {
    useHotshop.setState({ galleryOpen: true, inspectorTarget: "lehr" });
    useHotshop.getState().focusOnShelf("piece-z");
    const s = useHotshop.getState();
    expect(s.cameraPreset).toBe("gallery");
    expect(s.inspectorTarget).toBeNull();
    expect(s.shelfFocusId).toBe("piece-z");
    expect(s.latestSpecimenId).toBe("piece-z");
    expect(s.galleryOpen).toBe(false);
  });

  it("manual camera changes clear the shelf focus, except exitInspection", () => {
    useHotshop.setState({ shelfFocusId: "piece-a", inspectorTarget: "shelf" });
    useHotshop.getState().exitInspection();
    expect(useHotshop.getState().inspectorTarget).toBeNull();
    // Closing the inspector keeps the camera settled on the focused piece.
    expect(useHotshop.getState().shelfFocusId).toBe("piece-a");

    useHotshop.getState().setCameraPreset("bench");
    expect(useHotshop.getState().cameraPreset).toBe("bench");
    expect(useHotshop.getState().shelfFocusId).toBeNull();

    useHotshop.setState({ shelfFocusId: "piece-a", cameraPreset: "gallery" });
    useHotshop.getState().cycleCamera();
    expect(useHotshop.getState().cameraPreset).toBe("overview");
    expect(useHotshop.getState().shelfFocusId).toBeNull();

    useHotshop.setState({ shelfFocusId: "piece-a", inspectorTarget: "shelf", cameraNonce: 2 });
    useHotshop.getState().resetCamera();
    expect(useHotshop.getState().cameraNonce).toBe(3);
    expect(useHotshop.getState().shelfFocusId).toBeNull();
    expect(useHotshop.getState().inspectorTarget).toBeNull();
  });

  it("shows the newest piece focused on the shelf", () => {
    useHotshop.setState({ specimens: [sampleSpecimen({}, 2), sampleSpecimen({}, 1)], latestSpecimenId: "newest-id" });
    useHotshop.setState({ inspectorTarget: "lehr" });
    useHotshop.getState().showLatestOnShelf();
    const s = useHotshop.getState();
    expect(s.cameraPreset).toBe("gallery");
    expect(s.inspectorTarget).toBeNull();
    expect(s.shelfFocusId).toBe("newest-id");
  });
});

describe("store: controls and persistence", () => {
  it("switches between guided and free mode and persists the choice", () => {
    useHotshop.getState().setMode("free");
    expect(engine.mode).toBe("free");
    expect(useHotshop.getState().hud.mode).toBe("free");
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/Free exploration on/);
    expect(JSON.parse(storage.getItem(SIM.settingsKey)!).mode).toBe("free");

    useHotshop.getState().setMode("guided");
    expect(engine.mode).toBe("guided");
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/Guided shift on/);
    expect(JSON.parse(storage.getItem(SIM.settingsKey)!).mode).toBe("guided");
  });

  it("selects tools and closes any open inspector", () => {
    useHotshop.setState({ inspectorTarget: "lehr" });
    useHotshop.getState().setSelectedTool("jacks");
    expect(useHotshop.getState().selectedTool).toBe("jacks");
    expect(useHotshop.getState().inspectorTarget).toBeNull();
    expect(JSON.parse(storage.getItem(SIM.settingsKey)!).selectedTool).toBe("jacks");
  });

  it("clamps rotation and pressure before they reach the engine", () => {
    useHotshop.getState().setRotation(-20);
    expect(engine.rotation).toBe(SIM.rotationMin);
    expect(useHotshop.getState().hud.rotation).toBe(SIM.rotationMin);
    useHotshop.getState().setRotation(999);
    expect(engine.rotation).toBe(SIM.rotationMax);
    useHotshop.getState().setRotation(62);
    expect(engine.rotation).toBe(62);

    useHotshop.getState().setPressure(3.4);
    expect(engine.targetPressure).toBe(1);
    expect(useHotshop.getState().hud.targetPressure).toBe(1);
    useHotshop.getState().setPressure(-0.5);
    expect(engine.targetPressure).toBe(0);
    useHotshop.getState().setPressure(0.4);
    expect(engine.targetPressure).toBeCloseTo(0.4, 5);
  });

  it("pauses motion and releases held inputs", () => {
    heldInput.blowing = true;
    heldInput.marvering = true;
    heldInput.pointerHeld = true;
    useHotshop.getState().setPaused(true);
    expect(useHotshop.getState().paused).toBe(true);
    expect(heldInput.blowing).toBe(false);
    expect(heldInput.marvering).toBe(false);
    expect(heldInput.pointerHeld).toBe(false);
    useHotshop.getState().togglePaused();
    expect(useHotshop.getState().paused).toBe(false);
  });

  it("mutes and changes quality with persisted settings", () => {
    useHotshop.getState().toggleMuted();
    expect(useHotshop.getState().muted).toBe(true);
    expect(JSON.parse(storage.getItem(SIM.settingsKey)!).muted).toBe(true);
    useHotshop.getState().setMuted(false);
    expect(useHotshop.getState().muted).toBe(false);

    useHotshop.getState().setQuality("medium");
    expect(useHotshop.getState().quality).toBe("medium");
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/Graphics quality: medium/);
    expect(JSON.parse(storage.getItem(SIM.settingsKey)!).quality).toBe("medium");
  });

  it("guards colour and form once the piece is finished or annealing", () => {
    useHotshop.getState().setColour("cobalt");
    expect(engine.colour).toBe("cobalt");
    expect(useHotshop.getState().hud.colour).toBe("cobalt");

    engine.phase = "finished";
    useHotshop.getState().setColour("seagreen");
    expect(engine.colour).toBe("cobalt");
    expect(useHotshop.getState().toasts.at(-1)?.tone).toBe("warn");
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/finished/);

    useHotshop.getState().setForm("vase");
    expect(engine.form).toBe("vase");
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/Narrow-necked vase/);

    engine.phase = "annealing";
    useHotshop.getState().setForm("bulbous");
    expect(engine.form).toBe("vase");
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/already in the lehr/);
    engine.phase = "empty";
  });

  it("toggles fast annealing and reflects engine events after flushing", () => {
    expect(useHotshop.getState().hud.annealFast).toBe(false);
    useHotshop.getState().toggleAnnealFast();
    expect(engine.annealFast).toBe(true);
    expect(useHotshop.getState().hud.annealFast).toBe(true);
    useHotshop.getState().toggleAnnealFast();
    expect(useHotshop.getState().hud.annealFast).toBe(false);

    // Starting a gather emits a camera cue and a stage event that flush applies.
    useHotshop.setState({ cameraPreset: "bench", shelfFocusId: "piece-a" });
    useHotshop.getState().startGather();
    expect(engine.activityKind).toBe("gather");
    expect(useHotshop.getState().hud.activityKind).toBe("gather");
    expect(useHotshop.getState().cameraPreset).toBe("furnace");
    expect(useHotshop.getState().shelfFocusId).toBeNull();
  });

  it("dismisses toasts automatically after the timeout", () => {
    useHotshop.getState().pushToast("Test toast", "info");
    expect(useHotshop.getState().toasts).toHaveLength(1);
    vi.advanceTimersByTime(4300);
    expect(useHotshop.getState().toasts).toHaveLength(0);
  });

  it("runs the free-mode primary action through gather, blow, anneal and reset", () => {
    useHotshop.getState().setMode("free");
    expect(useHotshop.getState().hud.mode).toBe("free");

    // Empty bench: the primary action starts a gather.
    useHotshop.getState().pressPrimary();
    expect(engine.activityKind).toBe("gather");
    expect(useHotshop.getState().hud.activityKind).toBe("gather");

    // Let the gather finish on the pipe, then the primary action holds the blow.
    for (let i = 0; i < 60; i++) engine.update(0.05, { blowing: false, marvering: false, pointerHeld: false, tool: "block", pointerU: 0.5, running: true });
    useHotshop.getState().flush();
    expect(useHotshop.getState().hud.phase).toBe("gathered");
    useHotshop.getState().pressPrimary();
    expect(heldInput.blowing).toBe(true);
    useHotshop.getState().releasePrimary();
    expect(heldInput.blowing).toBe(false);

    // Annealing: the primary action toggles the lehr speed instead of blowing.
    engine.phase = "annealing";
    engine.annealFast = false;
    useHotshop.getState().pressPrimary();
    expect(engine.annealFast).toBe(true);
    expect(useHotshop.getState().hud.annealFast).toBe(true);

    // Finished: the primary action clears the pipe for the next piece.
    engine.phase = "finished";
    useHotshop.getState().pressPrimary();
    expect(engine.phase).toBe("empty");
    expect(useHotshop.getState().hud.phase).toBe("empty");
    // The successful reset also brings the bench camera back.
    expect(useHotshop.getState().cameraPreset).toBe("bench");
  });
});

describe("store: specimen archive", () => {
  it("imports valid JSON documents and moves to the gallery", () => {
    const a = sampleSpecimen({ id: "imp-a", name: "Imported A" }, 1);
    const b = sampleSpecimen({ id: "imp-b", name: "Imported B", colour: "cobalt" }, 2);
    useHotshop.setState({ cameraPreset: "bench", inspectorTarget: "vessel", shelfFocusId: "old" });

    const ok = useHotshop.getState().importSpecimens(JSON.stringify({ specimens: [a, b] }));
    expect(ok).toBe(true);
    const s = useHotshop.getState();
    expect(s.specimens.map((x) => x.id)).toEqual(["imp-b", "imp-a"]);
    expect(s.latestSpecimenId).toBe("imp-b");
    expect(s.cameraPreset).toBe("gallery");
    expect(s.inspectorTarget).toBeNull();
    expect(s.shelfFocusId).toBeNull();
    expect(s.toasts.at(-1)?.tone).toBe("good");
    expect(s.toasts.at(-1)?.message).toBe("Restored 2 specimens to the shelf.");
    expect(JSON.parse(storage.getItem(SIM.storageKey)!)).toHaveLength(2);

    // Importing a single exported specimen again appends it ahead of the rest.
    const c = sampleSpecimen({ id: "imp-c", name: "Imported C", colour: "seagreen" }, 3);
    expect(useHotshop.getState().importSpecimens(serializeSpecimen(c))).toBe(true);
    expect(useHotshop.getState().specimens.map((x) => x.id)).toEqual(["imp-c", "imp-b", "imp-a"]);
    expect(useHotshop.getState().toasts.at(-1)?.message).toBe("Restored Imported C to the shelf.");
  });

  it("rejects malformed or unsafe import documents without touching the archive", () => {
    const before = [sampleSpecimen({ id: "keep-me" }, 1)];
    seedStore(before);
    const st = useHotshop.getState();

    expect(st.importSpecimens("{not json")).toBe(false);
    expect(useHotshop.getState().toasts.at(-1)?.message).toBe("That is not valid JSON.");

    expect(st.importSpecimens("")).toBe(false);
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/Paste a specimen/);

    const badRadii = JSON.stringify({ ...sampleSpecimen({ id: "bad" }), radii: [0.2, 0.2] });
    expect(st.importSpecimens(badRadii)).toBe(false);
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/Specimen 1: Specimen profile must hold 12 radii/);

    const tooLarge = "x".repeat(60001);
    expect(st.importSpecimens(tooLarge)).toBe(false);
    expect(useHotshop.getState().toasts.at(-1)?.message).toMatch(/too large/);

    expect(useHotshop.getState().specimens.map((x) => x.id)).toEqual(["keep-me"]);
    expect(storage.getItem(SIM.storageKey)).toBeNull();
  });

  it("caps the archive at the storage limit, keeping the newest pieces", () => {
    const batch = Array.from({ length: SIM.maxSpecimens }, (_, i) => sampleSpecimen({ id: `imp-${i}` }, i + 1));
    expect(useHotshop.getState().importSpecimens(JSON.stringify({ specimens: batch }))).toBe(true);
    expect(useHotshop.getState().specimens).toHaveLength(SIM.maxSpecimens);
    // Imports are reversed so the last document entry lands at the front.
    expect(useHotshop.getState().specimens[0]!.id).toBe(`imp-${SIM.maxSpecimens - 1}`);

    // One more single import pushes the oldest piece out of the archive.
    expect(useHotshop.getState().importSpecimens(serializeSpecimen(sampleSpecimen({ id: "imp-new" }, 99)))).toBe(true);
    const ids = useHotshop.getState().specimens.map((x) => x.id);
    expect(ids).toHaveLength(SIM.maxSpecimens);
    expect(ids[0]).toBe("imp-new");
    expect(ids.at(-1)).toBe("imp-1");
    expect(JSON.parse(storage.getItem(SIM.storageKey)!)).toHaveLength(SIM.maxSpecimens);
  });

  it("removes a piece and clears focus or latest pointers that referenced it", () => {
    const a = sampleSpecimen({ id: "piece-a" }, 1);
    const b = sampleSpecimen({ id: "piece-b" }, 2);
    const c = sampleSpecimen({ id: "piece-c" }, 3);
    seedStore([c, b, a]);
    useHotshop.setState({ latestSpecimenId: "piece-c", shelfFocusId: "piece-c" });
    useHotshop.getState().removeSpecimen("piece-c");
    expect(useHotshop.getState().specimens.map((x) => x.id)).toEqual(["piece-b", "piece-a"]);
    expect(useHotshop.getState().latestSpecimenId).toBe("piece-b");
    expect(useHotshop.getState().shelfFocusId).toBeNull();
    expect(JSON.parse(storage.getItem(SIM.storageKey)!).map((x: Specimen) => x.id)).toEqual(["piece-b", "piece-a"]);

    // Removing an unrelated piece leaves focus on the piece being viewed.
    useHotshop.setState({ shelfFocusId: "piece-b", latestSpecimenId: "piece-b" });
    useHotshop.getState().removeSpecimen("piece-a");
    expect(useHotshop.getState().shelfFocusId).toBe("piece-b");
    expect(useHotshop.getState().latestSpecimenId).toBe("piece-b");
  });

  it("adds a validated specimen at the front and rejects invalid ones", () => {
    seedStore([sampleSpecimen({ id: "piece-a" }, 1)]);
    const next = sampleSpecimen({ id: "piece-b" }, 2);
    useHotshop.getState().addSpecimen({ ...next, source: "imported" });
    expect(useHotshop.getState().specimens.map((x) => x.id)).toEqual(["piece-b", "piece-a"]);
    expect(useHotshop.getState().latestSpecimenId).toBe("piece-b");

    useHotshop.getState().addSpecimen({ ...next, id: "broken", radii: [] });
    expect(useHotshop.getState().specimens.map((x) => x.id)).toEqual(["piece-b", "piece-a"]);
    expect(useHotshop.getState().toasts.at(-1)?.tone).toBe("warn");
  });
});

describe("pointer hold timing", () => {
  it("counts only the held suffix of a frame so slow frames cannot replay a tap", () => {
    expect(heldPointerSeconds(0.05, 1000, null)).toBe(0.05);
    expect(heldPointerSeconds(0.6, 1000, 997)).toBeCloseTo(0.003, 6);
    expect(heldPointerSeconds(0.6, 1000, 300)).toBe(0.6);
    expect(heldPointerSeconds(0.6, 1000, 1200)).toBe(0);
  });

  it("timestamps guided shaping holds and clears them on release or pause", () => {
    engine.phase = "gathered";
    engine.stage = "shape";
    engine.temperature = SIM.gatherTemp;
    engine.shapeStrokes = 0;
    useHotshop.getState().setSelectedTool("block");

    useHotshop.getState().pressPrimary();
    expect(heldInput.pointerHeld).toBe(true);
    expect(heldInput.pointerHeldSince).not.toBeNull();
    expect(engine.shapeStrokes).toBe(1);
    useHotshop.getState().releasePrimary();
    expect(heldInput.pointerHeld).toBe(false);
    expect(heldInput.pointerHeldSince).toBeNull();

    useHotshop.getState().pressPrimary();
    expect(heldInput.pointerHeldSince).not.toBeNull();
    useHotshop.getState().setPaused(true);
    expect(heldInput.pointerHeld).toBe(false);
    expect(heldInput.pointerHeldSince).toBeNull();
  });
});

describe("store: init and persistence restore", () => {
  it("restores saved specimens, settings and the shared piece in the URL", () => {
    const savedA = sampleSpecimen({ id: "saved-a", name: "Saved A" }, 1);
    const savedB = sampleSpecimen({ id: "saved-b", name: "Saved B", colour: "seagreen" }, 2);
    storage.setItem(SIM.storageKey, JSON.stringify([savedA, savedB]));
    storage.setItem(
      SIM.settingsKey,
      JSON.stringify({ muted: true, quality: "medium", mode: "free", selectedTool: "jacks" }),
    );
    const shared = sampleSpecimen({ id: "shared-c", name: "Shared C", colour: "cobalt" }, 3);
    const token = encodeShareToken(shared);
    location.search = `?piece=${token}`;
    location.href = `http://localhost:4173/?piece=${token}`;

    useHotshop.getState().init();

    const s = useHotshop.getState();
    expect(s.ready).toBe(true);
    expect(s.muted).toBe(true);
    expect(s.quality).toBe("medium");
    expect(s.selectedTool).toBe("jacks");
    expect(engine.mode).toBe("free");
    expect(engine.serial).toBe(2);
    expect(s.specimens).toHaveLength(3);
    const sharedPiece = s.specimens[0]!;
    expect(sharedPiece.source).toBe("shared");
    expect(sharedPiece.name).toBe("Shared C");
    expect(sharedPiece.colour).toBe("cobalt");
    expect(sharedPiece.id).toMatch(/^piece-/);
    expect(sharedPiece.id).not.toBe("saved-a");
    expect(s.latestSpecimenId).toBe(sharedPiece.id);
    expect(s.toasts.at(-1)?.message).toMatch(/Shared piece restored: Shared C/);
    // The share token is stripped from the address bar after restore.
    expect(history.replaceState).toHaveBeenCalledTimes(1);
    expect(String(history.replaceState.mock.calls[0]![2])).not.toContain("piece=");
    // The restored archive including the shared piece is persisted.
    expect(JSON.parse(storage.getItem(SIM.storageKey)!)).toHaveLength(3);
  });

  it("warns and starts clean when a share token is invalid", () => {
    location.search = "?piece=not-a-valid-token";
    location.href = "http://localhost:4173/?piece=not-a-valid-token";
    useHotshop.getState().init();
    const s = useHotshop.getState();
    expect(s.ready).toBe(true);
    expect(s.specimens).toHaveLength(0);
    expect(s.toasts.at(-1)?.tone).toBe("warn");
    expect(s.toasts.at(-1)?.message).toMatch(/invalid/);
  });

  it("honours a valid quality search parameter over saved settings", () => {
    storage.setItem(SIM.settingsKey, JSON.stringify({ quality: "low" }));
    location.search = "?quality=high";
    location.href = "http://localhost:4173/?quality=high";
    useHotshop.getState().init();
    expect(useHotshop.getState().quality).toBe("high");
    expect(useHotshop.getState().ready).toBe(true);
  });

  it("ignores corrupted stored settings and specimens", () => {
    storage.setItem(SIM.storageKey, "{broken");
    storage.setItem(SIM.settingsKey, "{broken");
    useHotshop.getState().init();
    const s = useHotshop.getState();
    expect(s.ready).toBe(true);
    expect(s.specimens).toHaveLength(0);
    expect(s.quality).toBe("high");
    expect(s.muted).toBe(false);
  });

  it("is idempotent once initialised", () => {
    useHotshop.getState().init();
    const calls = history.replaceState.mock.calls.length;
    useHotshop.setState({ muted: false });
    useHotshop.getState().init();
    expect(useHotshop.getState().muted).toBe(false);
    expect(history.replaceState.mock.calls.length).toBe(calls);
  });
});
