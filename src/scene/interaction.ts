import type { ThreeEvent } from "@react-three/fiber";
import { useHotshop, type InspectTarget } from "../state/store";

/**
 * Pointer handlers that let an object open its inspection card. Clicking after
 * an orbit drag is ignored so rotating the camera never triggers inspection.
 */
export function inspectHandlers(target: InspectTarget, focusId?: string) {
  return {
    onClick: (e: ThreeEvent<MouseEvent>) => {
      if (e.delta > 6) return;
      e.stopPropagation();
      useHotshop.getState().inspect(target, focusId ?? null);
    },
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      document.body.style.cursor = "";
    },
  };
}

/** Raycast hit on a non-interactive decoration should not fall through handlers. */
export function stopPropagation(e: ThreeEvent<PointerEvent>): void {
  e.stopPropagation();
}
