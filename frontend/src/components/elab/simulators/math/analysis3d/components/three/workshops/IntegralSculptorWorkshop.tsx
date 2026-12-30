import React, { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Html, Line } from "@react-three/drei";
import {
  evaluateFunction,
  evaluatePrimitiveCurve,
  formatLatexNumber,
} from "../../../engine/analysisSolver";
import { useAnalysisStore } from "../../../store/useAnalysisStore";
import { MathFormula } from "../../../../spatial3d/components/common/MathFormula";

const MAX_SLICES = 200;

export const IntegralSculptorWorkshop: React.FC = () => {
  const selectedPreset = useAnalysisStore((s) => s.selectedPreset);
  const customExpression = useAnalysisStore((s) => s.customExpression);
  const paramK = useAnalysisStore((s) => s.paramK);
  const boundA = useAnalysisStore((s) => s.boundA);
  const boundB = useAnalysisStore((s) => s.boundB);
  const riemannN = useAnalysisStore((s) => s.riemannN);
  const primitiveC = useAnalysisStore((s) => s.primitiveC);
  const integralMode = useAnalysisStore((s) => s.integralMode);
  const boardMode = useAnalysisStore((s) => s.boardMode);

  const instRef = useRef<THREE.InstancedMesh>(null);

  const lo = Math.min(boundA, boundB);
  const hi = Math.max(boundA, boundB);

  const evalOpts = useMemo(
    () => ({ k: paramK, customExpr: customExpression }),
    [paramK, customExpression]
  );

  // Main curve (Cf) and superimposed antiderivative F(x) + C
  const { curvePts, primitivePts } = useMemo(() => {
    const xMin = selectedPreset === "bac_x_ln" ? 0.15 : Math.min(-4.2, lo - 1.5);
    const xMax = Math.max(4.5, hi + 1.5);
    const yClip = Math.max(12, Math.abs(hi - lo) * 2);
    const steps = 160;
    const pts: Array<[number, number, number]> = [];
    for (let i = 0; i <= steps; i++) {
      const x = xMin + ((xMax - xMin) * i) / steps;
      const y = evaluateFunction(selectedPreset, x, evalOpts);
      if (y !== null && Math.abs(y) < yClip) {
        pts.push([x, y, 0.28]);
      }
    }

    const primRaw = evaluatePrimitiveCurve(
      selectedPreset,
      xMin,
      xMax,
      lo,
      primitiveC,
      110,
      evalOpts
    );
    const primPts: Array<[number, number, number]> = primRaw
      .filter(([, y]) => Math.abs(y) < yClip)
      .map(([x, y]) => [x, y, -0.22]);

    return { curvePts: pts, primitivePts: primPts };
  }, [selectedPreset, evalOpts, lo, hi, primitiveC]);

  // Update 3D extruded InstancedMesh Riemann slices (Blue = +, Red = -, Area flips negative upward!)
  useEffect(() => {
    const mesh = instRef.current;
    if (!mesh) return;

    const N = Math.max(4, Math.min(MAX_SLICES, Math.round(riemannN)));
    const span = hi - lo;
    const dx = span / N;

    const dummy = new THREE.Object3D();
    const bluePos = new THREE.Color("#38bdf8");
    const redNeg = new THREE.Color("#f43f5e");
    const areaFlipped = new THREE.Color("#10b981");

    for (let i = 0; i < MAX_SLICES; i++) {
      if (i >= N || span < 0.02) {
        dummy.position.set(0, 0, -999);
        dummy.scale.set(0.0001, 0.0001, 0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const xm = lo + (i + 0.5) * dx;
      const fx = evaluateFunction(selectedPreset, xm, evalOpts) ?? 0;
      const clampedY = Math.max(-20, Math.min(20, fx));
      const absH = Math.max(0.015, Math.abs(clampedY));

      const isNegative = clampedY < 0;
      const yCenter =
        integralMode === "area"
          ? absH * 0.5
          : clampedY >= 0
          ? absH * 0.5
          : -absH * 0.5;

      dummy.position.set(xm, yCenter, 0.02);
      dummy.scale.set(Math.max(0.01, dx * 0.92), absH, 0.44);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      if (!isNegative) {
        mesh.setColorAt(i, bluePos);
      } else if (integralMode === "area") {
        mesh.setColorAt(i, areaFlipped);
      } else {
        mesh.setColorAt(i, redNeg);
      }
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [selectedPreset, evalOpts, lo, hi, riemannN, integralMode]);

  const badgeCls = boardMode ? "px-2 py-0.5 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]";

  return (
    <group name="integral-sculptor-workshop">
      {/* Main function curve (Cf) */}
      {curvePts.length >= 2 && (
        <Line points={curvePts} color="#f8fafc" lineWidth={3} />
      )}

      {/* Superimposed primitive curve F(x) + C */}
      {primitivePts.length >= 2 && (
        <>
          <Line
            points={primitivePts}
            color="#facc15"
            lineWidth={2.4}
            dashed
            dashSize={0.22}
            gapSize={0.12}
          />
          <Html
            position={primitivePts[Math.floor(primitivePts.length * 0.78)]}
            center
            style={{ pointerEvents: "none" }}
          >
            <span className={`select-none whitespace-nowrap rounded bg-amber-950/92 font-bold text-amber-200 border border-amber-400/55 ${badgeCls}`}>
              <MathFormula
                tex={`F(x) ${primitiveC >= 0 ? "+" : "-"} ${formatLatexNumber(Math.abs(primitiveC), 1)}`}
              />
            </span>
          </Html>
        </>
      )}

      {/* 3D Extruded InstancedMesh Riemann slices */}
      <instancedMesh ref={instRef} args={[undefined, undefined, MAX_SLICES]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial
          transparent
          opacity={0.74}
          roughness={0.25}
          metalness={0.18}
        />
      </instancedMesh>

      {/* Bound markers a and b on Ox */}
      <Line points={[[lo, -0.4, 0.3], [lo, 0.4, 0.3]]} color="#f59e0b" lineWidth={3} />
      <Line points={[[hi, -0.4, 0.3], [hi, 0.4, 0.3]]} color="#22d3ee" lineWidth={3} />
      <Html position={[lo, -0.65, 0.3]} center style={{ pointerEvents: "none" }}>
        <span className={`select-none rounded bg-slate-950/90 font-bold text-amber-300 border border-amber-400/50 ${badgeCls}`}>
          <MathFormula tex={`a = ${formatLatexNumber(lo, 1)}`} />
        </span>
      </Html>
      <Html position={[hi, -0.65, 0.3]} center style={{ pointerEvents: "none" }}>
        <span className={`select-none rounded bg-slate-950/90 font-bold text-cyan-300 border border-cyan-400/50 ${badgeCls}`}>
          <MathFormula tex={`b = ${formatLatexNumber(hi, 1)}`} />
        </span>
      </Html>
    </group>
  );
};
