import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { buildArchedSlab } from "../geometry/arch";
import { fxState } from "../effects/fxState";
import { M } from "../materials/materials";
import { getTextures } from "../materials/textures";
import { createRng } from "../simulation/math";
import { ArchBricks } from "./ArchBricks";
import { LAYOUT } from "./layout";

// ---------------------------------------------------------------------------
// Window shader: deep night sky, drifting cloud bands, twinkling stars and a
// pale moon, kept cool so it contrasts against the orange furnaces.
// ---------------------------------------------------------------------------

const WINDOW_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const WINDOW_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uMotion;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.02 + vec2(7.1, 3.7);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float t = uTime * uMotion;
  // Vertical gradient: hazy horizon to deep indigo zenith.
  vec3 low = vec3(0.10, 0.18, 0.34);
  vec3 mid = vec3(0.05, 0.10, 0.24);
  vec3 high = vec3(0.015, 0.03, 0.10);
  vec3 sky = mix(low, mid, smoothstep(0.0, 0.5, uv.y));
  sky = mix(sky, high, smoothstep(0.45, 1.0, uv.y));

  // Moon: soft disc with halo in the upper right of the window.
  vec2 moonPos = vec2(0.7, 0.72);
  float md = distance(uv * vec2(1.0, 1.05), moonPos * vec2(1.0, 1.05));
  float moonDisc = smoothstep(0.115, 0.095, md);
  float moonHalo = exp(-md * 7.5) * 0.55 + exp(-md * 2.6) * 0.18;
  sky += vec3(0.55, 0.68, 0.95) * moonHalo * 0.42;
  sky = mix(sky, vec3(0.86, 0.92, 1.0), moonDisc * 0.92);
  // Subtle crater mottling on the moon.
  sky -= vec3(0.14, 0.16, 0.2) * moonDisc * smoothstep(0.55, 0.8, fbm(uv * 26.0 + 4.0));

  // Cloud bands drifting across the middle.
  vec2 cp = vec2(uv.x * 2.4 + t * 0.028, uv.y * 3.4);
  float cloud = fbm(cp + vec2(fbm(cp * 0.7 + 3.0) * 0.9, 0.0));
  cloud = smoothstep(0.48, 0.82, cloud) * smoothstep(0.02, 0.32, uv.y) * (1.0 - smoothstep(0.72, 0.98, uv.y));
  vec3 cloudCol = mix(vec3(0.10, 0.15, 0.27), vec3(0.42, 0.52, 0.72), smoothstep(0.3, 0.8, moonHalo * 2.2 + uv.x * 0.4));
  sky = mix(sky, cloudCol, cloud * 0.72);

  // Stars: sparse point lights with gentle twinkle, hidden behind clouds.
  vec2 g = floor(uv * vec2(46.0, 42.0));
  float rnd = hash(g);
  float star = step(0.94, rnd);
  vec2 f = fract(uv * vec2(46.0, 42.0)) - 0.5;
  float dist = length(f);
  float tw = 0.55 + 0.45 * sin(t * (1.2 + rnd * 2.4) + rnd * 40.0);
  float core = smoothstep(0.26, 0.0, dist) * star * tw;
  sky += vec3(0.82, 0.9, 1.0) * core * 1.45 * (1.0 - cloud * 0.85) * smoothstep(0.18, 0.42, uv.y);

  // Distant town roof line and chimney silhouettes along the bottom.
  float ridge = 0.115 + 0.045 * step(0.5, fract(uv.x * 6.0)) + 0.028 * step(0.72, fract(uv.x * 13.0 + 0.3));
  float roof = smoothstep(ridge + 0.006, ridge - 0.006, uv.y);
  sky = mix(sky, vec3(0.012, 0.016, 0.035), roof * 0.94);
  // A few warm windows in the town.
  vec2 wg = floor(uv * vec2(64.0, 30.0));
  float lit = step(0.985, hash(wg + 9.0)) * smoothstep(0.08, 0.05, uv.y);
  sky += vec3(1.2, 0.72, 0.3) * lit * 0.55 * (1.0 - smoothstep(0.035, 0.06, uv.y) * 0.4);

  // Window pane vignette at the edges.
  float edge = smoothstep(0.0, 0.04, uv.x) * smoothstep(1.0, 0.96, uv.x);
  sky *= 0.72 + 0.28 * edge;
  gl_FragColor = vec4(sky * 1.28, 1.0);
}
`;

export function NightWindow() {
  const W = LAYOUT.window;
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: WINDOW_VERTEX,
        fragmentShader: WINDOW_FRAGMENT,
        uniforms: {
          uTime: { value: 0 },
          uMotion: { value: 1 },
        },
        toneMapped: false,
      }),
    [],
  );
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    material.uniforms.uTime!.value = fxState.time;
    material.uniforms.uMotion!.value = 0.15 + 0.85 * fxState.motion;
  });

  // Arched pane geometry sitting in the wall opening (shape local x -> world x).
  const pane = useMemo(() => {
    const hw = W.halfWidth;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, W.bottom);
    shape.lineTo(-hw, W.spring);
    shape.absellipse(0, W.spring, hw, W.top - W.spring, Math.PI, 0, true, 0);
    shape.lineTo(hw, W.bottom);
    shape.lineTo(-hw, W.bottom);
    const geo = new THREE.ShapeGeometry(shape, 28);
    // ShapeGeometry UVs are in shape units; normalise them to 0..1 across the pane.
    const pos = geo.getAttribute("position");
    const uv = geo.getAttribute("uv");
    const h = W.top - W.bottom;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, (pos.getX(i) + hw) / (2 * hw), (pos.getY(i) - W.bottom) / h);
    }
    uv.needsUpdate = true;
    return geo;
  }, [W]);
  useEffect(() => () => pane.dispose(), [pane]);

  const iron = M.darkIron();
  const zPane = W.z;
  const zBars = W.z + 0.035;

  // Glazing bars: verticals across the pane plus two transoms.
  const verticals = [W.centerX - W.halfWidth * 0.48, W.centerX, W.centerX + W.halfWidth * 0.48];

  return (
    <group>
      <mesh geometry={pane} material={material} position={[W.centerX, 0, zPane]} />
      {/* Outer iron frame ring made of slim boxes following the arch and jambs */}
      {verticals.map((x) => (
        <mesh key={x} position={[x, (W.bottom + W.spring) / 2, zBars]} material={iron}>
          <boxGeometry args={[0.04, W.spring - W.bottom, 0.045]} />
        </mesh>
      ))}
      {[W.bottom + 0.62, W.spring + 0.12].map((y) => (
        <mesh key={y} position={[W.centerX, y, zBars]} material={iron}>
          <boxGeometry args={[W.halfWidth * 2, 0.045, 0.045]} />
        </mesh>
      ))}
      {/* Central mullion ring in the arch head */}
      <mesh position={[W.centerX, W.spring + 0.02, zBars]} material={iron}>
        <torusGeometry args={[0.34, 0.022, 8, 26, Math.PI]} />
      </mesh>
      {/* Sill */}
      <mesh position={[W.centerX, W.bottom - 0.05, W.z + 0.06]} material={M.concrete(1, 1)} castShadow receiveShadow>
        <boxGeometry args={[W.halfWidth * 2 + 0.34, 0.1, 0.34]} />
      </mesh>
      <ArchBricks
        face="pz"
        at={LAYOUT.room.minZ + 0.24}
        cxWorld={W.centerX}
        halfWidth={W.halfWidth}
        bottom={W.bottom}
        spring={W.spring}
        top={W.top}
        archCount={13}
        jambBottom={W.bottom}
        material={M.brick(1, 1, "dark")}
        seed={21}
      />
      {/* Cool light spilling from the window */}
      <mesh position={[W.centerX, (W.bottom + W.top) / 2, zPane + 0.03]}>
        <planeGeometry args={[W.halfWidth * 2.6, W.top - W.bottom + 0.6]} />
        <meshBasicMaterial
          map={getTextures().glow}
          color="#4d74c8"
          transparent
          opacity={0.16}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}

// ---------------------------------------------------------------------------
// Wall clock with a working second hand, hung between the window and shelf.
// ---------------------------------------------------------------------------

function WallClock({ position, radius = 0.27 }: { position: [number, number, number]; radius?: number }) {
  const hourRef = useRef<THREE.Group>(null);
  const minuteRef = useRef<THREE.Group>(null);
  const secondRef = useRef<THREE.Group>(null);
  const face = useMemo(() => {
    const W = 256;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = W;
    const g = c.getContext("2d")!;
    g.fillStyle = "#efe2c4";
    g.beginPath();
    g.arc(W / 2, W / 2, W / 2 - 6, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#2a1f17";
    g.lineWidth = 6;
    g.stroke();
    g.fillStyle = "#2a1f17";
    g.font = "600 30px Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    const nums = ["XII", "III", "VI", "IX"];
    const angs = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
    for (let i = 0; i < 4; i++) {
      g.fillText(nums[i]!, W / 2 + Math.cos(angs[i]!) * 86, W / 2 + Math.sin(angs[i]!) * 86);
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r0 = i % 5 === 0 ? 100 : 108;
      g.strokeStyle = "#2a1f17";
      g.lineWidth = i % 5 === 0 ? 4 : 2;
      g.beginPath();
      g.moveTo(W / 2 + Math.cos(a) * r0, W / 2 + Math.sin(a) * r0);
      g.lineTo(W / 2 + Math.cos(a) * 116, W / 2 + Math.sin(a) * 116);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);
  useEffect(() => () => face.dispose(), [face]);
  useFrame(() => {
    const now = new Date();
    const sec = now.getSeconds() + now.getMilliseconds() / 1000;
    const min = now.getMinutes() + sec / 60;
    const hr = (now.getHours() % 12) + min / 60;
    if (hourRef.current) hourRef.current.rotation.z = -(hr / 12) * Math.PI * 2;
    if (minuteRef.current) minuteRef.current.rotation.z = -(min / 60) * Math.PI * 2;
    if (secondRef.current) secondRef.current.rotation.z = -(Math.floor(sec) / 60) * Math.PI * 2;
  });
  return (
    <group position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={M.darkIron()}>
        <cylinderGeometry args={[radius + 0.035, radius + 0.035, 0.06, 28]} />
      </mesh>
      <mesh position={[0, 0, 0.036]}>
        <circleGeometry args={[radius, 28]} />
        <meshStandardMaterial map={face} roughness={0.6} metalness={0.05} emissive="#5a4a30" emissiveIntensity={0.18} />
      </mesh>
      <group ref={hourRef} position={[0, 0, 0.044]}>
        <mesh position={[0, 0.05, 0]}>
          <boxGeometry args={[0.028, radius * 0.5, 0.01]} />
          <meshStandardMaterial color="#181310" />
        </mesh>
      </group>
      <group ref={minuteRef} position={[0, 0, 0.048]}>
        <mesh position={[0, 0.07, 0]}>
          <boxGeometry args={[0.02, radius * 0.72, 0.01]} />
          <meshStandardMaterial color="#181310" />
        </mesh>
      </group>
      <group ref={secondRef} position={[0, 0, 0.056]}>
        <mesh position={[0, 0.0, 0]}>
          <boxGeometry args={[0.01, radius * 1.62, 0.008]} />
          <meshStandardMaterial color="#8f2d1d" />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.062]} rotation={[Math.PI / 2, 0, 0]} material={M.brass()}>
        <cylinderGeometry args={[0.026, 0.026, 0.03, 10]} />
      </mesh>
    </group>
  );
}

/** Wide arched window pane with sky shader, ceiling trusses and structural shell. */
export function Workshop() {
  const room = LAYOUT.room;
  const W = LAYOUT.window;
  const wallH = room.height;
  const width = room.maxX - room.minX;
  const depth = room.maxZ - room.minZ;
  const midZ = (room.minZ + room.maxZ) / 2;
  const midX = (room.minX + room.maxX) / 2;

  // Back wall slab with arched window opening. ExtrudeGeometry UVs are in metres.
  const backWall = useMemo(
    () =>
      buildArchedSlab({
        face: "pz",
        xMin: room.minX,
        xMax: room.maxX,
        zMin: room.minZ,
        zMax: room.minZ + 0.22,
        height: wallH,
        thickness: 0.22,
        hole: { cxWorld: W.centerX, halfWidth: W.halfWidth, bottom: W.bottom, spring: W.spring, top: W.top },
        curveSegments: 24,
      }),
    [room, W, wallH],
  );
  useEffect(() => () => backWall.dispose(), [backWall]);

  // Wall materials with texture repeats tuned for metre-scaled UVs.
  const wallBrick = useMemo(() => {
    const tex = getTextures();
    const map = tex.brick.clone();
    map.repeat.set(0.42, 0.42);
    map.needsUpdate = true;
    const rough = tex.brickRough.clone();
    rough.repeat.set(0.42, 0.42);
    rough.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map,
      roughnessMap: rough,
      bumpMap: map,
      bumpScale: 1.4,
      roughness: 0.96,
      metalness: 0.02,
      color: new THREE.Color(0xc4b09a),
    });
  }, []);
  useEffect(() => () => {
    wallBrick.map?.dispose();
    wallBrick.roughnessMap?.dispose();
    wallBrick.dispose();
  }, [wallBrick]);

  const sideBrick = useMemo(() => {
    const tex = getTextures();
    const map = tex.brick.clone();
    map.repeat.set(0.42, 0.42);
    map.needsUpdate = true;
    const rough = tex.brickRough.clone();
    rough.repeat.set(0.42, 0.42);
    rough.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map,
      roughnessMap: rough,
      roughness: 0.96,
      metalness: 0.02,
      color: new THREE.Color(0x8a7b70),
    });
  }, []);
  useEffect(() => () => {
    sideBrick.map?.dispose();
    sideBrick.roughnessMap?.dispose();
    sideBrick.dispose();
  }, [sideBrick]);

  const floorMat = useMemo(() => {
    const tex = getTextures();
    const map = tex.concrete.clone();
    map.repeat.set(6, 5);
    map.needsUpdate = true;
    const rough = tex.concreteRough.clone();
    rough.repeat.set(6, 5);
    rough.needsUpdate = true;
    return new THREE.MeshStandardMaterial({
      map,
      roughnessMap: rough,
      roughness: 0.86,
      metalness: 0.05,
      color: new THREE.Color(0x8f867c),
    });
  }, []);
  useEffect(() => () => {
    floorMat.map?.dispose();
    floorMat.roughnessMap?.dispose();
    floorMat.dispose();
  }, [floorMat]);

  const timber = M.timber(6, 1, "dark");
  const timberBeam = M.timber(1, 6, "dark");
  const iron = M.darkIron();
  const soot = getTextures().soot;
  const sootMat = useMemo(
    () => new THREE.MeshBasicMaterial({ map: soot, color: "#060504", transparent: true, opacity: 0.6, depthWrite: false }),
    [soot],
  );
  useEffect(() => () => sootMat.dispose(), [sootMat]);

  const beamXs = [-5.6, -3.3, -1.0, 1.3, 3.6, 5.9];
  const floorStains = useMemo(() => {
    const rng = createRng(5150);
    return Array.from({ length: 7 }, () => ({
      x: room.minX + 1.2 + rng() * (width - 2.4),
      z: room.minZ + 1.0 + rng() * (depth - 2.6),
      s: 1.3 + rng() * 2.2,
      r: rng() * Math.PI,
      o: 0.2 + rng() * 0.28,
    }));
  }, [room, width, depth]);

  const buckets = useMemo(() => {
    const rng = createRng(808);
    return Array.from({ length: 16 }, () => ({
      x: -6.9 + rng() * 13.2,
      z: -4.9 + rng() * 9.9,
      r: rng() * 0.8,
    }));
  }, []);

  return (
    <group>
      {/* ---------------- Floor & ceiling ---------------- */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[midX, 0, midZ]} material={floorMat} receiveShadow>
        <planeGeometry args={[width, depth]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[midX, wallH, midZ]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color="#171310" roughness={0.98} />
      </mesh>

      {/* ---------------- Walls ---------------- */}
      <mesh geometry={backWall} material={wallBrick} receiveShadow />
      {/* Left wall */}
      <mesh position={[room.minX - 0.1, wallH / 2, midZ]} material={sideBrick} receiveShadow>
        <boxGeometry args={[0.2, wallH, depth]} />
      </mesh>
      {/* Right wall */}
      <mesh position={[room.maxX + 0.1, wallH / 2, midZ]} material={sideBrick} receiveShadow>
        <boxGeometry args={[0.2, wallH, depth]} />
      </mesh>
      {/* Skirting boards */}
      <mesh position={[midX, 0.12, room.minZ + 0.24]} material={timber}>
        <boxGeometry args={[width, 0.24, 0.06]} />
      </mesh>
      <mesh position={[room.minX + 0.04, 0.12, midZ]} material={timber}>
        <boxGeometry args={[0.06, 0.24, depth]} />
      </mesh>
      <mesh position={[room.maxX - 0.04, 0.12, midZ]} material={timber}>
        <boxGeometry args={[0.06, 0.24, depth]} />
      </mesh>

      {/* ---------------- Timber roof trusses ---------------- */}
      {beamXs.map((x) => (
        <group key={x}>
          {/* Tie beam across the room */}
          <mesh position={[x, wallH - 0.36, midZ]} material={timberBeam} castShadow>
            <boxGeometry args={[0.24, 0.3, depth]} />
          </mesh>
          {/* King post */}
          <mesh position={[x, wallH - 0.2, midZ]} material={timber}>
            <boxGeometry args={[0.2, 0.1, 0.2]} />
          </mesh>
          {/* Iron straps */}
          {[-3.9, -1.6, 0.7, 2.9].map((z) => (
            <mesh key={z} position={[x, wallH - 0.36, z]} material={iron}>
              <boxGeometry args={[0.28, 0.34, 0.05]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* Purlins running the length of the room */}
      {[-3.4, -1.1, 1.6, 4.1].map((z) => (
        <mesh key={z} position={[midX, wallH - 0.62, z]} material={timber} castShadow>
          <boxGeometry args={[width, 0.2, 0.2]} />
        </mesh>
      ))}

      {/* ---------------- Window ---------------- */}
      <NightWindow />
      {/* Soot streak above the window arch */}
      <mesh position={[W.centerX, W.top + 0.42, room.minZ + 0.235]} material={sootMat}>
        <planeGeometry args={[3.3, 1.0]} />
      </mesh>

      {/* ---------------- Wall clock ---------------- */}
      <WallClock position={[3.0, 3.55, room.minZ + 0.26]} />

      {/* ---------------- Wall-mounted items ---------------- */}
      {/* Notice board with workshop cards */}
      <group position={[-6.9, 1.85, 4.1]} rotation={[0, Math.PI / 2, 0]}>
        <mesh material={timber}>
          <boxGeometry args={[1.2, 0.9, 0.05]} />
        </mesh>
        <mesh position={[-0.25, 0.12, 0.03]} rotation={[0, 0, 0.05]}>
          <planeGeometry args={[0.42, 0.56]} />
          <meshStandardMaterial color="#d8c9a8" roughness={0.9} />
        </mesh>
        <mesh position={[0.24, -0.08, 0.03]} rotation={[0, 0, -0.04]}>
          <planeGeometry args={[0.36, 0.44]} />
          <meshStandardMaterial color="#b8a98a" roughness={0.9} />
        </mesh>
        <mesh position={[0.25, 0.24, 0.03]} rotation={[0, 0, 0.03]}>
          <planeGeometry args={[0.3, 0.22]} />
          <meshStandardMaterial color="#e3d5b6" roughness={0.9} />
        </mesh>
      </group>
      {/* Peg rail with leather aprons on the right wall */}
      <group position={[room.maxX - 0.08, 2.2, 1.6]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={timber}>
          <boxGeometry args={[2.2, 0.1, 0.05]} />
        </mesh>
        {[-0.8, -0.2, 0.4, 0.9].map((x) => (
          <mesh key={x} position={[x, -0.02, 0.07]} rotation={[Math.PI / 2, 0, 0]} material={M.brass()}>
            <cylinderGeometry args={[0.02, 0.02, 0.12, 8]} />
          </mesh>
        ))}
        {[-0.8, 0.4].map((x) => (
          <group key={x} position={[x, -0.5, 0.09]}>
            <mesh material={M.matte(0x6b4326, 0.92, 0.02)} castShadow>
              <boxGeometry args={[0.44, 0.82, 0.035]} />
            </mesh>
            <mesh position={[0, 0.2, 0.03]} material={M.matte(0x54331c, 0.92, 0.02)}>
              <boxGeometry args={[0.3, 0.34, 0.02]} />
            </mesh>
            <mesh position={[0, 0.42, 0.0]} material={M.matte(0x6b4326, 0.92, 0.02)}>
              <boxGeometry args={[0.1, 0.14, 0.045]} />
            </mesh>
          </group>
        ))}
      </group>
      {/* Fire extinguisher by the back wall */}
      <group position={[6.95, 0.95, -3.4]}>
        <mesh material={M.matte(0xa0231a, 0.45, 0.35)} castShadow>
          <cylinderGeometry args={[0.085, 0.085, 0.52, 16]} />
        </mesh>
        <mesh position={[0, 0.3, 0]} material={M.matte(0x1a1714, 0.5, 0.5)}>
          <cylinderGeometry args={[0.03, 0.04, 0.1, 10]} />
        </mesh>
        <mesh position={[0.02, 0.37, 0.02]} rotation={[0.5, 0.5, 0]} material={iron}>
          <boxGeometry args={[0.18, 0.03, 0.04]} />
        </mesh>
        <mesh position={[0, 0.06, 0]} material={M.brass()}>
          <cylinderGeometry args={[0.088, 0.088, 0.035, 16]} />
        </mesh>
      </group>
      {/* Gas pipe line running along the left wall into the furnace */}
      <mesh position={[room.minX + 0.16, 0.42, 0.2]} rotation={[Math.PI / 2, 0, 0]} material={M.iron(2)}>
        <cylinderGeometry args={[0.045, 0.045, 5.6, 12]} />
      </mesh>
      <mesh position={[room.minX + 0.16, 0.62, 2.6]} material={M.iron(2)}>
        <cylinderGeometry args={[0.045, 0.045, 0.42, 12]} />
      </mesh>
      <mesh position={[room.minX + 0.16, 0.84, 2.6]} rotation={[0, 0, Math.PI / 2]} material={M.matte(0xa32a1d, 0.55, 0.3)}>
        <cylinderGeometry args={[0.1, 0.1, 0.03, 14]} />
      </mesh>
      <mesh position={[room.minX + 0.3, 0.42, -1.4]} rotation={[0, 0, Math.PI / 2]} material={M.brass()}>
        <cylinderGeometry args={[0.09, 0.09, 0.04, 14]} />
      </mesh>
      <mesh position={[room.minX + 0.3, 0.56, -1.4]} rotation={[0, 0, 0]} material={iron}>
        <boxGeometry args={[0.03, 0.2, 0.04]} />
      </mesh>

      {/* ---------------- Floor grime & brick offcuts ---------------- */}
      {floorStains.map((s, i) => (
        <mesh key={i} position={[s.x, 0.006, s.z]} rotation={[-Math.PI / 2, 0, s.r]} material={sootMat}>
          <planeGeometry args={[s.s, s.s]} />
        </mesh>
      ))}
      {/* Loose firebricks stacked on a pallet left of the furnace */}
      <group position={[-3.05, 0, 3.15]} rotation={[0, 0.18, 0]}>
        <mesh position={[0, 0.06, 0]} material={timber}>
          <boxGeometry args={[1.2, 0.12, 0.9]} />
        </mesh>
        {[0, 1, 2].map((row) =>
          Array.from({ length: 3 }, (_, c) => (
            <mesh
              key={`${row}-${c}`}
              position={[(c - 1) * 0.36 + (row % 2) * 0.08, 0.21 + row * 0.135, (buckets[(row * 3 + c) % buckets.length]!.r - 0.4) * 0.2]}
              rotation={[0, (buckets[(row + c) % buckets.length]!.r - 0.4) * 0.3, 0]}
              material={M.brick(0.5, 0.4, "warm")}
              castShadow
            >
              <boxGeometry args={[0.31, 0.12, 0.16]} />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}
