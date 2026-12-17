import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getTextures } from "../materials/textures";
import { createRng } from "../simulation/math";
import { fxState } from "./fxState";

// ---------------------------------------------------------------------------
// Flame shader: a layered, noise-distorted tongue of fire on a single quad.
// Additive blending keeps it luminous without occluding the brick behind it.
// ---------------------------------------------------------------------------

const FLAME_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FLAME_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uSeed;
uniform float uIntensity;
uniform float uSpeed;
uniform vec3 uHot;
uniform vec3 uCool;
uniform vec3 uCore;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float t = uTime * uSpeed + uSeed * 4.1;
  vec2 p = vec2((uv.x - 0.5) * 2.0, uv.y);
  float h = clamp(p.y, 0.0, 1.0);
  float wob = fbm(vec2(p.x * 1.8 + uSeed * 2.0, h * 2.3 - t * 1.1)) - 0.5;
  p.x += wob * mix(0.22, 0.85, h) * 1.05;
  float width = mix(0.8, 0.07, pow(h, 0.88));
  float body = 1.0 - smoothstep(width * 0.3, width, abs(p.x));
  float n = fbm(vec2(p.x * 3.0 + uSeed * 1.7, h * 4.0 - t * 1.85 + wob * 1.4));
  float lick = smoothstep(0.16, 0.92, body * (0.4 + 0.9 * n));
  float fadeTop = 1.0 - smoothstep(0.62, 1.0, h + (n - 0.5) * 0.24);
  float fadeBottom = smoothstep(0.0, 0.09, h);
  float a = lick * fadeTop * fadeBottom;
  float mid = smoothstep(0.28, 0.72, a);
  float core = smoothstep(0.62, 0.98, a);
  vec3 col = mix(uCool, uHot, mid);
  col = mix(col, uCore, core * 0.75);
  float alpha = clamp(a * 1.45, 0.0, 1.0);
  gl_FragColor = vec4(col * uIntensity * (0.5 + 1.3 * a), alpha);
}
`;

export interface FlameProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  size?: [number, number];
  hot?: string;
  cool?: string;
  core?: string;
  intensity?: number;
  speed?: number;
  seed?: number;
}

export function Flame({
  position,
  rotation = [0, 0, 0],
  size = [0.8, 1.0],
  hot = "#ffb347",
  cool = "#ff4d12",
  core = "#fff0c2",
  intensity = 2.1,
  speed = 1,
  seed = 1,
}: FlameProps) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: FLAME_VERTEX,
        fragmentShader: FLAME_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uSeed: { value: seed },
          uIntensity: { value: intensity },
          uSpeed: { value: speed },
          uHot: { value: new THREE.Color(hot) },
          uCool: { value: new THREE.Color(cool) },
          uCore: { value: new THREE.Color(core) },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    material.uniforms.uSeed!.value = seed;
    material.uniforms.uIntensity!.value = intensity;
    material.uniforms.uSpeed!.value = speed;
    (material.uniforms.uHot!.value as THREE.Color).set(hot);
    (material.uniforms.uCool!.value as THREE.Color).set(cool);
    (material.uniforms.uCore!.value as THREE.Color).set(core);
  }, [material, seed, intensity, speed, hot, cool, core]);

  useEffect(() => () => material.dispose(), [material]);

  useFrame(() => {
    material.uniforms.uTime!.value = fxState.time;
  });

  return (
    <mesh position={position} rotation={rotation} scale={[size[0], size[1], 1]} renderOrder={3}>
      <planeGeometry args={[1, 1]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Additive glow card: a soft radial bloom source built from the local sprite.
// ---------------------------------------------------------------------------

export interface GlowCardProps {
  position: [number, number, number];
  rotation?: [number, number, number];
  size?: [number, number];
  color?: string;
  opacity?: number;
}

export function GlowCard({
  position,
  rotation = [0, 0, 0],
  size = [1, 1],
  color = "#ff8a2a",
  opacity = 0.6,
}: GlowCardProps) {
  const material = useMemo(() => {
    const tex = getTextures();
    return new THREE.MeshBasicMaterial({
      map: tex.glow,
      color: new THREE.Color(color),
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
  }, [color, opacity]);
  useEffect(() => () => material.dispose(), [material]);
  return (
    <mesh position={position} rotation={rotation} scale={[size[0], size[1], 1]} renderOrder={2}>
      <planeGeometry args={[1, 1]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

// ---------------------------------------------------------------------------
// Embers: a small pooled particle system rising out of the furnace mouths.
// ---------------------------------------------------------------------------

export interface EmbersProps {
  origin: [number, number, number];
  /** Half-extents of the spawn box. */
  spread?: [number, number, number];
  drift?: [number, number, number];
  count?: number;
  size?: number;
  seed?: number;
  color?: [number, number, number];
}

interface EmberData {
  positions: Float32Array;
  velocities: Float32Array;
  lives: Float32Array;
  maxLives: Float32Array;
  seeds: Float32Array;
}

export function Embers({
  origin,
  spread = [0.25, 0.1, 0.4],
  drift = [0.55, 1.0, 0.05],
  count = 48,
  size = 0.065,
  seed = 5,
  color = [2.6, 1.3, 0.55],
}: EmbersProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const data = useMemo<EmberData>(() => {
    const rng = createRng(seed);
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const lives = new Float32Array(count);
    const maxLives = new Float32Array(count);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = origin[0] + (rng() - 0.5) * 2 * spread[0];
      positions[i * 3 + 1] = origin[1] + (rng() - 0.5) * 2 * spread[1];
      positions[i * 3 + 2] = origin[2] + (rng() - 0.5) * 2 * spread[2];
      velocities[i * 3] = 0;
      velocities[i * 3 + 1] = 0;
      velocities[i * 3 + 2] = 0;
      maxLives[i] = 1.2 + rng() * 2.2;
      lives[i] = rng() * maxLives[i]!;
      seeds[i] = rng() * 100;
    }
    return { positions, velocities, lives, maxLives, seeds };
  }, [count, origin, spread, seed]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(data.positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", attr);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(origin[0], origin[1], origin[2]), 6);
    return geo;
  }, [data, origin]);

  const colorR = color[0];
  const colorG = color[1];
  const colorB = color[2];
  const material = useMemo(() => {
    const tex = getTextures();
    return new THREE.PointsMaterial({
      map: tex.glow,
      size,
      sizeAttenuation: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      color: new THREE.Color().setRGB(colorR, colorG, colorB),
    });
  }, [size, colorR, colorG, colorB]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(() => {
    const dt = fxState.dt;
    if (dt <= 0) return;
    const t = fxState.time;
    const { positions, velocities, lives, maxLives, seeds } = data;
    for (let i = 0; i < count; i++) {
      lives[i] = lives[i]! + dt;
      if (lives[i]! > maxLives[i]!) {
        lives[i] = 0;
        maxLives[i] = 1.0 + ((seeds[i]! * 7.13) % 1) * 2.0;
        positions[i * 3] = origin[0] + (Math.random() - 0.5) * 2 * spread[0];
        positions[i * 3 + 1] = origin[1] + (Math.random() - 0.5) * 2 * spread[1];
        positions[i * 3 + 2] = origin[2] + (Math.random() - 0.5) * 2 * spread[2];
      }
      const s = seeds[i]!;
      const swirl = Math.sin(t * 2.3 + s) * 0.22;
      velocities[i * 3] = drift[0] * (0.5 + 0.5 * Math.sin(s * 3.1)) + swirl;
      velocities[i * 3 + 1] = drift[1] * (0.55 + 0.45 * Math.sin(s * 1.9 + t * 0.6));
      velocities[i * 3 + 2] = drift[2] + Math.cos(t * 1.7 + s * 2.0) * 0.18;
      positions[i * 3] = positions[i * 3]! + velocities[i * 3]! * dt;
      positions[i * 3 + 1] = positions[i * 3 + 1]! + velocities[i * 3 + 1]! * dt;
      positions[i * 3 + 2] = positions[i * 3 + 2]! + velocities[i * 3 + 2]! * dt;
    }
    const attr = geometry.getAttribute("position") as THREE.BufferAttribute;
    attr.needsUpdate = true;
  });

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
}

// ---------------------------------------------------------------------------
// Smoke: a handful of rising, fading sprites (pooled, never more than eight).
// ---------------------------------------------------------------------------

export interface SmokeProps {
  origin: [number, number, number];
  count?: number;
  spread?: number;
  rise?: number;
  opacity?: number;
  scale?: number;
  seed?: number;
}

interface SmokeMeta {
  life: number;
  maxLife: number;
  seed: number;
  x: number;
  z: number;
  y: number;
  vy: number;
}

export function Smoke({
  origin,
  count = 6,
  spread = 0.16,
  rise = 0.55,
  opacity = 0.16,
  scale = 0.8,
  seed = 31,
}: SmokeProps) {
  const groupRef = useRef<THREE.Group>(null);
  const metas = useMemo<SmokeMeta[]>(() => {
    const rng = createRng(seed);
    return Array.from({ length: count }, () => ({
      life: rng() * 5,
      maxLife: 3.6 + rng() * 2.4,
      seed: rng() * 10,
      x: (rng() - 0.5) * 2 * spread,
      z: (rng() - 0.5) * 2 * spread,
      y: rng() * 0.5,
      vy: rise * (0.7 + rng() * 0.6),
    }));
  }, [count, spread, rise, seed]);

  const sprites = useMemo(() => {
    const tex = getTextures();
    return Array.from({ length: count }, () => {
      const mat = new THREE.SpriteMaterial({
        map: tex.smoke,
        color: new THREE.Color("#8a7d72"),
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      return new THREE.Sprite(mat);
    });
  }, [count]);

  useEffect(() => {
    return () => {
      for (const s of sprites) {
        s.material.dispose();
        s.removeFromParent();
      }
    };
  }, [sprites]);

  useFrame(() => {
    const group = groupRef.current;
    if (!group) return;
    const dt = fxState.dt;
    const t = fxState.time;
    for (let i = 0; i < count; i++) {
      const m = metas[i]!;
      const sprite = group.children[i] as THREE.Sprite | undefined;
      if (!sprite) continue;
      m.life += dt;
      if (m.life > m.maxLife) {
        m.life = 0;
        m.x = (Math.sin(t * 3.1 + m.seed * 2.3) * 0.5 + Math.sin(m.seed * 5.1) * 0.5) * spread;
        m.z = (Math.cos(t * 2.7 + m.seed * 1.7) * 0.5 + Math.cos(m.seed * 3.3) * 0.5) * spread;
        m.y = 0;
      }
      const age = m.life / m.maxLife;
      sprite.position.set(
        origin[0] + m.x + Math.sin(t * 0.7 + m.seed + age * 3.0) * 0.16 * age,
        origin[1] + m.y + age * 2.4,
        origin[2] + m.z + Math.cos(t * 0.6 + m.seed * 2.0 + age * 2.4) * 0.14 * age,
      );
      const s = scale * (0.5 + age * 1.7);
      sprite.scale.set(s, s, 1);
      const mat = sprite.material as THREE.SpriteMaterial;
      mat.opacity = opacity * Math.sin(Math.min(1, age * 1.05) * Math.PI) * (0.75 + 0.25 * Math.sin(m.seed));
      mat.rotation = m.seed + t * 0.12;
    }
  });

  return (
    <group ref={groupRef}>
      {sprites.map((sprite, i) => (
        <primitive key={i} object={sprite} />
      ))}
    </group>
  );
}

// ---------------------------------------------------------------------------
// Flickering lights (pooled; only a few in the scene)
// ---------------------------------------------------------------------------

export interface FlickerLightProps {
  position: [number, number, number];
  color?: string;
  intensity: number;
  distance?: number;
  decay?: number;
  seed?: number;
  depth?: number;
}

export function FlickerPointLight({
  position,
  color = "#ff7d2c",
  intensity,
  distance = 16,
  decay = 2,
  seed = 1,
  depth = 0.2,
}: FlickerLightProps) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(() => {
    const light = ref.current;
    if (!light) return;
    const t = fxState.time;
    const f =
      1 +
      depth *
        (Math.sin(t * 9.7 + seed) * 0.55 + Math.sin(t * 23.1 + seed * 1.7) * 0.3 + Math.sin(t * 3.3 + seed * 0.6) * 0.35);
    light.intensity = intensity * f * (0.55 + 0.45 * fxState.motion);
  });
  return (
    <pointLight
      ref={ref}
      position={position}
      color={color}
      intensity={intensity}
      distance={distance}
      decay={decay}
    />
  );
}
