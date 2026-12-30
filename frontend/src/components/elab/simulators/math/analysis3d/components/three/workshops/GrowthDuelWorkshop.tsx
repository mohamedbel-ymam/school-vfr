import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import {
  evaluateGrowthDuel,
  formatLatexNumber,
} from "../../../engine/analysisSolver";
import { useAnalysisStore } from "../../../store/useAnalysisStore";
import { MathFormula } from "../../../../spatial3d/components/common/MathFormula";

const PLASMA_COUNT = 28;

export const GrowthDuelWorkshop: React.FC = () => {
  const duelX = useAnalysisStore((s) => s.duelX);
  const duelN = useAnalysisStore((s) => s.duelN);
  const duelBaseA = useAnalysisStore((s) => s.duelBaseA);
  const duelSymmetry = useAnalysisStore((s) => s.duelSymmetry);
  const boardMode = useAnalysisStore((s) => s.boardMode);

  const plasmaRef = useRef<THREE.Points>(null);

  const metrics = useMemo(
    () => evaluateGrowthDuel(duelX, duelN, duelBaseA),
    [duelX, duelN, duelBaseA]
  );

  // Build curve points clipped smoothly to visual height so e^x visibly rockets upward
  const curves = useMemo(() => {
    const lnPts: Array<[number, number, number]> = [];
    const powPts: Array<[number, number, number]> = [];
    const expPts: Array<[number, number, number]> = [];
    const logBasePts: Array<[number, number, number]> = [];
    const expBasePts: Array<[number, number, number]> = [];

    const yMax = 12;
    const safeBase = Math.abs(duelBaseA - 1) < 0.08 ? 1.15 : duelBaseA;

    for (let i = 1; i <= 140; i++) {
      const x = (i / 140) * 10;
      const yLn = Math.log(x);
      if (yLn >= -5 && yLn <= yMax) lnPts.push([x, yLn, 0.02]);

      const yPow = Math.pow(x, duelN);
      if (yPow <= yMax) powPts.push([x, yPow, 0.02]);

      const yExp = Math.exp(x);
      if (yExp <= yMax) expPts.push([x, yExp, 0.02]);

      const yLogA = yLn / Math.log(safeBase);
      if (yLogA >= -5 && yLogA <= yMax) logBasePts.push([x, yLogA, -0.02]);

      const yExpA = Math.pow(safeBase, x);
      if (yExpA <= yMax) expBasePts.push([x, yExpA, -0.02]);
    }

    // Also include negative x part of e^x when symmetry is enabled
    if (duelSymmetry) {
      const negExp: Array<[number, number, number]> = [];
      for (let i = -30; i <= 0; i++) {
        const x = (i / 30) * 4;
        negExp.push([x, Math.exp(x), 0.02]);
      }
      expPts.unshift(...negExp);
    }

    return { lnPts, powPts, expPts, logBasePts, expBasePts };
  }, [duelN, duelBaseA, duelSymmetry]);

  const plasmaPositions = useMemo(() => new Float32Array(PLASMA_COUNT * 3), []);

  // Animate rising plasma exhaust behind e^x drone in useFrame (0 React re-renders)
  useFrame((state) => {
    if (!plasmaRef.current) return;
    const t = state.clock.getElapsedTime();
    const s = useAnalysisStore.getState();
    const xVis = Math.min(s.duelX, 2.5);
    const yVis = Math.min(Math.exp(s.duelX), 11.5);

    const posAttr = plasmaRef.current.geometry.getAttribute(
      "position"
    ) as THREE.BufferAttribute;

    for (let i = 0; i < PLASMA_COUNT; i++) {
      const life = (t * 2.4 + i / PLASMA_COUNT) % 1;
      const jitterX = Math.sin(i * 19.3 + t * 8) * 0.16 * life;
      const jitterZ = Math.cos(i * 13.7 + t * 6) * 0.16 * life;
      posAttr.setXYZ(
        i,
        xVis - life * 0.45 + jitterX,
        yVis - life * 1.45,
        0.1 + jitterZ
      );
    }
    posAttr.needsUpdate = true;
  });

  const xPlot = Math.min(duelX, 9.8);
  const yLnPlot = Math.max(-4.8, Math.min(11.5, metrics.lnVal));
  const yPowPlot = Math.min(11.5, metrics.powVal);
  const xExpPlot = Math.min(duelX, 2.5);
  const yExpPlot = Math.min(11.5, metrics.expVal);

  const badgeCls = boardMode ? "px-2 py-0.5 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]";

  return (
    <group name="growth-duel-workshop">
      {/* Luminous domain barrier wall at x = 0 for ln(x) */}
      <mesh position={[0, 2.5, 0]}>
        <planeGeometry args={[0.14, 15]} />
        <meshBasicMaterial color="#f43f5e" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>
      <Line points={[[0, -5, 0.05], [0, 10, 0.05]]} color="#fb7185" lineWidth={2.4} />
      <Html position={[-1.3, 4.4, 0]} center style={{ pointerEvents: "none" }}>
        <span className={`select-none whitespace-nowrap rounded bg-rose-950/92 font-bold text-rose-200 border border-rose-400/55 ${badgeCls}`}>
          <MathFormula tex="x = 0\;(D_{\ln} = ]0\,;\,+\infty[)" />
        </span>
      </Html>

      {/* Symmetry bisector y = x */}
      {duelSymmetry && (
        <>
          <Line
            points={[[-4, -4, 0], [9.5, 9.5, 0]]}
            color="#e2e8f0"
            lineWidth={1.8}
            dashed
            dashSize={0.28}
            gapSize={0.15}
          />
          <Html position={[6.5, 7.1, 0]} center style={{ pointerEvents: "none" }}>
            <span className={`select-none rounded bg-slate-950/90 font-bold text-slate-200 border border-slate-400/50 ${badgeCls}`}>
              <MathFormula tex="y = x" />
            </span>
          </Html>
        </>
      )}

      {/* Main Curves: ln(x), x^n, e^x */}
      {curves.lnPts.length >= 2 && <Line points={curves.lnPts} color="#22d3ee" lineWidth={3} />}
      {curves.powPts.length >= 2 && <Line points={curves.powPts} color="#f59e0b" lineWidth={2.8} />}
      {curves.expPts.length >= 2 && <Line points={curves.expPts} color="#f43f5e" lineWidth={3.2} />}

      {/* Secondary Base-a Curves: log_a(x) & a^x */}
      {curves.logBasePts.length >= 2 && (
        <Line points={curves.logBasePts} color="#38bdf8" lineWidth={1.5} dashed dashSize={0.2} gapSize={0.14} transparent opacity={0.55} />
      )}
      {curves.expBasePts.length >= 2 && (
        <Line points={curves.expBasePts} color="#fb7185" lineWidth={1.5} dashed dashSize={0.2} gapSize={0.14} transparent opacity={0.55} />
      )}

      {/* Drone 1: ln(x) — calm cyan glow */}
      <group position={[xPlot, yLnPlot, 0.1]}>
        <mesh>
          <sphereGeometry args={[0.17, 20, 20]} />
          <meshStandardMaterial color="#22d3ee" emissive="#06b6d4" emissiveIntensity={1.1} />
        </mesh>
        <Html position={[0, -0.42, 0]} center style={{ pointerEvents: "none" }}>
          <span className={`select-none whitespace-nowrap rounded bg-cyan-950/92 font-bold text-cyan-200 border border-cyan-400/55 ${badgeCls}`}>
            <MathFormula tex={`\\ln(x) = ${formatLatexNumber(metrics.lnVal, 2)}`} />
          </span>
        </Html>
      </group>

      {/* Drone 2: x^n — amber */}
      <group position={[Math.min(xPlot, Math.pow(11.5, 1 / duelN)), yPowPlot, 0.1]}>
        <mesh>
          <octahedronGeometry args={[0.2, 0]} />
          <meshStandardMaterial color="#f59e0b" emissive="#d97706" emissiveIntensity={1.2} />
        </mesh>
        <Html position={[0.9, 0.25, 0]} center style={{ pointerEvents: "none" }}>
          <span className={`select-none whitespace-nowrap rounded bg-amber-950/92 font-bold text-amber-200 border border-amber-400/55 ${badgeCls}`}>
            <MathFormula tex={`x^{${duelN}} = ${formatLatexNumber(metrics.powVal, 1)}`} />
          </span>
        </Html>
      </group>

      {/* Drone 3: e^x — intense plasma rocket */}
      <group position={[xExpPlot, yExpPlot, 0.12]}>
        <mesh>
          <coneGeometry args={[0.18, 0.44, 16]} />
          <meshStandardMaterial color="#f43f5e" emissive="#ff1e56" emissiveIntensity={1.7} />
        </mesh>
        <Html position={[0.95, 0.2, 0]} center style={{ pointerEvents: "none" }}>
          <span className={`select-none whitespace-nowrap rounded bg-rose-950/92 font-bold text-rose-200 border border-rose-400/60 ${badgeCls}`}>
            <MathFormula
              tex={
                metrics.expVal > 999
                  ? "e^x \\to +\\infty"
                  : `e^x = ${formatLatexNumber(metrics.expVal, 1)}`
              }
            />
          </span>
        </Html>
      </group>

      {/* Plasma particle trail behind e^x drone */}
      <points ref={plasmaRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[plasmaPositions, 3]} />
        </bufferGeometry>
        <pointsMaterial
          color="#fb7185"
          size={0.16}
          sizeAttenuation
          transparent
          opacity={0.9}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
