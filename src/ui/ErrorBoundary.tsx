import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

/** Catches render failures anywhere in the hotshop and offers a clean reload. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false, message: "" };

  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, message: error instanceof Error ? error.message : "Unexpected error" };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep a console trace for debugging without surfacing internals in the UI.
    console.error("FURNACE NINE crashed while rendering", error, info.componentStack);
  }

  override render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="fatal-screen" role="alert" data-testid="error-fallback">
        <div className="fatal-card">
          <p className="eyebrow">Furnace Nine</p>
          <h1>The furnaces need a moment</h1>
          <p>
            Something went wrong while drawing the hotshop. Your saved specimens are safe in this browser. Reload to
            relight the workshop.
          </p>
          <p className="fatal-detail">{this.state.message}</p>
          <button type="button" className="btn primary" onClick={() => window.location.reload()}>
            Reload the hotshop
          </button>
        </div>
      </div>
    );
  }
}
