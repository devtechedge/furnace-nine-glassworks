import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import type { QualityTier } from "../state/store";

/**
 * Selective bloom, gentle vignette and ACES tone mapping for the higher quality
 * tiers. The low tier skips the composer entirely and relies on the renderer's
 * own tone mapping, which keeps software rasterisers responsive.
 */
export function Post({ quality }: { quality: QualityTier }) {
  if (quality === "low") return null;
  return (
    <EffectComposer multisampling={quality === "high" ? 2 : 0} enableNormalPass={false}>
      <Bloom
        mipmapBlur
        luminanceThreshold={1.02}
        luminanceSmoothing={0.22}
        intensity={quality === "high" ? 0.62 : 0.5}
        radius={0.74}
      />
      <Vignette offset={0.24} darkness={0.52} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  );
}
