import React, { useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import { useAnalysisStore } from "../../store/useAnalysisStore";
import { MathFormula } from "../../../spatial3d/components/common/MathFormula";

function pickStep(distance: number): number {
  if (distance < 6) return 0.5;
  if (distance < 16) return 1;
  if (distance < 32) return 2;
  if (distance < 70) return 5;
  if (distance < 160) return 10;
  return 25;
}

export const AdaptiveCartesianGrid: React.FC = () => {
  const boardMode = useAnalysisStore((s) => s.boardMode);
  const { camera } = useThree();
  const [step, setStep] = useState<number>(1);
  const lastStepRef = useRef<number>(1);

  useFrame(() => {
    const dist = camera.position.length();
    const nextStep = pickStep(dist);
    if (nextStep !== lastStepRef.current) {
      lastStepRef.current = nextStep;
      setStep(nextStep);
    }
  });

  const extent = step * 12;

  const gridLines = useMemo(() => {
    const lines: Array<{ start: [number, number, number]; end: [number, number, number]; major: boolean }> = [];
    for (let i = -12; i <= 12; i++) {
      const pos = i * step;
      const major = i === 0 || i % 2 === 0;
      lines.push({
        start: [pos, -extent, -0.02],
        end: [pos, extent, -0.02],
        major,
      });
      lines.push({
        start: [-extent, pos, -0.02],
        end: [extent, pos, -0.02],
        major,
      });
    }
    return lines;
  }, [step, extent]);

  const tickValues = useMemo(() => {
    const vals: number[] = [];
    for (let i = -5; i <= 5; i++) {
      if (i !== 0) vals.push(i * step);
    }
    return vals;
  }, [step]);

  const labelCls = boardMode
    ? "px-2 py-0.5 text-xs sm:text-sm"
    : "px-1.5 py-0.5 text-[10px]";

  return (
    <group name="adaptive-cartesian-grid">
      {/* Subtle dark Cartesian studio backing plate */}
      <mesh position={[0, 0, -0.05]} receiveShadow>
        <planeGeometry args={[extent * 2.2, extent * 2.2]} />
        <meshStandardMaterial
          color="#060c18"
          roughness={0.65}
          metalness={0.25}
          transparent
          opacity={0.72}
        />
      </mesh>

      {/* Adaptive grid lines */}
      {gridLines.map((line, idx) => (
        <Line
          key={idx}
          points={[line.start, line.end]}
          color={line.major ? "#273549" : "#162033"}
          lineWidth={line.major ? 1.15 : 0.7}
          transparent
          opacity={line.major ? 0.65 : 0.42}
        />
      ))}

      {/* X axis (Ox) — Red */}
      <Line
        points={[[-extent, 0, 0], [extent + step * 0.4, 0, 0]]}
        color="#ef4444"
        lineWidth={2.2}
      />
      <mesh
        position={[extent + step * 0.55, 0, 0]}
        rotation={[0, 0, -Math.PI / 2]}
      >
        <coneGeometry args={[0.12 * Math.max(1, step * 0.55), 0.34 * Math.max(1, step * 0.55), 16]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.45} />
      </mesh>
      <Html
        position={[Math.min(extent, 6.2 * step), -0.45 * Math.max(1, step * 0.6), 0]}
        center
        style={{ pointerEvents: "none" }}
      >
        <span className={`select-none rounded bg-slate-950/90 font-bold text-red-400 border border-red-500/40 ${labelCls}`}>
          <MathFormula tex="x\;(\vec{i})" />
        </span>
      </Html>

      {/* Y axis (Oy) — Green */}
      <Line
        points={[[0, -extent, 0], [0, extent + step * 0.4, 0]]}
        color="#22c55e"
        lineWidth={2.2}
      />
      <mesh position={[0, extent + step * 0.55, 0]}>
        <coneGeometry args={[0.12 * Math.max(1, step * 0.55), 0.34 * Math.max(1, step * 0.55), 16]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.45} />
      </mesh>
      <Html
        position={[-0.55 * Math.max(1, step * 0.6), Math.min(extent, 4.6 * step), 0]}
        center
        style={{ pointerEvents: "none" }}
      >
        <span className={`select-none rounded bg-slate-950/90 font-bold text-emerald-400 border border-emerald-500/40 ${labelCls}`}>
          <MathFormula tex="y\;(\vec{j})" />
        </span>
      </Html>

      {/* Origin O */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.08 * Math.max(1, step * 0.45), 16, 16]} />
        <meshStandardMaterial color="#f8fafc" emissive="#94a3b8" emissiveIntensity={0.5} />
      </mesh>

      {/* Numeric tick badges along Ox & Oy */}
      {tickValues.map((v) => (
        <React.Fragment key={v}>
          <mesh position={[v, 0, 0]}>
            <boxGeometry args={[0.03 * Math.max(1, step * 0.4), 0.14 * Math.max(1, step * 0.4), 0.03]} />
            <meshBasicMaterial color="#f87171" />
          </mesh>
          <mesh position={[0, v, 0]}>
            <boxGeometry args={[0.14 * Math.max(1, step * 0.4), 0.03 * Math.max(1, step * 0.4), 0.03]} />
            <meshBasicMaterial color="#4ade80" />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
};
