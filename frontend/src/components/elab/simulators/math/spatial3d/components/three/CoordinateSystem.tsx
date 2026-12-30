import React, { useMemo } from "react";
import { Html, Line } from "@react-three/drei";
import { mathToThree } from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import type { Vec3 } from "../../types/lab";
import { MathFormula } from "../common/MathFormula";

const AXIS_LIMIT = 5;

export const CoordinateSystem: React.FC = () => {
  const boardMode = useLabStore((s) => s.boardMode);
  const labelSize = boardMode ? "text-xs sm:text-sm px-2 py-1" : "text-[11px] px-1.5 py-0.5";
  const ticks = useMemo(() => [-4, -3, -2, -1, 1, 2, 3, 4], []);

  const gridLines = useMemo(() => {
    const lines: Array<{ start: Vec3; end: Vec3; major: boolean }> = [];
    for (let i = -AXIS_LIMIT; i <= AXIS_LIMIT; i++) {
      lines.push({
        start: mathToThree([i, -AXIS_LIMIT, 0]),
        end: mathToThree([i, AXIS_LIMIT, 0]),
        major: i === 0,
      });
      lines.push({
        start: mathToThree([-AXIS_LIMIT, i, 0]),
        end: mathToThree([AXIS_LIMIT, i, 0]),
        major: i === 0,
      });
    }
    return lines;
  }, []);

  return (
    <group name="coordinate-system">
      {/* Minimalist dark holographic lab plinth beneath z = 0 */}
      <mesh
        position={[0, -0.06, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
      >
        <circleGeometry args={[7.4, 64]} />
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
        <ringGeometry args={[7.25, 7.36, 72]} />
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
        points={[mathToThree([-AXIS_LIMIT, 0, 0]), mathToThree([AXIS_LIMIT + 0.4, 0, 0])]}
        color="#ef4444"
        lineWidth={2.2}
      />
      <mesh
        position={mathToThree([AXIS_LIMIT + 0.55, 0, 0])}
        rotation={[0, 0, -Math.PI / 2]}
      >
        <coneGeometry args={[0.11, 0.3, 16]} />
        <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.45} />
      </mesh>
      <Html
        position={mathToThree([AXIS_LIMIT + 0.9, 0, 0])}
        center
        style={{ pointerEvents: "none" }}
      >
        <span className={`select-none rounded bg-slate-950/90 font-bold text-red-400 border border-red-500/40 ${labelSize}`}>
          <MathFormula tex="x\;(\vec{i})" />
        </span>
      </Html>

      {/* Y Axis (Green) */}
      <Line
        points={[mathToThree([0, -AXIS_LIMIT, 0]), mathToThree([0, AXIS_LIMIT + 0.4, 0])]}
        color="#22c55e"
        lineWidth={2.2}
      />
      <mesh
        position={mathToThree([0, AXIS_LIMIT + 0.55, 0])}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <coneGeometry args={[0.11, 0.3, 16]} />
        <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={0.45} />
      </mesh>
      <Html
        position={mathToThree([0, AXIS_LIMIT + 0.9, 0])}
        center
        style={{ pointerEvents: "none" }}
      >
        <span className={`select-none rounded bg-slate-950/90 font-bold text-emerald-400 border border-emerald-500/40 ${labelSize}`}>
          <MathFormula tex="y\;(\vec{j})" />
        </span>
      </Html>

      {/* Z Axis (Blue - Vertical UP) */}
      <Line
        points={[mathToThree([0, 0, -AXIS_LIMIT]), mathToThree([0, 0, AXIS_LIMIT + 0.4])]}
        color="#3b82f6"
        lineWidth={2.2}
      />
      <mesh position={mathToThree([0, 0, AXIS_LIMIT + 0.55])}>
        <coneGeometry args={[0.11, 0.3, 16]} />
        <meshStandardMaterial color="#3b82f6" emissive="#3b82f6" emissiveIntensity={0.45} />
      </mesh>
      <Html
        position={mathToThree([0, 0, AXIS_LIMIT + 0.9])}
        center
        style={{ pointerEvents: "none" }}
      >
        <span className={`select-none rounded bg-slate-950/90 font-bold text-blue-400 border border-blue-500/40 ${labelSize}`}>
          <MathFormula tex="z\;(\vec{k})" />
        </span>
      </Html>

      {/* Origin sphere O */}
      <mesh position={[0, 0, 0]}>
        <sphereGeometry args={[0.09, 16, 16]} />
        <meshStandardMaterial color="#f8fafc" emissive="#94a3b8" emissiveIntensity={0.5} />
      </mesh>

      {/* Unit tick markers on X, Y, Z */}
      {ticks.map((t) => (
        <React.Fragment key={t}>
          <mesh position={mathToThree([t, 0, 0])}>
            <boxGeometry args={[0.03, 0.08, 0.08]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.65} />
          </mesh>
          <mesh position={mathToThree([0, t, 0])}>
            <boxGeometry args={[0.08, 0.08, 0.03]} />
            <meshBasicMaterial color="#22c55e" transparent opacity={0.65} />
          </mesh>
          <mesh position={mathToThree([0, 0, t])}>
            <boxGeometry args={[0.08, 0.03, 0.08]} />
            <meshBasicMaterial color="#3b82f6" transparent opacity={0.65} />
          </mesh>
        </React.Fragment>
      ))}
    </group>
  );
};
