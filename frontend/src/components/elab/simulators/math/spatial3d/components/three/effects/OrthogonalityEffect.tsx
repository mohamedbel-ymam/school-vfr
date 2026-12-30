import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import {
  computeDotProduct,
  mathToThree,
  normalize,
  vecAdd,
  vecScale,
} from "../../../engine/geometrySolver";
import { useLabStore } from "../../../store/useLabStore";
import type { Vec3 } from "../../../types/lab";
import { MathFormula } from "../../common/MathFormula";
import { Vector3D } from "../Vector3D";

interface OrthogonalityEffectProps {
  u: Vec3;
  v: Vec3;
}

export const OrthogonalityEffect: React.FC<OrthogonalityEffectProps> = ({ u, v }) => {
  const boardMode = useLabStore((s) => s.boardMode);
  const shockwaveRef = useRef<THREE.Mesh>(null);
  const shockwaveMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lastNonceRef = useRef<number>(0);
  const pulseProgressRef = useRef<number>(1);

  const dotRes = useMemo(() => computeDotProduct(u, v), [u, v]);

  const projColor =
    dotRes.sign === "zero"
      ? "#10b981"
      : dotRes.sign === "positive"
      ? "#22d3ee"
      : "#f97316";

  // Right-angle square & orthogonal ghost plane orientation
  const orthoGeometry = useMemo(() => {
    const unitU = normalize(u);
    const unitV = normalize(v);
    const s = 0.55;
    const p1 = vecScale(unitU, s);
    const p2 = vecAdd(vecScale(unitU, s), vecScale(unitV, s));
    const p3 = vecScale(unitV, s);

    const squarePoints: Vec3[] = [
      mathToThree(p1),
      mathToThree(p2),
      mathToThree(p3),
    ];

    const uThree = new THREE.Vector3(...mathToThree(unitU)).normalize();
    const planeQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      uThree
    );

    return { squarePoints, planeQuat };
  }, [u, v]);

  // Animate luminous shockwave ring in useFrame without causing React re-renders
  useFrame((_, delta) => {
    const { shockwaveNonce } = useLabStore.getState();
    if (shockwaveNonce !== lastNonceRef.current) {
      lastNonceRef.current = shockwaveNonce;
      pulseProgressRef.current = 0;
    }

    if (pulseProgressRef.current < 1 && shockwaveRef.current && shockwaveMatRef.current) {
      pulseProgressRef.current = Math.min(1, pulseProgressRef.current + delta * 1.35);
      const p = pulseProgressRef.current;
      const scale = 0.4 + p * 4.6;
      shockwaveRef.current.scale.set(scale, scale, 1);
      shockwaveMatRef.current.opacity = (1 - p) * 0.9;
    } else if (shockwaveMatRef.current) {
      shockwaveMatRef.current.opacity = 0;
    }
  });

  return (
    <group name="orthogonality-effect">
      {/* Orthogonal projection of v onto u */}
      {!dotRes.isOrthogonal && (
        <>
          <Vector3D
            origin={[0, 0, 0]}
            vector={dotRes.projectionOnU}
            color={projColor}
            labelTex="\text{proj}_{\vec{u}}(\vec{v})"
            radius={0.042}
            emissiveIntensity={0.65}
          />
          <Line
            points={[mathToThree(v), mathToThree(dotRes.projectionOnU)]}
            color={projColor}
            lineWidth={1.6}
            dashed
            dashSize={0.18}
            gapSize={0.12}
            transparent
            opacity={0.8}
          />
        </>
      )}

      {/* Expanding shockwave ring in the orthogonal plane */}
      <mesh ref={shockwaveRef} quaternion={orthoGeometry.planeQuat}>
        <ringGeometry args={[0.82, 1.0, 64]} />
        <meshBasicMaterial
          ref={shockwaveMatRef}
          color="#34d399"
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Neon green right-angle square + translucent orthogonal plane ghost disk when |u·v| < 0.05 */}
      {dotRes.isOrthogonal && (
        <group>
          <Line
            points={orthoGeometry.squarePoints}
            color="#34d399"
            lineWidth={3.2}
          />

          <mesh quaternion={orthoGeometry.planeQuat}>
            <circleGeometry args={[3.8, 64]} />
            <meshPhysicalMaterial
              color="#10b981"
              emissive="#10b981"
              emissiveIntensity={0.25}
              transparent
              opacity={0.18}
              roughness={0.2}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          <mesh quaternion={orthoGeometry.planeQuat}>
            <ringGeometry args={[3.72, 3.82, 64]} />
            <meshBasicMaterial
              color="#34d399"
              transparent
              opacity={0.75}
              side={THREE.DoubleSide}
            />
          </mesh>

          <Html
            position={mathToThree([0, 0, 0.55])}
            center
            style={{ pointerEvents: "none" }}
          >
            <span
              className={`select-none rounded-md bg-emerald-950/92 font-extrabold text-emerald-300 border border-emerald-400/60 shadow-lg ${
                boardMode ? "px-2.5 py-1 text-xs sm:text-sm" : "px-2 py-0.5 text-[10px]"
              }`}
            >
              <MathFormula tex="90^\circ \; \cdot \; \vec{u} \perp \vec{v}" />
            </span>
          </Html>
        </group>
      )}
    </group>
  );
};
