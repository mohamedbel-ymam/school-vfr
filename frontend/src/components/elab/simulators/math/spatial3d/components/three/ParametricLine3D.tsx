import React, { useMemo } from "react";
import { Html, Line } from "@react-three/drei";
import {
  formatLatexNumber,
  formatVec3Latex,
  linePointAt,
  mathToThree,
  norm,
  normalize,
  vecAdd,
  vecScale,
} from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import type { Vec3 } from "../../types/lab";
import { MathFormula } from "../common/MathFormula";
import { Vector3D } from "./Vector3D";

interface ParametricLine3DProps {
  originA: Vec3;
  dirU: Vec3;
  t: number;
  impactPoint?: Vec3 | null;
  color?: string;
  showMobilePoint?: boolean;
  showDirectionVector?: boolean;
}

export const ParametricLine3D: React.FC<ParametricLine3DProps> = ({
  originA,
  dirU,
  t,
  impactPoint = null,
  color = "#a855f7",
  showMobilePoint = true,
  showDirectionVector = true,
}) => {
  const boardMode = useLabStore((s) => s.boardMode);
  const valid = norm(dirU) > 1e-5;

  const geometry = useMemo(() => {
    if (!valid) return null;

    const unit = normalize(dirU);
    const pStart = mathToThree(vecAdd(originA, vecScale(unit, -10)));
    const pEnd = mathToThree(vecAdd(originA, vecScale(unit, 10)));

    const mMath = linePointAt(originA, dirU, t);
    const mThree = mathToThree(mMath);

    // Luminous trail between A and M(t)
    const trailStart = mathToThree(originA);

    return {
      pStart,
      pEnd,
      mMath,
      mThree,
      trailStart,
    };
  }, [originA, dirU, t, valid]);

  if (!geometry) return null;

  return (
    <group>
      {/* Main parametric line (D) */}
      <Line
        points={[geometry.pStart, geometry.pEnd]}
        color={color}
        lineWidth={2.2}
        transparent
        opacity={0.78}
      />

      {/* Direction vector u anchored at A */}
      {showDirectionVector && (
        <Vector3D
          origin={originA}
          vector={dirU}
          color="#c084fc"
          labelTex="\vec{u}"
          radius={0.048}
          emissiveIntensity={0.45}
        />
      )}

      {/* Luminous trail from A to M(t) */}
      {showMobilePoint && Math.abs(t) > 0.02 && (
        <Line
          points={[geometry.trailStart, geometry.mThree]}
          color="#22d3ee"
          lineWidth={4}
          transparent
          opacity={0.85}
        />
      )}

      {/* Mobile point M(t) */}
      {showMobilePoint && (
        <group position={geometry.mThree}>
          <mesh>
            <sphereGeometry args={[0.16, 20, 20]} />
            <meshStandardMaterial
              color="#22d3ee"
              emissive="#22d3ee"
              emissiveIntensity={1.1}
              roughness={0.15}
            />
          </mesh>
          <mesh>
            <sphereGeometry args={[0.26, 16, 16]} />
            <meshBasicMaterial color="#22d3ee" transparent opacity={0.22} />
          </mesh>
          <Html position={[0, 0.38, 0]} center style={{ pointerEvents: "none" }}>
            <div
              className={`select-none whitespace-nowrap rounded-md bg-slate-950/92 font-bold text-cyan-300 border border-cyan-400/50 ${
                boardMode ? "px-2 py-1 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]"
              }`}
            >
              <MathFormula
                tex={`M(${formatLatexNumber(t, 1)})\\,${formatVec3Latex(geometry.mMath, 1)}`}
              />
            </div>
          </Html>
        </group>
      )}

      {/* Exact impact point I = (D) ∩ (P) */}
      {impactPoint && (
        <group position={mathToThree(impactPoint)}>
          <mesh>
            <octahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial
              color="#f43f5e"
              emissive="#f43f5e"
              emissiveIntensity={1.2}
            />
          </mesh>
          <Html position={[0, -0.4, 0]} center style={{ pointerEvents: "none" }}>
            <div
              className={`select-none whitespace-nowrap rounded-md bg-rose-950/92 font-bold text-rose-200 border border-rose-400/55 ${
                boardMode ? "px-2 py-1 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]"
              }`}
            >
              <MathFormula tex={`I = (D)\\cap(P)\\,${formatVec3Latex(impactPoint, 1)}`} />
            </div>
          </Html>
        </group>
      )}
    </group>
  );
};
