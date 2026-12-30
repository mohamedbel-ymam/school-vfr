import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ElabErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
}

interface ElabErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Shared anti-crash ErrorBoundary for all 3D (WebGL/Three.js) & 2D E-Lab simulators.
 * Prevents white screens on low-end phones or interactive whiteboards if WebGL context drops.
 */
export class ElabErrorBoundary extends React.Component<
  ElabErrorBoundaryProps,
  ElabErrorBoundaryState
> {
  constructor(props: ElabErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): ElabErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || "Interruption du moteur graphique WebGL.",
    };
  }

  handleReset = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-[480px] w-full flex-col items-center justify-center gap-4 rounded-2xl border border-amber-500/40 bg-slate-950 p-6 text-center text-slate-100">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-400">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h3 className="text-base font-bold">
              {this.props.title || "Réinitialisation du laboratoire 3D nécessaire"}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Le contexte graphique a été interrompu ({this.state.message}). Cliquez ci-dessous pour relancer la simulation sans perdre votre session.
            </p>
          </div>
          <button
            type="button"
            onClick={this.handleReset}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
          >
            <RotateCcw className="h-4 w-4" />
            Relancer la simulation
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ElabErrorBoundary;
