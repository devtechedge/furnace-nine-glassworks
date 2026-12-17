import { K, cloneRadii, isVesselRadii } from "../geometry/vesselProfile";
import {
  COLOUR_IDS,
  FORM_IDS,
  SIM,
  TOOL_IDS,
  type ColourId,
  type FormId,
  type ToolId,
} from "./constants";
import { clamp, clamp01, round } from "./math";
import {
  colourName,
  computeMetrics,
  emptyToolCounts,
  type ToolCounts,
} from "./metrics";

export type SpecimenSource = "local" | "imported" | "shared";

export interface Specimen {
  id: string;
  name: string;
  createdAt: string;
  colour: ColourId;
  form: FormId | "freeform";
  formLabel: string;
  intendedForm: FormId;
  radii: number[];
  heightScale: number;
  wobble: number;
  volumeMl: number;
  heightCm: number;
  diameterCm: number;
  symmetry: number;
  smoothness: number;
  annealQuality: number;
  score: number;
  grade: "S" | "A" | "B" | "C";
  strokes: number;
  toolCounts: ToolCounts;
  peakTemp: number;
  entryTemp: number;
  cycleSeconds: number;
  source: SpecimenSource;
}

export interface SpecimenDraft {
  radii: readonly number[];
  heightScale: number;
  wobble: number;
  colour: ColourId;
  intendedForm: FormId;
  counts: ToolCounts;
  annealQuality: number;
  peakTemp: number;
  entryTemp: number;
  cycleSeconds: number;
  index: number;
  source?: SpecimenSource;
  now?: number;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function pieceId(now: number, index: number): string {
  return `piece-${now.toString(36)}-${pad2(Math.max(0, index))}`;
}

/** Build a complete, self-consistent specimen record from a finished piece. */
export function makeSpecimen(draft: SpecimenDraft): Specimen {
  const now = draft.now ?? Date.now();
  const radii = cloneRadii(draft.radii).map((r) => clamp(r, SIM.minRadius, SIM.maxRadius));
  const heightScale = clamp(draft.heightScale, 0.3, 1.05);
  const wobble = clamp01(draft.wobble);
  const counts = sanitizeCounts(draft.counts);
  const annealQuality = clamp01(draft.annealQuality);
  const metrics = computeMetrics(radii, heightScale, wobble, draft.intendedForm, counts, annealQuality);
  const serial = Math.max(1, Math.round(draft.index));
  return {
    id: pieceId(now, serial),
    name: `${colourName(draft.colour)} ${metrics.formLabel} No. ${serial}`,
    createdAt: new Date(now).toISOString(),
    colour: draft.colour,
    form: metrics.form,
    formLabel: metrics.formLabel,
    intendedForm: draft.intendedForm,
    radii,
    heightScale: round(heightScale, 4),
    wobble: round(wobble, 4),
    volumeMl: metrics.volumeMl,
    heightCm: metrics.heightCm,
    diameterCm: metrics.diameterCm,
    symmetry: metrics.symmetry,
    smoothness: metrics.smoothness,
    annealQuality: round(annealQuality, 3),
    score: metrics.score,
    grade: metrics.grade,
    strokes: metrics.strokes,
    toolCounts: counts,
    peakTemp: Math.round(draft.peakTemp),
    entryTemp: Math.round(draft.entryTemp),
    cycleSeconds: Math.round(draft.cycleSeconds),
    source: draft.source ?? "local",
  };
}

export function sanitizeCounts(raw: unknown): ToolCounts {
  const counts = emptyToolCounts();
  if (raw && typeof raw === "object") {
    for (const id of TOOL_IDS) {
      const v = (raw as Record<string, unknown>)[id];
      if (typeof v === "number" && Number.isFinite(v)) counts[id] = clamp(Math.round(v), 0, 999);
    }
  }
  return counts;
}

export function sanitizeName(raw: string): string {
  // Strip control characters and collapse whitespace, then bound the length.
  let out = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 32;
    if (code < 32 || code === 127) continue;
    out += ch;
  }
  out = out.replace(/\s+/g, " ").trim();
  if (out.length > 60) out = out.slice(0, 60).trim();
  return out || "Untitled piece";
}

