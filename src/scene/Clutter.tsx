import { useMemo } from "react";
import { createRng } from "../simulation/math";
import { M } from "../materials/materials";
import type { QualityTier } from "../state/store";

/** Oak barrel with iron hoops. */
function Barrel({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const wood = M.timber(3, 1, "dark");
  const iron = M.iron(1);
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.46, 0]} material={wood} castShadow receiveShadow>
        <cylinderGeometry args={[0.25, 0.32, 0.92, 18, 1]} />
      </mesh>
      <mesh position={[0, 0.46, 0]} material={M.matte(0x3a2618, 0.85, 0.02)} scale={[0.92, 1.0, 0.92]}>
        <cylinderGeometry args={[0.305, 0.305, 0.94, 18]} />
      </mesh>
      {[0.16, 0.46, 0.76].map((y, i) => (
        <mesh key={y} position={[0, y, 0]} material={iron} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[i === 1 ? 0.325 : 0.3, 0.014, 6, 22]} />
        </mesh>
      ))}
    </group>
  );
}

/** Wooden shipping crate. */
function Crate({
  position,
  rotation = [0, 0, 0],
  size = [0.7, 0.52, 0.6],
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  size?: [number, number, number];
}) {
  const wood = M.timber(1, 1, "dark");
  const slat = M.timber(1, 1, "bench");
  const [w, h, d] = size;
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, h / 2, 0]} material={wood} castShadow receiveShadow>
        <boxGeometry args={[w, h, d]} />
      </mesh>
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`${sx}-${sz}`} position={[sx * (w / 2 - 0.03), h / 2, sz * (d / 2 + 0.012)]} material={slat}>
            <boxGeometry args={[0.075, h, 0.03]} />
          </mesh>
        )),
      )}
      {[-1, 1].map((sz) => (
        <mesh key={sz} position={[0, h - 0.035, sz * (d / 2 + 0.02)]} material={slat} castShadow>
          <boxGeometry args={[w + 0.06, 0.07, 0.035]} />
        </mesh>
      ))}
    </group>
  );
}

/** Worker stool with a turned seat. */
function Stool({ position, rotation = 0 }: { position: [number, number, number]; rotation?: number }) {
  const wood = M.timber(1, 1, "dark");
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.55, 0]} material={wood} castShadow receiveShadow>
        <cylinderGeometry args={[0.19, 0.17, 0.055, 20]} />
      </mesh>
      {[0, 1, 2, 3].map((i) => {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.14, 0.27, Math.sin(a) * 0.14]} rotation={[Math.sin(a) * 0.1, 0, -Math.cos(a) * 0.1]} material={wood} castShadow>
            <cylinderGeometry args={[0.024, 0.032, 0.55, 10]} />
          </mesh>
        );
      })}
      <mesh position={[0, 0.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.iron(1)}>
        <torusGeometry args={[0.15, 0.014, 6, 18]} />
      </mesh>
    </group>
  );
}

