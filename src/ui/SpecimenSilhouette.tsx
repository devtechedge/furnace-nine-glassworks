import { useMemo } from "react";
import { SIM, type ColourId } from "../simulation/constants";
import { GLASS_TINTS } from "../materials/materials";
import { sampleKnotProfile } from "../geometry/vesselProfile";

interface SilhouetteProps {
  radii: readonly number[];
  heightScale: number;
  colour: ColourId;
  wobble?: number;
  size?: number;
  className?: string;
}

/**
 * Flat vector silhouette of a vessel profile for gallery cards and the reveal
 * panel. Shares the same sampled knot curve as the 3D geometry.
 */
export function SpecimenSilhouette({ radii, heightScale, colour, wobble = 0, size = 64, className }: SilhouetteProps) {
  const { path, gradId } = useMemo(() => {
    const N = 26;
    const sampled = new Float64Array(N);
    sampleKnotProfile(radii, N, sampled);
    const H = SIM.vesselHeight * Math.max(0.3, heightScale);
    const maxR = Math.max(0.15, ...sampled);
    const W = 64;
    const viewH = 76;
    const scale = Math.min((W - 14) / (maxR * 2), (viewH - 12) / H);
    const cx = W / 2;
    const baseY = viewH - 6;
    const pts: string[] = [];
    // Right side going up from base to rim.
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const oval = 1 + wobble * 0.17;
      const x = cx + sampled[i]! * scale * oval;
      const y = baseY - u * H * scale;
      pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    // Left side going back down.
    for (let i = N - 1; i >= 0; i--) {
      const u = i / (N - 1);
      const oval = 1 - wobble * 0.17;
      const x = cx + sampled[i]! * scale * oval * -1;
      const y = baseY - u * H * scale;
      pts.push(`L${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    pts.push("Z");
    return { path: pts.join(" "), gradId: `sil-${colour}` };
  }, [radii, heightScale, colour, wobble]);

  const tint = GLASS_TINTS[colour];
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 76" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tint.css} stopOpacity="0.95" />
          <stop offset="0.55" stopColor={tint.color} stopOpacity="0.8" />
          <stop offset="1" stopColor={tint.attenuation} stopOpacity="0.92" />
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="71" rx="18" ry="3" fill="#000" opacity="0.45" />
      <path d={path} fill={`url(#${gradId})`} stroke="rgba(255,236,205,0.55)" strokeWidth="0.9" strokeLinejoin="round" />
      <path d={path} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.6" strokeDasharray="10 24" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}