export function sanitizeId(raw: unknown, fallback: string): string {
  if (typeof raw === "string" && /^[a-z0-9-]{3,48}$/i.test(raw)) return raw;
  return fallback;
}

function parseIsoDate(raw: unknown, fallbackMs: number): string {
  if (typeof raw === "string") {
    const t = Date.parse(raw);
    if (Number.isFinite(t) && t > Date.UTC(2020, 0, 1) && t < Date.UTC(2100, 0, 1)) {
      return new Date(t).toISOString();
    }
  }
  return new Date(fallbackMs).toISOString();
}

export type ValidationResult =
  | { ok: true; specimen: Specimen }
  | { ok: false; error: string };

/**
 * Validate an untrusted specimen object. Geometry is bounds-checked, every
 * derived metric is recomputed from the profile, and strings are sanitized.
 */
export function validateSpecimen(raw: unknown, source: SpecimenSource = "imported"): ValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Specimen must be a JSON object." };
  }
  const obj = raw as Record<string, unknown>;
  const radiiRaw = obj.radii;
  if (!isVesselRadii(radiiRaw)) {
    return { ok: false, error: `Specimen profile must hold ${K} radii between ${SIM.minRadius} and ${SIM.maxRadius}.` };
  }
  const radii = cloneRadii(radiiRaw);

  const heightRaw = obj.heightScale;
  if (typeof heightRaw !== "number" || !Number.isFinite(heightRaw) || heightRaw < 0.3 || heightRaw > 1.05) {
    return { ok: false, error: "Specimen heightScale must be between 0.3 and 1.05." };
  }
  const wobble =
    typeof obj.wobble === "number" && Number.isFinite(obj.wobble) ? clamp01(obj.wobble) : 0;
  const colour: ColourId = COLOUR_IDS.includes(obj.colour as ColourId) ? (obj.colour as ColourId) : "amber";
  const intendedForm: FormId = FORM_IDS.includes(obj.intendedForm as FormId)
    ? (obj.intendedForm as FormId)
    : FORM_IDS.includes(obj.form as FormId)
      ? (obj.form as FormId)
      : "bottle";
  const counts = sanitizeCounts(obj.toolCounts);
  const annealQuality =
    typeof obj.annealQuality === "number" && Number.isFinite(obj.annealQuality)
      ? clamp01(obj.annealQuality)
      : 0.8;
  const now = Date.now();
  const metrics = computeMetrics(radii, heightRaw, wobble, intendedForm, counts, annealQuality);
  const finalForm = FORM_IDS.includes(obj.form as FormId)
    ? (obj.form as FormId)
    : metrics.form;
  const formLabel =
    finalForm === "freeform"
      ? "Freeform vessel"
      : typeof obj.formLabel === "string" && obj.formLabel.trim().length > 0
        ? sanitizeName(obj.formLabel)
        : metrics.formLabel;
  const numberOr = (v: unknown, fallback: number, lo: number, hi: number) =>
    typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : fallback;

  const specimen: Specimen = {
    id: sanitizeId(obj.id, pieceId(now, 99)),
    name: sanitizeName(typeof obj.name === "string" ? obj.name : `Imported ${colourName(colour)} vessel`),
    createdAt: parseIsoDate(obj.createdAt, now),
    colour,
    form: finalForm,
    formLabel,
    intendedForm,
    radii,
    heightScale: round(heightRaw, 4),
    wobble: round(wobble, 4),
    volumeMl: metrics.volumeMl,
    heightCm: metrics.heightCm,
    diameterCm: metrics.diameterCm,
    symmetry: metrics.symmetry,
    smoothness: metrics.smoothness,
    annealQuality: round(annealQuality, 3),
    score: metrics.score,
    grade: metrics.grade,
    strokes: metrics.strokes,
    toolCounts: counts,
    peakTemp: Math.round(numberOr(obj.peakTemp, 1180, 0, 1400)),
    entryTemp: Math.round(numberOr(obj.entryTemp, 560, 0, 1400)),
    cycleSeconds: Math.round(numberOr(obj.cycleSeconds, SIM.annealDuration, 0, 3600)),
    source,
  };
  return { ok: true, specimen };
}

