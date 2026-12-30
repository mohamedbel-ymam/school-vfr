import React, { useMemo } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { mathToThree, norm, vecAdd, vecScale, vecSub } from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import type { Vec3 } from "../../types/lab";
import { MathFormula } from "../common/MathFormula";

interface Vector3DProps {
  origin?: Vec3;
  vector?: Vec3;
  to?: Vec3;
  color: string;
  labelTex?: string;
  radius?: number;
  emissiveIntensity?: number;
  opacity?: number;
  showLabel?: boolean;
}

export const Vector3D: React.FC<Vector3DProps> = ({
  origin = [0, 0, 0],
  vector,
  to,
  color,
  labelTex,
  radius = 0.05,
  emissiveIntensity = 0.35,
  opacity = 1,
  showLabel = true,
}) => {
  const boardMode = useLabStore((s) => s.boardMode);
  const mathDir = useMemo<Vec3>(() => {
    if (vector) return vector;
    if (to) return vecSub(to, origin);
    return [0, 0, 0];
  }, [vector, to, origin]);

  const length = useMemo(() => norm(mathDir), [mathDir]);

  const transform = useMemo(() => {
    if (length < 0.03) return null;

    const startThree = new THREE.Vector3(...mathToThree(origin));
    const endMath = vecAdd(origin, mathDir);
    const endThree = new THREE.Vector3(...mathToThree(endMath));
    const dirThree = new THREE.Vector3().subVectors(endThree, startThree);
    const unitDir = dirThree.clone().normalize();

    const headLength = Math.min(0.32, length * 0.32);
    const shaftLength = Math.max(0.01, length - headLength);

    const shaftMid = startThree.clone().addScaledVector(unitDir, shaftLength * 0.5);
    const headPos = startThree.clone().addScaledVector(unitDir, shaftLength + headLength * 0.5);

    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      unitDir
    );

    const labelMath = vecAdd(origin, vecScale(mathDir, 0.58));
    const labelThree = mathToThree([
      labelMath[0],
      labelMath[1],
      labelMath[2] + 0.25,
    ]);

    return {
      shaftMid,
      headPos,
      shaftLength,
      headLength,
      quaternion,
      labelThree,
    };
  }, [origin, mathDir, length]);

  if (!transform) return null;

  return (
    <group>
      <mesh
        position={transform.shaftMid}
        quaternion={transform.quaternion}
        castShadow
      >
        <cylinderGeometry args={[radius, radius, transform.shaftLength, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity}
          roughness={0.28}
          metalness={0.3}
          transparent={opacity < 1}
          opacity={opacity}
        />
      </mesh>

      <mesh
        position={transform.headPos}
        quaternion={transform.quaternion}
        castShadow
      >
        <coneGeometry args={[radius * 2.4, transform.headLength, 20]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={emissiveIntensity + 0.15}
          roughness={0.22}
          metalness={0.35}
          transparent={opacity < 1}
          opacity={opacity}
        />
      </mesh>

      {showLabel && labelTex && (
        <Html
          position={transform.labelThree}
          center
          style={{ pointerEvents: "none" }}
        >
          <span
            className={`select-none whitespace-nowrap rounded-md bg-slate-950/90 font-bold shadow-sm border ${
              boardMode ? "px-2 py-1 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[11px]"
            }`}
            style={{ color, borderColor: `${color}66` }}
          >
            <MathFormula tex={labelTex} />
          </span>
        </Html>
      )}
    </group>
  );
};
