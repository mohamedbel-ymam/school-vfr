import React, { useCallback, useEffect, useState } from "react";
import { ElabErrorBoundary } from "../../core/ElabErrorBoundary";
import { StudioHUD } from "./components/hud/StudioHUD";
import { StudioScene } from "./components/three/StudioScene";
import {
  analyzeAtPoint,
  computeIntegralsAndVolume,
  evaluateGrowthDuel,
  evaluatePiecewiseContinuity,
  evaluateTVI,
  formatFrNumber,
  roundTo,
} from "./engine/analysisSolver";
import { analysisSound } from "./engine/soundEngine";
import { useAnalysisStore } from "./store/useAnalysisStore";
import type { AnalysisLabParams } from "./types/analysis";

interface ElabTelemetryPayload {
  variables: Record<string, string | number>;
  measurement: Record<string, string | number>;
  point: { x: number; y: number };
  xLabel: string;
  yLabel: string;
}

interface AnalysisStudioAppProps {
  initialParams?: AnalysisLabParams;
  resetSignal?: number;
  onTelemetry?: (payload: ElabTelemetryPayload) => void;
}

export const AnalysisStudioApp: React.FC<AnalysisStudioAppProps> = ({
  initialParams,
  resetSignal = 0,
  onTelemetry,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const initFromParams = useAnalysisStore((s) => s.initFromParams);
  const boardMode = useAnalysisStore((s) => s.boardMode);
  const setBoardMode = useAnalysisStore((s) => s.setBoardMode);

  const currentWorkshop = useAnalysisStore((s) => s.currentWorkshop);
  const selectedPreset = useAnalysisStore((s) => s.selectedPreset);
  const customExpression = useAnalysisStore((s) => s.customExpression);
  const paramK = useAnalysisStore((s) => s.paramK);
  const boundA = useAnalysisStore((s) => s.boundA);
  const boundB = useAnalysisStore((s) => s.boundB);
  const x0 = useAnalysisStore((s) => s.x0);
  const duelX = useAnalysisStore((s) => s.duelX);
  const duelN = useAnalysisStore((s) => s.duelN);
  const duelBaseA = useAnalysisStore((s) => s.duelBaseA);
  const riemannN = useAnalysisStore((s) => s.riemannN);
  const revolutionAngle = useAnalysisStore((s) => s.revolutionAngle);

  useEffect(() => {
    initFromParams(initialParams);
    return () => {
      analysisSound.stopContinuous();
    };
  }, [initialParams, resetSignal, initFromParams]);

  const handleToggleBoardMode = useCallback(() => {
    if (!boardMode) {
      setBoardMode(true);
      setIsFullscreen(true);
    } else {
      setBoardMode(false);
      setIsFullscreen(false);
    }
  }, [boardMode, setBoardMode]);

  const handleToggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      if (prev && boardMode) setBoardMode(false);
      return !prev;
    });
  }, [boardMode, setBoardMode]);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
        setBoardMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, setBoardMode]);

  // Stream structured telemetry back to ElabBenchPage for student lab reports
  useEffect(() => {
    if (!onTelemetry) return;

    const evalOpts = { k: paramK, customExpr: customExpression };
    if (currentWorkshop === 1) {
      const cont = evaluatePiecewiseContinuity(paramK);
      const tvi = evaluateTVI(selectedPreset, boundA, boundB, evalOpts);
      onTelemetry({
        variables: {
          "Paramètre k": formatFrNumber(paramK, 2),
          "Continuité": cont.isContinuous ? "Continue" : "Rompue",
          "TVI": tvi.applies ? `α ≈ ${formatFrNumber(tvi.rootAlpha ?? 0, 2)}` : "Non applicable",
        },
        measurement: {
          Atelier: "A1 Continuité & TVI",
          k: formatFrNumber(paramK, 2),
          "f(a)×f(b)": tvi.productFaFb !== null ? formatFrNumber(tvi.productFaFb, 2) : "—",
          "Racine α": tvi.rootAlpha !== null ? formatFrNumber(tvi.rootAlpha, 2) : "—",
        },
        point: { x: roundTo(paramK, 2), y: roundTo(Math.abs(cont.gap), 2) },
        xLabel: "Paramètre k",
        yLabel: "Écart de continuité",
      });
    } else if (currentWorkshop === 2) {
      const d = analyzeAtPoint(selectedPreset, x0, evalOpts);
      onTelemetry({
        variables: {
          "x0": formatFrNumber(x0, 2),
          "f(x0)": d.value !== null ? formatFrNumber(d.value, 2) : "—",
          "f'(x0)": d.derivative !== null ? formatFrNumber(d.derivative, 2) : "—",
          "Concavité": d.concavity === "convex" ? "Convexe" : d.concavity === "concave" ? "Concave" : "Inflexion",
        },
        measurement: {
          Atelier: "A2 Dérivation",
          x0: formatFrNumber(x0, 2),
          "f(x0)": d.value !== null ? formatFrNumber(d.value, 2) : "—",
          "f'(x0)": d.derivative !== null ? formatFrNumber(d.derivative, 2) : "—",
        },
        point: { x: roundTo(x0, 2), y: roundTo(d.derivative ?? 0, 2) },
        xLabel: "Abscisse x0",
        yLabel: "Nombre dérivé f'(x0)",
      });
    } else if (currentWorkshop === 3) {
      const g = evaluateGrowthDuel(duelX, duelN, duelBaseA);
      onTelemetry({
        variables: {
          x: formatFrNumber(duelX, 2),
          "ln(x)": formatFrNumber(g.lnVal, 2),
          "x^n": formatFrNumber(g.powVal, 1),
          "ln(x)/x^n": formatFrNumber(g.ratioLnOverPow, 4),
        },
        measurement: {
          Atelier: "A3 Duel ln/exp",
          x: formatFrNumber(duelX, 2),
          n: duelN,
          "ln(x)/x^n": formatFrNumber(g.ratioLnOverPow, 4),
        },
        point: { x: roundTo(duelX, 2), y: roundTo(g.ratioLnOverPow, 4) },
        xLabel: "x",
        yLabel: "ln(x) / x^n",
      });
    } else if (currentWorkshop === 4) {
      const r = computeIntegralsAndVolume(selectedPreset, boundA, boundB, riemannN, evalOpts);
      onTelemetry({
        variables: {
          N: riemannN,
          "Intégrale": formatFrNumber(r.algebraicIntegral, 2),
          "Aire (u.a.)": formatFrNumber(r.geometricArea, 2),
        },
        measurement: {
          Atelier: "A4 Intégrale & Aires",
          N: riemannN,
          "Intégrale": formatFrNumber(r.algebraicIntegral, 2),
          "Aire (u.a.)": formatFrNumber(r.geometricArea, 2),
        },
        point: { x: riemannN, y: roundTo(r.riemannArea, 3) },
        xLabel: "Subdivisions N",
        yLabel: "Aire Riemann (u.a.)",
      });
    } else {
      const r = computeIntegralsAndVolume(selectedPreset, boundA, boundB, riemannN, evalOpts);
      onTelemetry({
        variables: {
          "Angle θ": `${revolutionAngle}°`,
          "Volume (u.v.)": formatFrNumber(r.volumeOfRevolution, 2),
        },
        measurement: {
          Atelier: "A5 Volume 3D",
          "Angle (°)": revolutionAngle,
          "Volume (u.v.)": formatFrNumber(r.volumeOfRevolution, 2),
        },
        point: { x: revolutionAngle, y: roundTo(r.volumeOfRevolution, 2) },
        xLabel: "Angle θ (°)",
        yLabel: "Volume (u.v.)",
      });
    }
  }, [
    onTelemetry,
    currentWorkshop,
    selectedPreset,
    customExpression,
    paramK,
    boundA,
    boundB,
    x0,
    duelX,
    duelN,
    duelBaseA,
    riemannN,
    revolutionAngle,
  ]);

  return (
    <ElabErrorBoundary title="Le Studio des Courbes · Analyse 2BAC">
      <div
        className={
          isFullscreen
            ? "fixed inset-0 z-50 bg-[#050a14] select-none"
            : "relative h-[72vh] min-h-[470px] max-h-[760px] sm:h-[640px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#050a14] shadow-inner select-none"
        }
      >
        <StudioScene />
        <StudioHUD
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleBoardMode={handleToggleBoardMode}
        />
      </div>
    </ElabErrorBoundary>
  );
};

export default AnalysisStudioApp;