export function serializeSpecimen(specimen: Specimen): string {
  return JSON.stringify(specimen, null, 2);
}

export type ImportResult =
  | { ok: true; specimens: Specimen[] }
  | { ok: false; error: string };

/** Parse a user supplied JSON document containing one specimen or a list. */
export function parseSpecimenImport(text: string, source: SpecimenSource = "imported"): ImportResult {
  if (typeof text !== "string") return { ok: false, error: "Import needs JSON text." };
  const trimmed = text.trim();
  if (trimmed.length === 0) return { ok: false, error: "Paste a specimen JSON document first." };
  if (trimmed.length > 60000) return { ok: false, error: "Import is too large (60,000 character limit)." };
  let data: unknown;
  try {
    data = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: "That is not valid JSON." };
  }
  let list: unknown[];
  if (Array.isArray(data)) list = data;
  else if (data && typeof data === "object" && Array.isArray((data as Record<string, unknown>).specimens)) {
    list = (data as Record<string, unknown>).specimens as unknown[];
  } else list = [data];
  if (list.length === 0) return { ok: false, error: "No specimens found in that JSON." };
  if (list.length > SIM.maxSpecimens) {
    return { ok: false, error: `A single import can hold at most ${SIM.maxSpecimens} specimens.` };
  }
  const out: Specimen[] = [];
  for (let i = 0; i < list.length; i++) {
    const res = validateSpecimen(list[i], source);
    if (!res.ok) return { ok: false, error: `Specimen ${i + 1}: ${res.error}` };
    out.push(res.specimen);
  }
  return { ok: true, specimens: out };
}

// ---------------------------------------------------------------------------
// Share links: a bounded, compact blueprint carried in the query string.
// ---------------------------------------------------------------------------

interface SharePayload {
  v: 1;
  c: ColourId;
  f: FormId;
  r: number[];
  h: number;
  w: number;
  q: number;
  s: number;
  n: string;
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(token: string): string | null {
  if (!/^[A-Za-z0-9_-]{8,1024}$/.test(token)) return null;
  try {
    const padded = token.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((token.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/** Encode just the shape blueprint of a specimen into a bounded token. */
export function encodeShareToken(specimen: Pick<Specimen, "colour" | "intendedForm" | "radii" | "heightScale" | "wobble" | "annealQuality" | "strokes"> & { name?: string }): string {
  const payload: SharePayload = {
    v: 1,
    c: specimen.colour,
    f: specimen.intendedForm,
    r: specimen.radii.slice(0, K).map((r) => round(r, 4)),
    h: round(specimen.heightScale, 3),
    w: round(specimen.wobble, 3),
    q: round(specimen.annealQuality, 2),
    s: 0,
    n: sanitizeName(specimen.name ?? "Shared piece").slice(0, 40),
  };
  return toBase64Url(JSON.stringify(payload));
}

/** Decode and validate a share token. Anything malformed returns null. */
export function decodeShareToken(token: string): Specimen | null {
  const text = fromBase64Url(token.trim());
  if (!text) return null;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const p = data as Record<string, unknown>;
  if (p.v !== 1) return null;
  const res = validateSpecimen(
    {
      name: p.n,
      colour: p.c,
      form: p.f,
      intendedForm: p.f,
      radii: p.r,
      heightScale: p.h,
      wobble: p.w,
      annealQuality: p.q,
      strokes: 0,
      source: "shared",
    },
    "shared",
  );
  return res.ok ? res.specimen : null;
}

export function buildShareUrl(specimen: Specimen, origin: string, pathname: string): string {
  const token = encodeShareToken({ ...specimen, strokes: specimen.strokes });
  return `${origin.replace(/\/$/, "")}${pathname}?piece=${token}`;
}

/** Read the share token out of a query string, if present. */
export function readShareTokenFromSearch(search: string): Specimen | null {
  try {
    const params = new URLSearchParams(search);
    const token = params.get("piece");
    if (!token) return null;
    return decodeShareToken(token);
  } catch {
    return null;
  }
}
