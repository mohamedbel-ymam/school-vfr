import React, { useCallback, useEffect, useState } from "react";
import { ElabErrorBoundary } from "../../core/ElabErrorBoundary";
import { LabHUD } from "./components/hud/LabHUD";
import { LabScene } from "./components/three/LabScene";
import {
  computeCrossProduct,
  computeDotProduct,
  formatFrNumber,
  formatVec3,
  intersectLinePlane,
  intersectLineSphere,
  intersectSpherePlane,
  planeFromNormalAndD,
  pointToPlaneProjection,
  roundTo,
} from "./engine/geometrySolver";
import { useLabStore } from "./store/useLabStore";
import type { SpatialLabParams } from "./types/lab";

interface ElabTelemetryPayload {
  variables: Record<string, string | number>;
  measurement: Record<string, string | number>;
  point: { x: number; y: number };
  xLabel: string;
  yLabel: string;
}

interface SpatialGeometryArchitectAppProps {
  initialParams?: SpatialLabParams;
  resetSignal?: number;
  onTelemetry?: (payload: ElabTelemetryPayload) => void;
}

export const SpatialGeometryArchitectApp: React.FC<SpatialGeometryArchitectAppProps> = ({
  initialParams,
  resetSignal = 0,
  onTelemetry,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const initFromParams = useLabStore((s) => s.initFromParams);
  const boardMode = useLabStore((s) => s.boardMode);
  const setBoardMode = useLabStore((s) => s.setBoardMode);

  const currentMission = useLabStore((s) => s.currentMission);
  const u = useLabStore((s) => s.u);
  const v = useLabStore((s) => s.v);
  const n = useLabStore((s) => s.n);
  const planeD = useLabStore((s) => s.planeD);
  const pointA = useLabStore((s) => s.pointA);
  const pointB = useLabStore((s) => s.pointB);
  const pointC = useLabStore((s) => s.pointC);
  const lineDir = useLabStore((s) => s.lineDir);
  const lineT = useLabStore((s) => s.lineT);
  const omega = useLabStore((s) => s.omega);
  const sphereR = useLabStore((s) => s.sphereR);

  // Initialize from E-Lab experiment / teacher assignment parameters
  useEffect(() => {
    initFromParams(initialParams);
  }, [initialParams, resetSignal, initFromParams]);

  // Toggle interactive whiteboard (TBI) mode together with fullscreen for classroom projection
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
      if (prev && boardMode) {
        setBoardMode(false);
      }
      return !prev;
    });
  }, [boardMode, setBoardMode]);

  // Escape key exits fullscreen & TBI mode cleanly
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

  // Stream live structured telemetry back to ElabBenchPage (clean Moroccan notation)
  useEffect(() => {
    if (!onTelemetry) return;

    const plane = planeFromNormalAndD(n, planeD);

    if (currentMission === 1) {
      const d = computeDotProduct(u, v);
      onTelemetry({
        variables: {
          "Produit scalaire": formatFrNumber(d.dot, 2),
          "Angle (°)": formatFrNumber(d.angleDeg, 1),
          "Norme de v": formatFrNumber(d.normV, 2),
          Position: d.isOrthogonal ? "Orthogonaux" : d.dot > 0 ? "Angle aigu" : "Angle obtus",
        },
        measurement: {
          Mission: "M1 Produit scalaire",
          "Vecteur v": formatVec3(v, 1),
          "Produit scalaire": formatFrNumber(d.dot, 2),
          "Angle (°)": formatFrNumber(d.angleDeg, 1),
        },
        point: { x: roundTo(d.angleDeg, 1), y: roundTo(d.dot, 2) },
        xLabel: "Angle (°)",
        yLabel: "Produit scalaire",
      });
    } else if (currentMission === 2) {
      const proj = pointToPlaneProjection(pointA, plane);
      onTelemetry({
        variables: {
          "d(A, (P))": formatFrNumber(proj.distance, 2),
          "Paramètre d": formatFrNumber(planeD, 2),
          "Projeté H": formatVec3(proj.footH, 1),
        },
        measurement: {
          Mission: "M2 Plan et distance",
          "Point A": formatVec3(pointA, 1),
          "Paramètre d": formatFrNumber(planeD, 2),
          "d(A, (P))": formatFrNumber(proj.distance, 2),
        },
        point: { x: roundTo(planeD, 2), y: roundTo(proj.distance, 2) },
        xLabel: "Paramètre d",
        yLabel: "d(A, (P))",
      });
    } else if (currentMission === 3) {
      const lp = intersectLinePlane(pointA, lineDir, plane);
      onTelemetry({
        variables: {
          "u · n": formatFrNumber(lp.dotUN, 2),
          "Paramètre t": formatFrNumber(lineT, 2),
          Position: lp.isParallel
            ? "(D) parallèle à (P)"
            : lp.isPerpendicular
            ? "(D) perpendiculaire à (P)"
            : "(D) sécante à (P)",
        },
        measurement: {
          Mission: "M3 Droite et plan",
          "Vecteur directeur": formatVec3(lineDir, 1),
          "u · n": formatFrNumber(lp.dotUN, 2),
          "t d'intersection": lp.t !== null ? formatFrNumber(lp.t, 2) : "Aucun",
        },
        point: { x: roundTo(lineT, 2), y: roundTo(lp.dotUN, 2) },
        xLabel: "Paramètre t",
        yLabel: "Produit scalaire u·n",
      });
    } else if (currentMission === 4) {
      const c = computeCrossProduct(pointA, pointB, pointC);
      onTelemetry({
        variables: {
          "Aire parallélogramme": `${formatFrNumber(c.parallelogramArea, 2)} u²`,
          "Aire triangle ABC": `${formatFrNumber(c.triangleArea, 2)} u²`,
          "Points alignés": c.isCollinear ? "Oui (aire = 0)" : "Non",
        },
        measurement: {
          Mission: "M4 Produit vectoriel",
          "Point B": formatVec3(pointB, 1),
          "Point C": formatVec3(pointC, 1),
          "Aire(ABC)": formatFrNumber(c.triangleArea, 2),
        },
        point: { x: roundTo(c.parallelogramArea, 2), y: roundTo(c.triangleArea, 2) },
        xLabel: "Aire parallélogramme",
        yLabel: "Aire triangle ABC",
      });
    } else {
      const sp = intersectSpherePlane(omega, sphereR, plane);
      const ls = intersectLineSphere(pointA, lineDir, omega, sphereR);
      onTelemetry({
        variables: {
          "d(Ω, (P))": formatFrNumber(sp.distance, 2),
          "Rayon R": formatFrNumber(sphereR, 2),
          "Rayon r": sp.relation === "secant" ? formatFrNumber(sp.circleRadius, 2) : "0",
          "Discriminant Δ": formatFrNumber(ls.discriminant, 2),
        },
        measurement: {
          Mission: "M5 Sphère, plan et droite",
          "d(Ω, (P))": formatFrNumber(sp.distance, 2),
          "Rayon R": formatFrNumber(sphereR, 2),
          "Rayon r": sp.relation === "secant" ? formatFrNumber(sp.circleRadius, 2) : "0",
          "Discriminant Δ": formatFrNumber(ls.discriminant, 2),
        },
        point: {
          x: roundTo(sp.distance, 2),
          y: sp.relation === "secant" ? roundTo(sp.circleRadius, 2) : 0,
        },
        xLabel: "Distance d(Ω, (P))",
        yLabel: "Rayon r du cercle (C)",
      });
    }
  }, [
    onTelemetry,
    currentMission,
    u,
    v,
    n,
    planeD,
    pointA,
    pointB,
    pointC,
    lineDir,
    lineT,
    omega,
    sphereR,
  ]);

  return (
    <ElabErrorBoundary title="Laboratoire 3D · Géométrie dans l'espace">
      <div
        className={
          isFullscreen
            ? "fixed inset-0 z-50 bg-[#050a14] select-none"
            : "relative h-[72vh] min-h-[470px] max-h-[760px] sm:h-[640px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#050a14] shadow-inner select-none"
        }
      >
        <LabScene />
        <LabHUD
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onToggleBoardMode={handleToggleBoardMode}
        />
      </div>
    </ElabErrorBoundary>
  );
};

export default SpatialGeometryArchitectApp;
