import { SIM } from "../simulation/constants";
import { useHotshop, type QualityTier } from "../state/store";

/**
 * Pick the starting quality tier: explicit URL param, then stored preference,
 * then a best-effort renderer probe that drops software rasterisers to low.
 */
export function detectQuality(): QualityTier {
  try {
    const q = new URLSearchParams(window.location.search).get("quality");
    if (q === "high" || q === "medium" || q === "low") return q;
  } catch {
    // Ignore URL failures.
  }
  try {
    const raw = localStorage.getItem(SIM.settingsKey);
    if (raw) {
      const data = JSON.parse(raw) as { quality?: string };
      if (data.quality === "high" || data.quality === "medium" || data.quality === "low") return data.quality;
    }
  } catch {
    // Ignore storage failures.
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return "low";
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const renderer = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const lose = gl.getExtension("WEBGL_lose_context");
    lose?.loseContext();
    if (/swiftshader|llvmpipe|software|basic render|softpipe/i.test(renderer)) return "low";
    if (typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 8) <= 2) return "medium";
  } catch {
    return "low";
  }
  return "high";
}

/** Apply detected quality before the first canvas mounts. */
export function applyDetectedQuality(): void {
  const q = detectQuality();
  if (useHotshop.getState().quality !== q) useHotshop.setState({ quality: q });
}
