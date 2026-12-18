import { DustMotes, HazeCards } from "../effects/Atmosphere";
import { Post } from "../effects/Post";
import type { QualityTier } from "../state/store";
import { AnnealingLehr } from "./AnnealingLehr";
import { Blowpipe } from "./Blowpipe";
import { CameraRig } from "./CameraRig";
import { Clutter } from "./Clutter";
import { Environment } from "./Environment";
import { GloryHole, MeltingFurnace } from "./Furnaces";
import { SimulationDriver } from "./SimulationDriver";
import { SpecimenShelf } from "./SpecimenShelf";
import { ToolWall } from "./ToolWall";
import { VesselMesh } from "./VesselMesh";
import { Workbench } from "./Workbench";
import { Workshop } from "./Workshop";

/** Everything that lives inside the R3F canvas. */
export function SceneRoot({ quality }: { quality: QualityTier }) {
  return (
    <>
      <SimulationDriver />
      <CameraRig />
      <Environment quality={quality} />

      <Workshop />
      <MeltingFurnace />
      <GloryHole />
      <Workbench />
      <ToolWall />
      <Blowpipe />
      <VesselMesh />
      <AnnealingLehr />
      <SpecimenShelf />
      <Clutter quality={quality} />

      <HazeCards />
      <DustMotes count={quality === "low" ? 54 : 120} />
      <Post quality={quality} />
    </>
  );
}
