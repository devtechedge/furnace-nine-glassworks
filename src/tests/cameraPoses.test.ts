import { describe, expect, it } from "vitest";
import {
  INSPECT_POSES,
  LOWER_SHELF_COLUMNS,
  MOBILE_POSES,
  MOBILE_PULLBACK,
  focusPose,
  resolvePose,
  shelfCentreX,
  shelfFocusSlot,
} from "../scene/cameraPoses";
import { CAMERA_POSES, LAYOUT, shelfSlot } from "../scene/layout";

const PRESETS = ["overview", "furnace", "bench", "lehr", "gallery"] as const;
const INSPECTIONS = ["furnace", "gloryhole", "blowpipe", "toolrack", "vessel", "lehr", "shelf"] as const;

function close(a: readonly number[], b: readonly number[], digits = 5): void {
  expect(a.length).toBe(b.length);
  for (let i = 0; i < a.length; i++) expect(a[i]!).toBeCloseTo(b[i]!, digits);
}

function closePose(a: { position: readonly number[]; target: readonly number[] }, b: { position: readonly number[]; target: readonly number[] }): void {
  close(a.position, b.position);
  close(a.target, b.target);
}

describe("camera poses", () => {
  it("desktop presets resolve straight to their authored poses", () => {
    for (const preset of PRESETS) {
      expect(resolvePose(preset, null, false, null, shelfCentreX(4))).toEqual(CAMERA_POSES[preset]);
    }
  });

  it("inspection targets take precedence over presets on desktop", () => {
    for (const target of INSPECTIONS) {
      expect(resolvePose("overview", target, false, null, shelfCentreX(0))).toEqual(INSPECT_POSES[target]);
    }
  });

  it("frames the gallery from the aisle between the annealing lehr and the shelf", () => {
    const gallery = CAMERA_POSES.gallery;
    // Camera sits behind the lehr's back wall (min z -1.85) so the kiln never
    // blocks the shelf on the back wall.
    expect(gallery.position[2]).toBeGreaterThan(LAYOUT.lehr.minZ);
    expect(gallery.position[2]).toBeLessThan(0);
    expect(gallery.target[2]).toBeCloseTo(LAYOUT.shelf.z, 2);
    expect(gallery.target[0]).toBeGreaterThan(LAYOUT.shelf.minX);
    expect(gallery.target[0]).toBeLessThan(LAYOUT.shelf.maxX);
  });

  it("pulls the furnace view clear of the glory hole block", () => {
    const furnace = CAMERA_POSES.furnace;
    // The glory hole block spans x -3.35..-1.82, z 0.42..1.58 in front of the
    // melting furnace. The preset camera stands to its right and behind it so
    // the line of sight to the furnace mouth passes its open side.
    expect(furnace.position[0]).toBeGreaterThan(LAYOUT.glory.maxX);
    expect(furnace.position[2]).toBeLessThan(LAYOUT.glory.minZ);
    expect(furnace.target[0]).toBeLessThan(LAYOUT.glory.minX);
    expect(furnace.target[2]).toBeGreaterThanOrEqual(LAYOUT.furnace.mouthZ - 0.2);
  });

  it("pulls a focused specimen into close-up on desktop and mobile", () => {
    const slot = shelfSlot(1);
    const desktop = resolvePose("gallery", null, false, slot, shelfCentreX(4));
    closePose(desktop, focusPose(slot, false));
    closePose(desktop, {
      position: [slot.x + 0.38, slot.y + 0.62, slot.z + 2.5],
      target: [slot.x, slot.y + 0.2, slot.z],
    });
    // The lens sits in the aisle between the shelf and the lehr's back wall.
    expect(desktop.position[2]).toBeGreaterThan(LAYOUT.shelf.z);
    expect(desktop.position[2]).toBeLessThan(LAYOUT.lehr.minZ);
    expect(desktop.position[2]).toBeGreaterThan(slot.z + 2);

    const mobile = resolvePose("gallery", null, true, slot, shelfCentreX(4));
    closePose(mobile, focusPose(slot, true));
    expect(mobile.position[2]).toBeGreaterThan(desktop.position[2]);
    expect(mobile.position[1]).toBeLessThan(desktop.position[1]);
  });

  it("applies focus only while the gallery or shelf inspector is active", () => {
    const slot = shelfSlot(2);
    const focused = focusPose(slot, false);
    // Focus set while another preset or inspection target is active is ignored.
    expect(resolvePose("bench", null, false, slot, shelfCentreX(3))).toEqual(CAMERA_POSES.bench);
    expect(resolvePose("gallery", "lehr", false, slot, shelfCentreX(3))).toEqual(INSPECT_POSES.lehr);
    // The shelf inspector and the plain gallery preset both honour the focus.
    closePose(resolvePose("bench", "shelf", false, slot, shelfCentreX(3)), focused);
    closePose(resolvePose("gallery", null, false, slot, shelfCentreX(3)), focused);
    closePose(resolvePose("gallery", "shelf", true, slot, shelfCentreX(3)), focusPose(slot, true));
  });

  it("resolves a focused shelf id only for displayed slots", () => {
    const specimens = Array.from({ length: 14 }, (_, i) => ({ id: `piece-${i}` }));
    expect(shelfFocusSlot(specimens, null)).toBeNull();
    expect(shelfFocusSlot(specimens, "missing")).toBeNull();
    expect(shelfFocusSlot(specimens, "piece-3")).toEqual(shelfSlot(3));
    expect(shelfFocusSlot(specimens, "piece-11")).toEqual(shelfSlot(11));
    // Slot 12 and beyond are kept in the drawer, not on the physical shelf.
    expect(shelfFocusSlot(specimens, "piece-12")).toBeNull();
    expect(shelfFocusSlot(specimens, "piece-13")).toBeNull();
  });

  it("centres the portrait shelf view on the occupied lower columns", () => {
    const shelfCentre = (LAYOUT.shelf.minX + LAYOUT.shelf.maxX) / 2;
    expect(shelfCentreX(0)).toBeCloseTo(shelfCentre, 5);
    expect(shelfCentreX(1)).toBeCloseTo(shelfSlot(0).x, 5);
    expect(shelfCentreX(3)).toBeCloseTo((shelfSlot(0).x + shelfSlot(2).x) / 2, 5);
    expect(shelfCentreX(6)).toBeCloseTo((shelfSlot(0).x + shelfSlot(5).x) / 2, 5);
    // Pieces on the upper tier do not shift the centring past the six columns.
    expect(shelfCentreX(9)).toBeCloseTo(shelfCentreX(6), 5);
    expect(shelfCentreX(-4)).toBeCloseTo(shelfCentre, 5);

    const centred = resolvePose("gallery", null, true, null, shelfCentreX(2));
    expect(centred.target[0]).toBeCloseTo(shelfCentreX(2), 5);
    expect(centred.position[0]).toBeCloseTo(shelfCentreX(2) - 0.25, 5);
    expect(centred.position[1]).toBeGreaterThan(3);
    // The shelf inspector without a focus shares the same portrait framing.
    expect(resolvePose("overview", "shelf", true, null, shelfCentreX(2))).toEqual(centred);
  });

  it("uses tuned long-lens poses on mobile for furnace and lehr", () => {
    expect(resolvePose("furnace", null, true, null, shelfCentreX(0))).toEqual(MOBILE_POSES.furnace!);
    expect(resolvePose("lehr", null, true, null, shelfCentreX(0))).toEqual(MOBILE_POSES.lehr!);
    expect(resolvePose("overview", "lehr", true, null, shelfCentreX(0))).toEqual(MOBILE_POSES.lehr!);
    // Portrait furnace camera clears the glory hole block from the same aisle.
    expect(MOBILE_POSES.furnace!.position[0]).toBeGreaterThan(LAYOUT.glory.maxX);
  });

  it("pulls back and lifts other presets on narrow portrait screens", () => {
    const base = CAMERA_POSES.overview;
    const mobile = resolvePose("overview", null, true, null, shelfCentreX(0));
    const targetY = base.target[1] - 0.12;
    const expected = {
      target: [base.target[0], targetY, base.target[2]],
      position: [
        base.target[0] + (base.position[0] - base.target[0]) * MOBILE_PULLBACK,
        targetY + (base.position[1] - base.target[1]) * MOBILE_PULLBACK + 0.24,
        base.target[2] + (base.position[2] - base.target[2]) * MOBILE_PULLBACK,
      ],
    };
    closePose(mobile, expected);
    // The pulled-back camera is strictly farther from its target than desktop.
    const dist = (p: { position: number[]; target: number[] }) =>
      Math.hypot(p.position[0]! - p.target[0]!, p.position[1]! - p.target[1]!, p.position[2]! - p.target[2]!);
    expect(dist(mobile)).toBeGreaterThan(dist(base));

    const inspecting = resolvePose("overview", "vessel", true, null, shelfCentreX(0));
    const baseInspect = INSPECT_POSES.vessel;
    close(inspecting.target, [baseInspect.target[0], baseInspect.target[1] - 0.12, baseInspect.target[2]]);
  });

  it("alternates shelf slots across six columns and two tiers", () => {
    expect(shelfSlot(0).y).toBe(LAYOUT.shelf.tierLowerY);
    expect(shelfSlot(LOWER_SHELF_COLUMNS - 1).y).toBe(LAYOUT.shelf.tierLowerY);
    expect(shelfSlot(LOWER_SHELF_COLUMNS).y).toBe(LAYOUT.shelf.tierUpperY);
    expect(shelfSlot(0).x).toBeLessThan(shelfSlot(5).x);
    // Slot six starts the upper tier directly above slot zero.
    expect(shelfSlot(LOWER_SHELF_COLUMNS).x).toBeCloseTo(shelfSlot(0).x, 5);
    expect(shelfSlot(0).z).toBeGreaterThan(LAYOUT.shelf.z);
  });
});
