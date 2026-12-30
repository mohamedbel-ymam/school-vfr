import React from "react";
import { Html } from "@react-three/drei";
import {
  formatLatexNumber,
  formatVec3Latex,
  mathToThree,
} from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import type { Vec3 } from "../../types/lab";
import { MathFormula } from "../common/MathFormula";

interface Sphere3DProps {
  omega: Vec3;
  radius: number;
}

export const Sphere3D: React.FC<Sphere3DProps> = ({ omega, radius }) => {
  const boardMode = useLabStore((s) => s.boardMode);
  const centerThree = mathToThree(omega);

  return (
    <group position={centerThree} name="sphere-S">
      {/* Dual-mesh 1: Lightweight PBR glossy shell (no heavy transmission FBO -> zero WebGL Context Lost) */}
      <mesh renderOrder={2}>
        <sphereGeometry args={[radius, 40, 28]} />
        <meshPhysicalMaterial
          color="#38bdf8"
          clearcoat={1}
          clearcoatRoughness={0.12}
          roughness={0.12}
          metalness={0.08}
          transparent
          opacity={0.26}
          depthWrite={false}
        />
      </mesh>

      {/* Dual-mesh 2: Subtle meridian/parallel wireframe to read 3D curvature & interior */}
      <mesh renderOrder={1}>
        <sphereGeometry args={[radius * 1.003, 24, 16]} />
        <meshBasicMaterial
          color="#7dd3fc"
          wireframe
          transparent
          opacity={0.16}
          depthWrite={false}
        />
      </mesh>

      {/* Center point Omega */}
      <mesh>
        <sphereGeometry args={[0.13, 20, 20]} />
        <meshStandardMaterial
          color="#facc15"
          emissive="#facc15"
          emissiveIntensity={0.85}
        />
      </mesh>
      <Html position={[0, 0.34, 0]} center style={{ pointerEvents: "none" }}>
        <div
          className={`select-none whitespace-nowrap rounded-md bg-slate-950/92 font-bold text-amber-300 border border-amber-400/50 ${
            boardMode ? "px-2 py-1 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]"
          }`}
        >
          <MathFormula
            tex={`\\Omega\\,${formatVec3Latex(omega, 1)}\\;\\cdot\\;R=${formatLatexNumber(radius, 1)}`}
          />
        </div>
      </Html>
    </group>
  );
};
