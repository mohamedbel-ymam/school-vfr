import React, { useMemo } from "react";
import * as THREE from "three";
import { Html, Line } from "@react-three/drei";
import {
  evaluateFunction,
  formatLatexNumber,
} from "../../../engine/analysisSolver";
import { useAnalysisStore } from "../../../store/useAnalysisStore";
import { MathFormula } from "../../../../spatial3d/components/common/MathFormula";

export const RevolutionSolidWorkshop: React.FC = () => {
  const selectedPreset = useAnalysisStore((s) => s.selectedPreset);
  const customExpression = useAnalysisStore((s) => s.customExpression);
  const paramK = useAnalysisStore((s) => s.paramK);
  const boundA = useAnalysisStore((s) => s.boundA);
  const boundB = useAnalysisStore((s) => s.boundB);
  const revolutionAngle = useAnalysisStore((s) => s.revolutionAngle);
  const sliceX = useAnalysisStore((s) => s.sliceX);
  const boardMode = useAnalysisStore((s) => s.boardMode);

  const lo = Math.min(boundA, boundB);
  const hi = Math.max(boundA, boundB);

  const evalOpts = useMemo(
    () => ({ k: paramK, customExpr: customExpression }),
    [paramK, customExpression]
  );

  // Build THREE.LatheGeometry rotated around (Ox): Lathe rotates around local Y, so rotate Z by -PI/2 maps Y -> +X!
  const { latheGeom, profileCurvePts, leadingEdgePts } = useMemo(() => {
    const samples = 48;
    const lathePts: THREE.Vector2[] = [];
    const curvePts: Array<[number, number, number]> = [];
    const leadPts: Array<[number, number, number]> = [];

    const phi = (Math.max(2, revolutionAngle) * Math.PI) / 180;

    for (let i = 0; i <= samples; i++) {
      const x = lo + ((hi - lo) * i) / samples;
      const fx = evaluateFunction(selectedPreset, x, evalOpts) ?? 0;
      const r = Math.min(12, Math.max(0.02, Math.abs(fx)));
      lathePts.push(new THREE.Vector2(r, x));
      curvePts.push([x, r, 0]);
      // Circular laser sweep leading edge at angle phi around Ox
      leadPts.push([x, r * Math.cos(phi), r * Math.sin(phi)]);
    }

    const geom = new THREE.LatheGeometry(lathePts, 48, 0, phi);
    return {
      latheGeom: geom,
      profileCurvePts: curvePts,
      leadingEdgePts: leadPts,
    };
  }, [selectedPreset, evalOpts, lo, hi, revolutionAngle]);

  // Sliding elementary disk at x = sliceX
  const sliceRadius = useMemo(() => {
    const fx = evaluateFunction(selectedPreset, sliceX, evalOpts) ?? 0;
    return Math.min(12, Math.max(0.05, Math.abs(fx)));
  }, [selectedPreset, sliceX, evalOpts]);

  const sliceArea = Math.PI * sliceRadius * sliceRadius;
  const badgeCls = boardMode ? "px-2 py-0.5 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]";

  return (
    <group name="revolution-solid-workshop">
      {/* Generating profile curve y = f(x) */}
      {profileCurvePts.length >= 2 && (
        <Line points={profileCurvePts} color="#facc15" lineWidth={3.5} />
      )}

      {/* Glowing circular laser sweep edge at angle theta */}
      {revolutionAngle > 2 && revolutionAngle < 358 && leadingEdgePts.length >= 2 && (
        <Line points={leadingEdgePts} color="#22d3ee" lineWidth={3.6} />
      )}

      {/* Lightweight PBR glossy LatheGeometry solid of revolution (no heavy transmission FBO -> zero Context Lost) */}
      {revolutionAngle > 2 && (
        <group rotation={[0, 0, -Math.PI / 2]}>
          <mesh geometry={latheGeom} renderOrder={2}>
            <meshPhysicalMaterial
              color="#38bdf8"
              clearcoat={1}
              clearcoatRoughness={0.14}
              roughness={0.14}
              metalness={0.1}
              transparent
              opacity={0.34}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
          <mesh geometry={latheGeom} renderOrder={1}>
            <meshBasicMaterial
              color="#7dd3fc"
              wireframe
              transparent
              opacity={0.16}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}

      {/* Sliding luminous elementary disk at x_slice */}
      <group position={[sliceX, 0, 0]}>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[sliceRadius, 48]} />
          <meshBasicMaterial
            color="#f59e0b"
            transparent
            opacity={0.34}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <mesh rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[sliceRadius, 0.042, 16, 64]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={1.5}
          />
        </mesh>

        {/* Radius segment r = f(x) */}
        <Line points={[[0, 0, 0], [0, sliceRadius, 0]]} color="#34d399" lineWidth={3} />

        <Html position={[0, sliceRadius + 0.45, 0]} center style={{ pointerEvents: "none" }}>
          <div className={`select-none whitespace-nowrap rounded-lg bg-slate-950/92 font-bold text-amber-200 border border-amber-400/55 shadow-lg ${badgeCls}`}>
            <MathFormula
              tex={`r = f(${formatLatexNumber(sliceX, 1)}) = ${formatLatexNumber(sliceRadius, 2)}\\;\\cdot\\;\\pi r^2 = ${formatLatexNumber(sliceArea, 2)}`}
            />
          </div>
        </Html>
      </group>
    </group>
  );
};
