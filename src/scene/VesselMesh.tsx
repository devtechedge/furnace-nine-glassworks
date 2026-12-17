import { useEffect, useMemo, useRef } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { fxState, sceneState } from "../effects/fxState";
import { createVesselSurface } from "../geometry/vesselGeometry";
import { radiusAtU } from "../geometry/vesselProfile";
import { createHeroGlassMaterial, updateHeroGlass } from "../materials/glass";
import { SIM, type ToolId } from "../simulation/constants";
import { engine, useHotshop } from "../state/store";
import { pointerState } from "../state/pointer";
import { clamp, clamp01, easeInOutCubic } from "../simulation/math";
import { hotGlowColor } from "../simulation/temperature";
import { LAYOUT } from "./layout";
import { ToolActor } from "./ToolActor";

const SHAPE_TOOLS: readonly ToolId[] = ["block", "jacks", "shears", "paddle"];

function canShapeNow(tool: ToolId): boolean {
  if (engine.phase !== "gathered" || engine.busy) return false;
  if (!SHAPE_TOOLS.includes(tool)) return false;
  if (engine.mode === "guided") {
    return engine.stage === "shape" || engine.stage === "finish";
  }
  return true;
}

/**
 * Hero vessel: lathed, in-place-updated glass surface that follows the blowpipe,
 * travels into the annealing lehr, then yields to the shelf specimen.
 */
