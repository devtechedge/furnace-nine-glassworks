import { useState, type ReactNode } from "react";
import { hasWebGL } from "./webgl";

/** Renders a helpful fallback instead of an empty canvas when WebGL is unavailable. */
export function WebGLGate({ children }: { children: ReactNode }) {
  const [supported] = useState<boolean>(() => hasWebGL());
  if (supported) return <>{children}</>;
  return (
    <div className="fatal-screen" role="alert" data-testid="webgl-fallback">
      <div className="fatal-card">
        <p className="eyebrow">Furnace Nine</p>
        <h1>This browser cannot light the furnaces</h1>
        <p>
          FURNACE NINE draws its hotshop with WebGL. Turn on hardware acceleration or open the page in a current desktop
          or mobile browser, then reload.
        </p>
        <button type="button" className="btn primary" onClick={() => window.location.reload()}>
          Try again
        </button>
      </div>
    </div>
  );
}
