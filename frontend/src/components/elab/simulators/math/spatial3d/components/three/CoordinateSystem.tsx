import React, { useMemo } from "react";
import { Html, Line } from "@react-three/drei";
import { mathToThree, norm } from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import type { Vec3 } from "../../types/lab";
import { MathFormula } from "../common/MathFormula";

export const CoordinateSystem: React.FC = () => {
  const boardMode = useLabStore((s) => s.boardMode);
  const u = useLabStore((s) => s.u);
  const v = useLabStore((s) => s.v);
  const pointA = useLabStore((s) => s.pointA);
  const pointB = useLabStore((s) => s.pointB);
  const pointC = useLabStore((s) => s.pointC);
  const omega = useLabStore((s) => s.omega);
  const sphereR = useLabStore((s) => s.sphereR);

  // Dynamically expand grid & axes when teacher/student enters large coordinates (e.g., 12, 20, 50)
  const { axisLimit, gridStep } = useMemo(() => {
    const maxCoord = Math.max(
      5,
      norm(u),
      norm(v),
      norm(pointA),
      norm(pointB),
      norm(pointC),
      norm(omega) + sphereR
    );
    const limit = Math.min(200, Math.max(5, Math.ceil(maxCoord * 1.15)));
    const step = limit <= 8 ? 1 : limit <= 20 ? 2 : limit <= 50 ? 5 : 10;
    return { axisLimit: Math.ceil(limit / step) * step, gridStep: step };
  }, [u, v, pointA, pointB, pointC, omega, sphereR]);

  const labelSize = boardMode ? "text-xs sm:text-sm px-2 py-1" : "text-[11px] px-1.5 py-0.5";

  const ticks = useMemo(() => {
    const arr: number[] = [];
    for (let t = -axisLimit + gridStep; t < axisLimit; t += gridStep) {
      if (t !== 0) arr.push(t);
    }
    return arr;
  }, [axisLimit, gridStep]);

  const gridLines = useMemo(() => {
    const lines: Array<{ start: Vec3; end: Vec3; major: boolean }> = [];
    for (let i = -axisLimit; i <= axisLimit; i += gridStep) {
      lines.push({
        start: mathToThree([i, -axisLimit, 0]),
        end: mathToThree([i, axisLimit, 0]),
        major: i === 0,
      });
      lines.push({
        start: mathToThree([-axisLimit, i, 0]),
        end: mathToThree([axisLimit, i, 0]),
        major: i === 0,
      });
    }
    return lines;
  }, [axisLimit, gridStep]);

  const plinthRadius = axisLimit * 1.48;
  const coneScale = Math.max(1, axisLimit / 5);

  return (
    <group name="coordinate-system">
      {/* Minimalist dark holographic lab plinth beneath z = 0 */}
      <mesh
        position={[0, -0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[plinthRadius, 64]} />
        <meshStandardMaterial
          color="#060b16"
          metalness={0.55}
          roughness={0.45}
          transparent
          opacity={0.86}
        />
      </mesh>

      {/* Subtle holographic outer ring on plinth */}
      <mesh position={[0, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[plinthRadius - 0.14, plinthRadius, 72]} />
        <meshBasicMaterial color="#38bdf8" transparent opacity={0.28} />
      </mesh>

      {/* Semi-transparent grid on z = 0 */}
      {gridLines.map((line, idx) => (
        <Line
          key={idx}
          points={[line.start, line.end]}
          color={line.major ? "#334155" : "#1e293b"}
          lineWidth={line.major ? 1.5 : 0.85}
          transparent
          opacity={line.major ? 0.65 : 0.45}
        />
      ))}

      {/* X Axis (Red) */}
      <Line
        points={[mathToThree([-axisLimit, 0, 0]), mathToThree([axisLimit + 0.4 * coneScale, 0, 0])]}
        color="#ef4444"
        lineWidth={2.2}
      />
      <mesh
        position={mathToThree([axisLimit + 0.55 * coneScale, 0, 0])}
        rotation={[0, 0, -Math.PI / 2]}
      >
        <coneGeometry args={[0.11 * coneScale, 0.3 * coneScale, 16]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.45} />
      </mesh>
      <Html
        position={mathToThree([axisLimit + 0.9 * coneScale, 0, 0])}
        center
        style={{ pointerEvents: "none" }}
      >
        <span className={`select-none rounded bg-slate-950/90 font-bold text-red-400 border border-red-500/40 ${labelSize}`}>
          <MathFormula tex="x\;(\vec{i})" />
        </span>
      </Html>

      {/* Y Axis (Green) */}
      <Line
        points={[mathToThree([0, -axisLimit, 0]), mathToThree([0, axisLimit + 0.4 * coneScale, 0])]}
        color="#22c55e"
        lineWidth={2.2}
      />
      <mesh
        position={mathToThree([0, axisLimit + 0.55 * coneScale, 0])}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <coneGeometry args={[0.11 * coneScale, 0.3 * coneScale, 16]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.45} />
      </mesh>
      <Html
        position={mathToThree([0, axisLimit + 0.9 * coneScale, 0])}
        center
        style={{ pointerEvents: "none" }}
      >
        <span className={`select-none rounded bg-slate-950/90 font-bold text-emerald-400 border border-emerald-500/40 ${labelSize}`}>
          <MathFormula tex="y\;(\vec{j})" />
        </span>
      </Html>

      {/* Z Axis (Blue - Vertical UP) */}
      <Line
        points={[mathToThree([0, 0, -axisLimit]), mathToThree([0, 0, axisLimit + 0.4 * coneScale])]}
        color="#3b82f6"
        lineWidth={2.2}
      />
      <mesh position={mathToThree([0, 0, axisLimit + 0.55 * coneScale])}>
        <coneGeometry args={[0.11 * coneScale, 0.3 * coneScale, 16]} />
        <meshStandardMaterial color="#3b82f6" emissive="#3b82f6" emissiveIntensity={0.45} />
      </mesh>
      <Html
        position={mathToThree([0, 0, axisLimit + 0.9 * coneScale])}
        center
        style={{ pointerEvents: "none" }}
      >
        <span className={`select-none rounded bg-slate-950/90 font-bold text-blue-400 border border-blue-500/40 ${labelSize}`}>
          <MathFormula tex="z\;(\vec{k})" />
        </span>
      </Html>

      {/* Origin sphere O */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.09 * Math.min(2.2, coneScale), 16, 16]} />
        <meshStandardMaterial color="#f8fafc" emissive="#94a3b8" emissiveIntensity={0.5} />
      </mesh>

      {/* Unit tick markers on X, Y, Z */}
      {ticks.map((t) => (
        <React.Fragment key={t}>
          <mesh position={mathToThree([t, 0, 0])}>
            <boxGeometry args={[0.03 * coneScale, 0.08 * coneScale, 0.08 * coneScale]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.65} />
          </mesh>
          <mesh position={mathToThree([0, t, 0])}>
            <boxGeometry args={[0.08 * coneScale, 0.08 * coneScale, 0.03 * coneScale]} />
            <meshBasicMaterial color="#22c55e" transparent opacity={0.65} />
          </mesh>
          <mesh position={mathToThree([0, 0, t])}>
            <boxGeometry args={[0.08 * coneScale, 0.03 * coneScale, 0.08 * coneScale]} />
            <meshBasicMaterial color="#3b82f6" transparent opacity={0.65} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
};
