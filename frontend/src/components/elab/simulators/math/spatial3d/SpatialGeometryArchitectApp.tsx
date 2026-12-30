import React, { useEffect, useState } from "react";
import { LabHUD } from "./components/hud/LabHUD";
import { LabScene } from "./components/three/LabScene";
import {
  computeCrossProduct,
  computeDotProduct,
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

  // Escape key exits fullscreen cleanly
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  // Stream live structured telemetry back to ElabBenchPage for recording & grading
  useEffect(() => {
    if (!onTelemetry) return;

    const plane = planeFromNormalAndD(n, planeD);

    if (currentMission === 1) {
      const d = computeDotProduct(u, v);
      onTelemetry({
        variables: {
          "u·v": roundTo(d.dot, 2),
          "θ (°)": roundTo(d.angleDeg, 1),
          "‖v‖": roundTo(d.normV, 2),
          Statut: d.isOrthogonal ? "Orthogonal" : d.dot > 0 ? "Aigu" : "Obtus",
        },
        measurement: {
          Mission: "M1 Scalaire",
          "v⃗": formatVec3(v, 1),
          "u⃗·v⃗": roundTo(d.dot, 2),
          "θ (°)": roundTo(d.angleDeg, 1),
        },
        point: { x: roundTo(d.angleDeg, 1), y: roundTo(d.dot, 2) },
        xLabel: "Angle θ (°)",
        yLabel: "u⃗·v⃗",
      });
    } else if (currentMission === 2) {
      const proj = pointToPlaneProjection(pointA, plane);
      onTelemetry({
        variables: {
          "d(A,(P))": roundTo(proj.distance, 2),
          "d (plan)": roundTo(planeD, 2),
          H: formatVec3(proj.footH, 1),
        },
        measurement: {
          Mission: "M2 Plan",
          A: formatVec3(pointA, 1),
          d_plan: roundTo(planeD, 2),
          "d(A,(P))": roundTo(proj.distance, 2),
        },
        point: { x: roundTo(planeD, 2), y: roundTo(proj.distance, 2) },
        xLabel: "Paramètre d",
        yLabel: "d(A, (P))",
      });
    } else if (currentMission === 3) {
      const lp = intersectLinePlane(pointA, lineDir, plane);
      onTelemetry({
        variables: {
          "u·n": roundTo(lp.dotUN, 2),
          t: roundTo(lineT, 2),
          Position: lp.isParallel
            ? "(D) ∥ (P)"
            : lp.isPerpendicular
            ? "(D) ⊥ (P)"
            : "Sécante",
        },
        measurement: {
          Mission: "M3 Droite",
          "u⃗": formatVec3(lineDir, 1),
          "u⃗·n⃗": roundTo(lp.dotUN, 2),
          t_impact: lp.t !== null ? roundTo(lp.t, 2) : "∅",
        },
        point: { x: roundTo(lineT, 2), y: roundTo(lp.dotUN, 2) },
        xLabel: "t",
        yLabel: "u⃗·n⃗",
      });
    } else if (currentMission === 4) {
      const c = computeCrossProduct(pointA, pointB, pointC);
      onTelemetry({
        variables: {
          "‖AB∧AC‖": roundTo(c.norm, 2),
          "Aire(ABC)": roundTo(c.triangleArea, 2),
          Alignés: c.isCollinear ? "Oui (0)" : "Non",
        },
        measurement: {
          Mission: "M4 Vectoriel",
          B: formatVec3(pointB, 1),
          C: formatVec3(pointC, 1),
          "Aire(ABC)": roundTo(c.triangleArea, 2),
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
          "d(Ω,(P))": roundTo(sp.distance, 2),
          R: roundTo(sphereR, 2),
          r: sp.relation === "secant" ? roundTo(sp.circleRadius, 2) : 0,
          "Δ": roundTo(ls.discriminant, 2),
        },
        measurement: {
          Mission: "M5 Sphère",
          "d(Ω,(P))": roundTo(sp.distance, 2),
          R: roundTo(sphereR, 2),
          r: sp.relation === "secant" ? roundTo(sp.circleRadius, 2) : 0,
          "Δ": roundTo(ls.discriminant, 2),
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
    <div
      className={
        isFullscreen
          ? "fixed inset-0 z-50 bg-[#050a14]"
          : "relative h-[640px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#050a14] shadow-inner"
      }
    >
      <LabScene />
      <LabHUD
        isFullscreen={isFullscreen}
        onToggleFullscreen={() => setIsFullscreen((f) => !f)}
      />
    </div>
  );
};

export default SpatialGeometryArchitectApp;
