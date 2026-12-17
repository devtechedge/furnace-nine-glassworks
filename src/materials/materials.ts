import * as THREE from "three";
import { getTextures } from "./textures";

/**
 * Shared PBR material library. Every material is cached by its parameters so
 * dozens of meshes share one GPU program and texture set.
 */

const cache = new Map<string, THREE.MeshStandardMaterial>();

function repeatTex(tex: THREE.Texture, rx: number, ry: number): THREE.Texture {
  const t = tex.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

function remember(key: string, make: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const existing = cache.get(key);
  if (existing) return existing;
  const mat = make();
  cache.set(key, mat);
  return mat;
}

export type BrickVariant = "warm" | "sooty" | "hot" | "dark";

export const M = {
  /** Refractory brick. rx/ry are texture repeats across the surface UVs. */
  brick(rx = 2, ry = 1, variant: BrickVariant = "warm"): THREE.MeshStandardMaterial {
    return remember(`brick:${rx}:${ry}:${variant}`, () => {
      const tex = getTextures();
      const map = repeatTex(tex.brick, rx, ry);
      const rough = repeatTex(tex.brickRough, rx, ry);
      const mat = new THREE.MeshStandardMaterial({
        map,
        roughnessMap: rough,
        roughness: 0.96,
        metalness: 0.02,
        bumpMap: map,
        bumpScale: 1.2,
        color:
          variant === "sooty"
            ? new THREE.Color(0x7d6a5c)
            : variant === "dark"
              ? new THREE.Color(0x4f4239)
              : new THREE.Color(0xffffff),
        emissive: variant === "hot" ? new THREE.Color(0xff5a14) : new THREE.Color(0x000000),
        emissiveIntensity: variant === "hot" ? 1.55 : 0,
      });
      if (variant === "hot") mat.color = new THREE.Color(0x7a3a1a);
      return mat;
    });
  },

  concrete(rx = 4, ry = 4): THREE.MeshStandardMaterial {
    return remember(`concrete:${rx}:${ry}`, () => {
      const tex = getTextures();
      return new THREE.MeshStandardMaterial({
        map: repeatTex(tex.concrete, rx, ry),
        roughnessMap: repeatTex(tex.concreteRough, rx, ry),
        roughness: 0.88,
        metalness: 0.06,
        color: new THREE.Color(0xbab2a6),
      });
    });
  },

  timber(rx = 1, ry = 1, variant: "bench" | "dark" | "red" = "bench"): THREE.MeshStandardMaterial {
    return remember(`timber:${rx}:${ry}:${variant}`, () => {
      const tex = getTextures();
      return new THREE.MeshStandardMaterial({
        map: repeatTex(tex.wood, rx, ry),
        roughness: 0.78,
        metalness: 0.03,
        color:
          variant === "dark"
            ? new THREE.Color(0x7a6250)
            : variant === "red"
              ? new THREE.Color(0xa06848)
              : new THREE.Color(0xc49a74),
      });
    });
  },

  iron(repeat = 1): THREE.MeshStandardMaterial {
    return remember(`iron:${repeat}`, () => {
      const tex = getTextures();
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x2c2824),
        roughnessMap: repeatTex(tex.metalRough, repeat, repeat),
        roughness: 0.72,
        metalness: 0.82,
      });
    });
  },

  darkIron(): THREE.MeshStandardMaterial {
    return remember("darkIron", () =>
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0x171412), roughness: 0.84, metalness: 0.6 }),
    );
  },

  steel(repeat = 1): THREE.MeshStandardMaterial {
    return remember(`steel:${repeat}`, () => {
      const tex = getTextures();
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x9b958c),
        roughnessMap: repeatTex(tex.metalRough, repeat, repeat),
        roughness: 0.46,
        metalness: 0.94,
      });
    });
  },

  rail(): THREE.MeshStandardMaterial {
    return remember("rail", () => {
      const tex = getTextures();
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(0xc9c3b8),
        roughnessMap: repeatTex(tex.metalRough, 2, 14),
        roughness: 0.28,
        metalness: 1,
      });
    });
  },

  brass(): THREE.MeshStandardMaterial {
    return remember("brass", () =>
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0xb28c52), roughness: 0.42, metalness: 0.9 }),
    );
  },

  soot(): THREE.MeshStandardMaterial {
    return remember("soot", () =>
      new THREE.MeshStandardMaterial({ color: new THREE.Color(0x0d0b0a), roughness: 1, metalness: 0 }),
    );
  },

  matte(color: number, roughness = 0.8, metalness = 0.05): THREE.MeshStandardMaterial {
    return remember(`matte:${color}:${roughness}:${metalness}`, () =>
      new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness, metalness }),
    );
  },

  /** Dark polished steel used for the marver surface. */
  marver(): THREE.MeshStandardMaterial {
    return remember("marver", () => {
      const tex = getTextures();
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(0x6f6a63),
        roughnessMap: repeatTex(tex.metalRough, 2, 2),
        roughness: 0.3,
        metalness: 1,
      });
    });
  },
};

export interface GlassTint {
  /** Tint revealed as the glass cools and turns transparent. */
  color: string;
  /** Light transmitted through thicker glass. */
  attenuation: string;
  /** Emissive bounce while hot. */
  ember: string;
  /** CSS swatch colour for the interface. */
  css: string;
}

export const GLASS_TINTS: Record<"amber" | "cobalt" | "seagreen", GlassTint> = {
  amber: { color: "#d98a2b", attenuation: "#b45a10", ember: "#ff7a1a", css: "#e39a3b" },
  cobalt: { color: "#2a4fa8", attenuation: "#16328f", ember: "#ff6a2a", css: "#3f63c8" },
  seagreen: { color: "#2e9a84", attenuation: "#0e6b5c", ember: "#ff7d38", css: "#3fae96" },
};

export function disposeMaterialCache(): void {
  for (const mat of cache.values()) mat.dispose();
  cache.clear();
}