/** Step ladder leaning near the furnace. */
function Ladder({ position, rotation = [0, 0, 0] }: { position: [number, number, number]; rotation?: [number, number, number] }) {
  const wood = M.timber(1, 2, "bench");
  return (
    <group position={position} rotation={rotation}>
      {[-0.2, 0.2].map((x) => (
        <group key={x}>
          <mesh position={[x, 0.8, 0.16]} rotation={[0.24, 0, 0]} material={wood} castShadow>
            <boxGeometry args={[0.055, 1.7, 0.045]} />
          </mesh>
          <mesh position={[x, 0.8, -0.16]} rotation={[-0.24, 0, 0]} material={wood} castShadow>
            <boxGeometry args={[0.055, 1.7, 0.045]} />
          </mesh>
        </group>
      ))}
      {[0.28, 0.66, 1.04, 1.42].map((y, i) => {
        const spread = 0.32 - (y / 1.7) * 0.32 * 1.88 + 0.02;
        return (
          <mesh key={y} position={[0, y, spread * 0.55 * (i % 2 === 0 ? 1 : -1) * 0.5]} material={M.timber(1, 1, "dark")} castShadow>
            <boxGeometry args={[0.46, 0.035, 0.2]} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Coiled rope on the floor. */
function RopeCoil({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {[0.2, 0.31, 0.42, 0.53].map((r, i) => (
        <mesh key={r} position={[0, 0.035 + i * 0.05, 0]} rotation={[Math.PI / 2 + (i % 2 === 0 ? 0.04 : -0.04), 0, i * 0.8]} material={M.matte(0x9a8156, 0.95, 0)} castShadow>
          <torusGeometry args={[r, 0.032, 8, 26]} />
        </mesh>
      ))}
    </group>
  );
}

/** Wooden glassmaker's moulds and blocks standing beside the bench. */
function Moulds({ position }: { position: [number, number, number] }) {
  const wood = M.matte(0x6e4c30, 0.8, 0.03);
  const iron = M.iron(1);
  return (
    <group position={position}>
      {/* Open-and-shut wooden mould */}
      <group position={[-0.2, 0, 0]} rotation={[0, 0.2, 0]}>
        <mesh position={[0, 0.42, 0]} material={wood} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 0.84, 14, 1, false, 0, Math.PI]} />
        </mesh>
        <mesh position={[0, 0.42, 0]} rotation={[0, Math.PI, 0]} material={wood} castShadow>
          <cylinderGeometry args={[0.14, 0.16, 0.84, 14, 1, false, 0, Math.PI]} />
        </mesh>
        {[0.14, 0.7].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={iron}>
            <torusGeometry args={[0.165, 0.015, 6, 18]} />
          </mesh>
        ))}
      </group>
      <group position={[0.22, 0, 0.08]} rotation={[0, -0.3, 0]}>
        <mesh position={[0, 0.28, 0]} material={wood} castShadow>
          <cylinderGeometry args={[0.12, 0.13, 0.56, 12]} />
        </mesh>
        <mesh position={[0, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]} material={iron}>
          <torusGeometry args={[0.13, 0.014, 6, 16]} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Assorted workshop clutter that frames the working area. The low quality
 * tier keeps only the pieces closest to the bench so software rasterisers
 * spend their draw calls on the furnace and glass instead.
 */
export function Clutter({ quality = "high" }: { quality?: QualityTier }) {
  const light = quality === "low";
  const dark = M.darkIron();
  const splinters = useMemo(() => {
    if (light) return [];
    const rng = createRng(3030);
    return Array.from({ length: 10 }, () => ({
      x: -6.4 + rng() * 12.6,
      z: -4.4 + rng() * 8.8,
      r: rng() * Math.PI,
      l: 0.12 + rng() * 0.24,
    }));
  }, [light]);
  return (
    <group>
      {!light && (
        <>
          {/* Left rear: barrels by the wall */}
          <Barrel position={[-6.7, 0, 3.85]} scale={1.05} />
          <Barrel position={[-6.0, 0, 4.35]} scale={0.92} />
          <Barrel position={[-6.55, 0.92, 3.95]} scale={0.82} />

          {/* Right rear: crates near the gallery corner */}
          <Crate position={[6.55, 0, 3.55]} rotation={[0, -0.2, 0]} size={[0.86, 0.62, 0.68]} />
          <Crate position={[6.6, 0.62, 3.5]} rotation={[0, 0.14, 0]} size={[0.62, 0.44, 0.56]} />
          <Crate position={[6.3, 0, 2.62]} rotation={[0, 0.5, 0]} size={[0.58, 0.44, 0.5]} />
          <Crate position={[6.6, 0.9, -3.9]} rotation={[0, -0.1, 0]} size={[0.6, 0.4, 0.5]} />

          {/* Step ladder leaning near the glory hole */}
          <Ladder position={[-2.2, 0, -2.4]} rotation={[0, 0.5, 0]} />

          {/* Rope coil */}
          <RopeCoil position={[2.95, 0, 2.85]} />
        </>
      )}

      {/* Stool beside the bench */}
      <Stool position={[0.25, 0, 2.55]} rotation={0.5} />
      {!light && <Stool position={[-1.25, 0, 2.25]} rotation={-0.4} />}

      {/* Glassmaker moulds by the bench's right end */}
      <Moulds position={[2.55, 0, 1.98]} />

      {/* Spare blowpipes leaning against the right wall */}
      {(light ? [0, 1] : [0, 1, 2]).map((i) => (
        <mesh key={i} position={[6.95, 1.25, -1.7 + i * 0.16]} rotation={[0.12 * (i - 1), 0, 0.14]} material={M.steel(2)} castShadow={!light}>
          <cylinderGeometry args={[0.03, 0.035, 2.9, 12]} />
        </mesh>
      ))}

      {!light && (
        <>
          {/* Wooden planks stack */}
          <group position={[-4.6, 0, 3.3]} rotation={[0, -0.15, 0]}>
            {[0, 1, 2, 3].map((i) => (
              <mesh key={i} position={[(i % 2) * 0.04, 0.05 + i * 0.065, 0]} rotation={[0, (i - 1.5) * 0.05, 0]} material={M.timber(1, 2, "dark")} castShadow>
                <boxGeometry args={[2.2, 0.058, 0.28]} />
              </mesh>
            ))}
          </group>

          {/* Floor splinters / cullet chips */}
          {splinters.map((s, i) => (
            <mesh key={i} position={[s.x, 0.012, s.z]} rotation={[0, s.r, 0]} material={dark}>
              <boxGeometry args={[s.l, 0.014, 0.03]} />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}