export function VesselMesh() {
  const quality = useHotshop((s) => s.quality);
  const groupRef = useRef<THREE.Group>(null);
  const spinRef = useRef<THREE.Group>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const scratchColor = useMemo(() => new THREE.Color(), []);

  const surface = useMemo(() => createVesselSurface(), []);
  const material = useMemo(() => createHeroGlassMaterial(quality), [quality]);
  const ringGeo = useMemo(() => new THREE.TorusGeometry(1, 0.045, 8, 40), []);
  const ringMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: new THREE.Color("#ffe6b0"),
        transparent: true,
        opacity: 0.9,
        depthTest: false,
        toneMapped: false,
      }),
    [],
  );

  useEffect(() => () => surface.dispose(), [surface]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(
    () => () => {
      ringGeo.dispose();
      ringMat.dispose();
    },
    [ringGeo, ringMat],
  );

  useFrame(() => {
    const group = groupRef.current;
    const spin = spinRef.current;
    const ring = ringRef.current;
    const light = lightRef.current;
    if (!group || !spin) return;

    const { phase, activityKind, temperature, colour, radii, heightScale, wobble, angle, gatherAmount } = engine;
    const activityProgress = engine.activityDuration > 0 ? clamp01(engine.activityElapsed / engine.activityDuration) : 0;
    const H = SIM.vesselHeight * heightScale;
    const P = LAYOUT.pipe;
    const tipX = sceneState.tipX;

    const gathering = activityKind === "gather";
    const transferring = activityKind === "transfer";
    const gathered = phase === "gathered";
    const annealing = phase === "annealing";
    const visible = (gathering && gatherAmount > 0.002) || gathered || annealing;

    if (!visible) {
      if (group.visible) group.visible = false;
      return;
    }
    group.visible = true;

    const glass = updateHeroGlass(material, quality, temperature, colour);
    let ringVisible = false;
    const u = pointerState.u;

    if (annealing) {
      // Resting on the lehr bed, upright and no longer spinning.
      const S = LAYOUT.lehr.vesselScale;
      const bay = LAYOUT.lehr.bay;
      group.position.set(bay.x, bay.y, bay.z);
      group.rotation.set(0, 0, 0);
      spin.rotation.y = 0;
      surface.update(radii, heightScale, wobble, S);
      sceneState.vesselX = bay.x;
      sceneState.vesselY = bay.y + H * S * 0.42;
      sceneState.vesselZ = bay.z;
      sceneState.vesselScale = S;
    } else if (transferring) {
      // Arc from the pipe tip into the lehr doorway.
      const t = easeInOutCubic(clamp01(activityProgress));
      const S = LAYOUT.lehr.vesselScale;
      const bay = LAYOUT.lehr.bay;
      const arc = Math.sin(Math.PI * t) * 0.62;
      const fromX = P.restTipX - H * 0.38;
      group.position.set(fromX + (bay.x - fromX) * t, P.y + (bay.y - P.y) * t + arc, P.z + (bay.z - P.z) * t);
      group.rotation.set(0, 0, (Math.PI / 2) * (1 - t));
      spin.rotation.y = angle * (1 - t * 0.7);
      surface.update(radii, heightScale, wobble, 1 + (S - 1) * t);
      sceneState.vesselX = group.position.x;
      sceneState.vesselY = group.position.y + 0.22;
      sceneState.vesselZ = group.position.z;
      sceneState.vesselScale = 1;
    } else {
      // On the blowpipe, hanging toward -X.
      group.position.set(tipX, P.y, P.z);
      group.rotation.set(0, 0, Math.PI / 2);
      spin.rotation.y = angle;
      const scale = gathering ? 0.22 + 0.78 * gatherAmount : 1;
      surface.update(radii, heightScale, gathering ? 0 : wobble, scale);
      ringVisible = !gathering && canShapeNow(useHotshop.getState().selectedTool);
      sceneState.vesselX = tipX - H * 0.42;
      sceneState.vesselY = P.y;
      sceneState.vesselZ = P.z;
      sceneState.vesselScale = 1;
    }

    if (ring) {
      ring.visible = ringVisible;
      if (ringVisible) {
        ring.position.y = u * H + 0.02;
        const s = radiusAtU(radii, u) * 1.18 + 0.055;
        ring.scale.set(s, s, s);
        ringMat.opacity = 0.62 + 0.3 * Math.sin(fxState.time * 5.4);
      }
    }

    // Warm bounce light from the hot glass onto the bench and tunnel.
    if (light) {
      const glow = annealing ? glass.glow * 0.7 : glass.glow;
      const c = hotGlowColor(temperature);
      scratchColor.setRGB(c.r, c.g, c.b, THREE.SRGBColorSpace);
      light.color.copy(scratchColor);
      light.intensity = glow * 5.2;
    }
  });

  const localU = (e: { point: THREE.Vector3 }): number => {
    const mesh = meshRef.current;
    if (!mesh) return 0.5;
    const local = mesh.worldToLocal(e.point.clone());
    const h = SIM.vesselHeight * Math.max(0.2, engine.heightScale);
    return clamp(local.y / h, 0, 1);
  };

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (!groupRef.current?.visible) return;
    const u = localU(e);
    pointerState.overVessel = true;
    useHotshop.getState().setPointerU(u);
    document.body.style.cursor = canShapeNow(useHotshop.getState().selectedTool) ? "crosshair" : "pointer";
    e.stopPropagation();
  };

  const onOut = () => {
    pointerState.overVessel = false;
    document.body.style.cursor = "";
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return;
    e.stopPropagation();
    const u = localU(e);
    const st = useHotshop.getState();
    if (canShapeNow(st.selectedTool)) {
      st.applyToolAt(st.selectedTool, u);
    } else {
      st.inspect("vessel");
    }
  };

  return (
    <>
    <ToolActor />
    <group ref={groupRef} position={[LAYOUT.pipe.restTipX, LAYOUT.pipe.y, LAYOUT.pipe.z]} rotation={[0, 0, Math.PI / 2]}>
      <group ref={spinRef}>
        <mesh
          ref={meshRef}
          geometry={surface.geometry}
          material={material}
          onPointerMove={onMove}
          onPointerOut={onOut}
          onClick={onClick}
          frustumCulled={false}
        />
        <mesh
          ref={ringRef}
          geometry={ringGeo}
          material={ringMat}
          visible={false}
          renderOrder={6}
          rotation={[Math.PI / 2, 0, 0]}
        />
      </group>
      {/* Local +Y points down the vessel (toward -X on the pipe), so 0.42 lands mid-body. */}
      <pointLight ref={lightRef} position={[0.25, 0.42, 0]} intensity={0} distance={4.8} decay={2} />
    </group>
    </>
  );
}
