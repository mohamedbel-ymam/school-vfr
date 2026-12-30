import React, { useMemo } from "react";
import * as THREE from "three";
import { Html, Line } from "@react-three/drei";
import {
  mathToThree,
  norm,
  normalize,
  planeAnchorPoint,
  vecScale,
} from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import type { PlaneEquation, Vec3 } from "../../types/lab";
import { MathFormula } from "../common/MathFormula";
import { Vector3D } from "./Vector3D";

interface Plane3DProps {
  plane: PlaneEquation;
  size?: number;
  color?: string;
  showNormal?: boolean;
  label?: string;
}

export const Plane3D: React.FC<Plane3DProps> = ({
  plane,
  size = 7.5,
  color = "#38bdf8",
  showNormal = true,
  label = "(P)",
}) => {
  const boardMode = useLabStore((s) => s.boardMode);
  const normalVec: Vec3 = [plane.a, plane.b, plane.c];
  const nNorm = norm(normalVec);

  const layout = useMemo(() => {
    if (nNorm < 1e-5) return null;

    const anchorMath = planeAnchorPoint(plane);
    const anchorThree = new THREE.Vector3(...mathToThree(anchorMath));

    const unitNormalMath = normalize(normalVec);
    const unitNormalThree = new THREE.Vector3(
      ...mathToThree(unitNormalMath)
    ).normalize();

    // Three.js PlaneGeometry default normal is (0, 0, 1)
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      unitNormalThree
    );

    const half = size * 0.5;
    const borderLocal: Array<[number, number, number]> = [
      [-half, -half, 0],
      [half, -half, 0],
      [half, half, 0],
      [-half, half, 0],
      [-half, -half, 0],
    ];

    const gridLocal: Array<[[number, number, number], [number, number, number]]> = [];
    const steps = 6;
    for (let i = -steps / 2 + 1; i < steps / 2; i++) {
      const offset = (i / (steps / 2)) * half;
      gridLocal.push([
        [-half, offset, 0.002],
        [half, offset, 0.002],
      ]);
      gridLocal.push([
        [offset, -half, 0.002],
        [offset, half, 0.002],
      ]);
    }

    const displayNormal = vecScale(unitNormalMath, Math.min(2.4, Math.max(1.4, nNorm * 0.75)));

    return {
      anchorMath,
      anchorThree,
      quaternion,
      borderLocal,
      gridLocal,
      displayNormal,
      labelLocal: [half - 0.55, half - 0.45, 0.05] as [number, number, number],
    };
  }, [plane, normalVec, nNorm, size]);

  if (!layout) return null;

  return (
    <group>
      <group position={layout.anchorThree} quaternion={layout.quaternion}>
        {/* Translucent holographic plane sail */}
        <mesh>
          <planeGeometry args={[size, size]} />
          <meshPhysicalMaterial
            color={color}
            transparent
            opacity={0.22}
            roughness={0.2}
            metalness={0.1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Crisp glowing perimeter frame */}
        <Line
          points={layout.borderLocal}
          color={color}
          lineWidth={2}
          transparent
          opacity={0.8}
        />

        {/* Subtle internal holographic grid */}
        {layout.gridLocal.map((seg, idx) => (
          <Line
            key={idx}
            points={seg}
            color={color}
            lineWidth={0.75}
            transparent
            opacity={0.25}
          />
        ))}

        <Html position={layout.labelLocal} center style={{ pointerEvents: "none" }}>
          <span
            className={`select-none rounded bg-slate-950/90 font-bold text-sky-300 border border-sky-400/45 ${
              boardMode ? "px-2 py-1 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[11px]"
            }`}
          >
            <MathFormula tex={label} />
          </span>
        </Html>
      </group>

      {/* Normal vector n anchored directly on the plane */}
      {showNormal && (
        <Vector3D
          origin={layout.anchorMath}
          vector={layout.displayNormal}
          color="#f59e0b"
          labelTex="\vec{n}"
          radius={0.055}
          emissiveIntensity={0.5}
        />
      )}
    </group>
  );
};
