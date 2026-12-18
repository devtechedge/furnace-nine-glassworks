import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { createSpecimenMaterial, type GlassQuality } from "../materials/glass";
import { M } from "../materials/materials";
import { getTextures, labelTexture } from "../materials/textures";
import { createVesselSurface } from "../geometry/vesselGeometry";
import type { Specimen } from "../simulation/specimen";
import { useHotshop } from "../state/store";
import { inspectHandlers } from "./interaction";
import { LAYOUT, shelfSlot } from "./layout";

/** One finished vessel on the shelf, built from its stored profile. */
function SpecimenPiece({
  specimen,
  slot,
  quality,
  isLatest,
}: {
  specimen: Specimen;
  slot: number;
  quality: GlassQuality;
  isLatest: boolean;
}) {
  const surface = useMemo(() => createVesselSurface(), []);
  const material = useMemo(() => createSpecimenMaterial(specimen.colour, quality), [specimen.colour, quality]);
  const plate = useMemo(() => labelTexture([specimen.name.toUpperCase(), `${specimen.grade} · ${specimen.score}`], { width: 320, height: 92 }), [specimen.name, specimen.grade, specimen.score]);
  const glowMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: getTextures().glow,
        color: new THREE.Color("#ffdca6"),
        transparent: true,
        opacity: isLatest ? 0.34 : 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    [isLatest],
  );

  useEffect(() => {
    surface.update(specimen.radii, specimen.heightScale, specimen.wobble, LAYOUT.shelf.specimenScale);
  }, [surface, specimen]);

  useEffect(() => () => surface.dispose(), [surface]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(() => () => plate.dispose(), [plate]);
  useEffect(() => () => glowMat.dispose(), [glowMat]);

  const slotPos = shelfSlot(slot);
  const handlers = useMemo(() => inspectHandlers("shelf", specimen.id), [specimen.id]);
  const width = (LAYOUT.shelf.maxX - LAYOUT.shelf.minX) / LAYOUT.shelf.columns;

  return (
    <group position={[slotPos.x, slotPos.y, slotPos.z + 0.03]}>
      <mesh
        geometry={surface.geometry}
        material={material}
        frustumCulled={false}
        {...handlers}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      />
      {/* Soft halo behind the newest piece */}
      <mesh position={[0, 0.3, -0.13]} material={glowMat}>
        <planeGeometry args={[0.62, 0.78]} />
      </mesh>
      {/* Brass nameplate on the shelf lip */}
      <mesh position={[0, -0.052, 0.215]} rotation={[-0.18, 0, 0]}>
        <planeGeometry args={[Math.min(0.36, width * 0.78), 0.092]} />
        <meshStandardMaterial map={plate} roughness={0.5} metalness={0.45} emissive="#3a2a14" emissiveIntensity={0.4} />
      </mesh>
    </group>
  );
}

/**
 * Two-tier display shelf on the back wall beside the window. Slots fill left
 * to right; specimens past twelve rotate off the shelf but stay in the gallery.
 */
