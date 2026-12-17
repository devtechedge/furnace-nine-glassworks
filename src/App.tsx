import { useEffect } from "react";
import { HotshopScene } from "./scene/HotshopScene";
import { applyDetectedQuality } from "./scene/quality";
import { useHotshop } from "./state/store";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { Hud } from "./ui/Hud";
import { WebGLGate } from "./ui/WebGLGate";

export default function App() {
  useEffect(() => {
    applyDetectedQuality();
    useHotshop.getState().init();
  }, []);

  return (
    <div className="app" data-testid="app">
      <ErrorBoundary>
        <WebGLGate>
          <ErrorBoundary>
            <HotshopScene />
            <Hud />
          </ErrorBoundary>
        </WebGLGate>
      </ErrorBoundary>
    </div>
  );
}
