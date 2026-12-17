import * as THREE from "three";
import { SIM, type ColourId } from "../simulation/constants";
import { clamp01, lerp, smoothstep } from "../simulation/math";
import { hotGlowColor, hotGlowIntensity } from "../simulation/temperature";
import { GLASS_TINTS } from "./materials";

export type GlassQuality = "high" | "medium" | "low";

const HOT_BODY = new THREE.Color("#ff9c52");
const AMBER_ALBEDO = new THREE.Color("#f2b36a");
const COBALT_ALBEDO = new THREE.Color("#4f74d8");
const SEA_ALBEDO = new THREE.Color("#5cc4ab");

/**
 * Build the hero glass material. High and medium tiers use real transmission;
 * low uses a lighter transparent physical material so weaker GPUs and software
 * rasterisers still get reflective, tinted, glowing glass.
 */
export function createHeroGlassMaterial(quality: GlassQuality): THREE.MeshPhysicalMaterial {
  const low = quality === "low";
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color("#f2b36a"),
    roughness: 0.06,
    metalness: 0,
    transmission: low ? 0 : 0.94,
    thickness: 0.42,
    ior: 1.47,
    attenuationColor: new THREE.Color("#b45a10"),
    attenuationDistance: 0.55,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
    specularIntensity: 1,
    side: THREE.DoubleSide,
    transparent: low,
    opacity: low ? 0.66 : 1,
    depthWrite: !low,
    emissive: new THREE.Color("#000000"),
    emissiveIntensity: 0,
  });
}

const scratchCold = new THREE.Color();
const scratchHotBody = new THREE.Color();
const WHITE = new THREE.Color("#ffffff");
const EMBER_AMBER = new THREE.Color("#ff7a1a");
const EMBER_COBALT = new THREE.Color("#ff6a2a");
const EMBER_SEAGREEN = new THREE.Color("#ff7d38");

/**
 * Push the current thermal state into the glass material. Cold glass is clear
 * and tinted; hot glass glows with an emissive core and turns opaque, burning
 * orange at gather temperature.
 */
export function updateHeroGlass(
  mat: THREE.MeshPhysicalMaterial,
  quality: GlassQuality,
  temperature: number,
  colour: ColourId,
): { hotness: number; glow: number } {
  const low = quality === "low";
  const tint = GLASS_TINTS[colour];
  const hotness = clamp01(smoothstep(360, SIM.gatherTemp - 40, temperature));
  const glow = hotGlowIntensity(temperature);
  const rgb = hotGlowColor(temperature);

  // Cold albedo is pushed a little brighter for the transparent fallback so the
  // tint still reads without transmission.
  switch (colour) {
    case "cobalt":
      scratchCold.copy(COBALT_ALBEDO);
      break;
    case "seagreen":
      scratchCold.copy(SEA_ALBEDO);
      break;
    default:
      scratchCold.copy(AMBER_ALBEDO);
  }
  if (low) scratchCold.lerp(WHITE, 0.12);
  const ember = colour === "cobalt" ? EMBER_COBALT : colour === "seagreen" ? EMBER_SEAGREEN : EMBER_AMBER;
  scratchHotBody.copy(HOT_BODY).lerp(ember, 0.35 * (1 - hotness * 0.4));

  mat.color.copy(scratchCold).lerp(scratchHotBody, hotness * 0.86);
  mat.attenuationColor.set(tint.attenuation);
  mat.attenuationDistance = lerp(0.5, 1.6, 1 - hotness);
  mat.roughness = lerp(0.045, 0.24, hotness);
  mat.clearcoat = lerp(1, 0.35, hotness);
  mat.clearcoatRoughness = lerp(0.05, 0.22, hotness);
  mat.envMapIntensity = lerp(1.35, 0.8, hotness);
  mat.emissive.setRGB(rgb.r, rgb.g, rgb.b, THREE.SRGBColorSpace);
  mat.emissiveIntensity = glow;

  if (low) {
    mat.transmission = 0;
    mat.transparent = true;
    mat.opacity = lerp(0.58, 0.97, hotness);
    mat.depthWrite = hotness > 0.55;
  } else {
    mat.transmission = lerp(0.95, 0.2, Math.pow(hotness, 0.8));
    mat.transparent = false;
    mat.opacity = 1;
    mat.depthWrite = true;
  }
  return { hotness, glow };
}

/** Cold display material for finished specimens on the shelf. */
export function createSpecimenMaterial(colour: ColourId, quality: GlassQuality): THREE.MeshPhysicalMaterial {
  const low = quality === "low";
  const tint = GLASS_TINTS[colour];
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(
      colour === "cobalt" ? "#4f74d8" : colour === "seagreen" ? "#56c2a8" : "#eda85c",
    ),
    roughness: 0.05,
    metalness: 0,
    transmission: low ? 0 : 0.93,
    thickness: 0.36,
    ior: 1.48,
    attenuationColor: new THREE.Color(tint.attenuation),
    attenuationDistance: 0.5,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.45,
    specularIntensity: 1.15,
    side: THREE.DoubleSide,
    transparent: low,
    opacity: low ? 0.72 : 1,
    depthWrite: !low,
  });
  return mat;
}

export function disposeGlassMaterial(mat: THREE.Material): void {
  mat.dispose();
}