export function SpecimenShelf() {
  const specimens = useHotshop((s) => s.specimens);
  const latestId = useHotshop((s) => s.latestSpecimenId);
  const quality = useHotshop((s) => s.quality);
  const S = LAYOUT.shelf;
  const handlers = useMemo(() => inspectHandlers("shelf"), []);
  const wood = M.timber(3, 1, "dark");
  const woodWarm = M.timber(3, 1, "bench");
  const brass = M.brass();
  const iron = M.darkIron();

  // Little warm lamp bulbs along the crown, plus two soft practicals in front
  // of the shelf so finished glass catches highlights instead of sitting dark.
  const bulbs = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd9a2"), toneMapped: false }),
    [],
  );
  useEffect(() => () => bulbs.dispose(), [bulbs]);

  const width = S.maxX - S.minX;
  const cx = (S.minX + S.maxX) / 2;
  const plankT = 0.065;

  return (
    <group>
      {/* Back panel */}
      <group {...handlers}>
        <mesh position={[cx, (S.minY + S.maxY) / 2, S.z - S.depth / 2 - 0.06]} material={wood} receiveShadow>
          <boxGeometry args={[width + 0.12, S.maxY - S.minY + 0.1, 0.05]} />
        </mesh>
        {/* Lower plank */}
        <mesh position={[cx, S.tierLowerY - plankT / 2, S.z - 0.02]} material={woodWarm} castShadow receiveShadow>
          <boxGeometry args={[width + 0.1, plankT, S.depth]} />
        </mesh>
        {/* Upper plank */}
        <mesh position={[cx, S.tierUpperY - plankT / 2, S.z - 0.02]} material={woodWarm} castShadow receiveShadow>
          <boxGeometry args={[width + 0.1, plankT, S.depth]} />
        </mesh>
        {/* Crown */}
        <mesh position={[cx, S.maxY + 0.04, S.z - 0.02]} material={woodWarm} castShadow>
          <boxGeometry args={[width + 0.22, 0.09, S.depth + 0.08]} />
        </mesh>
        {/* Side uprights */}
        {[S.minX - 0.04, S.maxX + 0.04].map((x) => (
          <mesh key={x} position={[x, (S.minY + S.maxY) / 2, S.z - 0.02]} material={wood} castShadow>
            <boxGeometry args={[0.08, S.maxY - S.minY + 0.14, S.depth + 0.03]} />
          </mesh>
        ))}
        {/* Mid uprights */}
        {[S.minX + width / 3, S.minX + (width * 2) / 3].map((x) => (
          <mesh key={x} position={[x, (S.minY + S.maxY) / 2, S.z - S.depth / 2 - 0.02]} material={wood}>
            <boxGeometry args={[0.045, S.maxY - S.minY, 0.04]} />
          </mesh>
        ))}
        {/* Brass rail along the lip of both planks */}
        {[S.tierLowerY - 0.015, S.tierUpperY - 0.015].map((y) => (
          <mesh key={y} position={[cx, y, S.z + S.depth / 2 - 0.035]} rotation={[0, 0, Math.PI / 2]} material={brass}>
            <cylinderGeometry args={[0.012, 0.012, width + 0.06, 10]} />
          </mesh>
        ))}
        {/* Gothic brackets under each tier */}
        {[S.minX + 0.3, cx, S.maxX - 0.3].map((x) =>
          [S.tierLowerY, S.tierUpperY].map((y) => (
            <mesh key={`${x}-${y}`} position={[x, y - 0.12, S.z - S.depth / 2 - 0.05]} material={iron}>
              <boxGeometry args={[0.045, 0.2, 0.12]} />
            </mesh>
          )),
        )}
        {/* Small brass lamp bar on the crown */}
        <mesh position={[cx, S.maxY + 0.13, S.z - 0.02]} material={iron}>
          <boxGeometry args={[width * 0.82, 0.035, 0.06]} />
        </mesh>
        {Array.from({ length: 6 }, (_, i) => {
          const x = S.minX + ((i + 0.5) * width) / S.columns;
          return (
            <mesh key={i} position={[x, S.maxY + 0.105, S.z - 0.01]} material={bulbs}>
              <sphereGeometry args={[0.034, 10, 8]} />
            </mesh>
          );
        })}
        <pointLight position={[S.minX + width * 0.27, S.maxY + 0.02, S.z + 0.42]} color="#ffcf96" intensity={7} distance={3.1} decay={2} />
        <pointLight position={[S.minX + width * 0.73, S.maxY + 0.02, S.z + 0.42]} color="#ffcf96" intensity={7} distance={3.1} decay={2} />
      </group>

      {/* Specimens */}
      {specimens.slice(0, 12).map((s, i) => (
        <SpecimenPiece key={s.id} specimen={s} slot={i} quality={quality} isLatest={s.id === latestId} />
      ))}

      {/* Empty-slot placeholders: faint ring marks on the planks */}
      {specimens.length === 0 &&
        Array.from({ length: 6 }, (_, i) => {
          const x = S.minX + ((i + 0.5) * width) / S.columns;
          return (
            <mesh key={i} position={[x, S.tierLowerY + 0.006, S.z + 0.02]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.085, 0.1, 24]} />
              <meshBasicMaterial color="#c9a25e" transparent opacity={0.22} />
            </mesh>
          );
        })}
    </group>
  );
}
