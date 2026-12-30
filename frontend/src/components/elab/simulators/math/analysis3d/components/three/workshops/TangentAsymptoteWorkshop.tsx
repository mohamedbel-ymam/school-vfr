import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import {
  FUNCTION_PRESETS,
  analyzeAtPoint,
  evaluateFunction,
  formatLatexNumber,
} from "../../../engine/analysisSolver";
import { useAnalysisStore } from "../../../store/useAnalysisStore";
import { MathFormula } from "../../../../spatial3d/components/common/MathFormula";

export const TangentAsymptoteWorkshop: React.FC = () => {
  const selectedPreset = useAnalysisStore((s) => s.selectedPreset);
  const customExpression = useAnalysisStore((s) => s.customExpression);
  const paramK = useAnalysisStore((s) => s.paramK);
  const x0 = useAnalysisStore((s) => s.x0);
  const cameraMode = useAnalysisStore((s) => s.cameraMode);
  const boardMode = useAnalysisStore((s) => s.boardMode);

  const flashRef = useRef<THREE.Mesh>(null);
  const flashMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lastFlashRef = useRef<number>(0);
  const flashAgeRef = useRef<number>(1);

  const evalOpts = useMemo(
    () => ({ k: paramK, customExpr: customExpression }),
    [paramK, customExpression]
  );

  const info = useMemo(
    () => analyzeAtPoint(selectedPreset, x0, evalOpts),
    [selectedPreset, x0, evalOpts]
  );

  // Build concavity-colored 3D TubeGeometry segments (Cyan = convex f''>0, Violet = concave f''<0)
  const ribbonSegments = useMemo(() => {
    const isAsym = cameraMode === "asymptotic";
    const baseMin = selectedPreset === "bac_x_ln" ? 0.12 : isAsym ? -18 : Math.min(-4.5, x0 - 4);
    const xMin = baseMin;
    const xMax = isAsym ? Math.max(26, x0 + 10) : Math.max(5.0, x0 + 4);
    const steps = isAsym ? 220 : 160;
    const yClip = isAsym ? 36 : Math.max(12, Math.abs(info.value ?? 0) + 8);

    const groups: Array<{ color: string; pts: THREE.Vector3[] }> = [];
    let currentColor = "";
    let currentPts: THREE.Vector3[] = [];

    for (let i = 0; i <= steps; i++) {
      const x = xMin + ((xMax - xMin) * i) / steps;
      const y = evaluateFunction(selectedPreset, x, evalOpts);
      if (y === null || Math.abs(y) > yClip) {
        if (currentPts.length >= 2) {
          groups.push({ color: currentColor, pts: currentPts });
        }
        currentPts = [];
        currentColor = "";
        continue;
      }

      // Break tube cleanly across vertical asymptote jumps in custom rational functions
      if (currentPts.length > 0) {
        const prevY = currentPts[currentPts.length - 1].y;
        if (Math.abs(y - prevY) > yClip * 0.45) {
          if (currentPts.length >= 2) {
            groups.push({ color: currentColor, pts: currentPts });
          }
          currentPts = [];
          currentColor = "";
        }
      }

      const ptAnalysis = analyzeAtPoint(selectedPreset, x, evalOpts);
      const segColor =
        ptAnalysis.concavity === "concave" ? "#a855f7" : "#22d3ee";

      if (currentColor && segColor !== currentColor && currentPts.length >= 2) {
        currentPts.push(new THREE.Vector3(x, y, 0));
        groups.push({ color: currentColor, pts: currentPts });
        currentPts = [new THREE.Vector3(x, y, 0)];
      } else {
        currentPts.push(new THREE.Vector3(x, y, 0));
      }
      currentColor = segColor;
    }

    if (currentPts.length >= 2) {
      groups.push({ color: currentColor, pts: currentPts });
    }

    return groups.map((g) => ({
      color: g.color,
      geometry: new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(g.pts),
        Math.max(16, g.pts.length),
        isAsym ? 0.11 : 0.055,
        10,
        false
      ),
    }));
  }, [selectedPreset, evalOpts, cameraMode, x0, info.value]);

  // White flash burst at inflection point in useFrame (zero React re-renders)
  useFrame((_, delta) => {
    const store = useAnalysisStore.getState();
    if (store.inflectionFlashNonce !== lastFlashRef.current) {
      lastFlashRef.current = store.inflectionFlashNonce;
      flashAgeRef.current = 0;
    }
    if (flashRef.current && flashMatRef.current) {
      if (flashAgeRef.current < 1) {
        flashAgeRef.current = Math.min(1, flashAgeRef.current + delta * 1.6);
        const s = 0.4 + flashAgeRef.current * 2.6;
        flashRef.current.scale.set(s, s, s);
        flashMatRef.current.opacity = (1 - flashAgeRef.current) * 0.95;
      } else {
        flashMatRef.current.opacity = 0;
      }
    }
  });

  const presetMeta = FUNCTION_PRESETS[selectedPreset];
  const asymOpacity = cameraMode === "asymptotic" ? 0.95 : 0.42;
  const badgeCls = boardMode ? "px-2 py-0.5 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]";

  // Tangent rail & slope triangle points
  const tangentData = useMemo(() => {
    if (info.value === null || info.derivative === null || Math.abs(info.value) > 8.5) {
      return null;
    }
    const y0 = info.value;
    const slope = info.derivative;
    const span = 2.0;
    const p1: [number, number, number] = [x0 - span, y0 - slope * span, 0.06];
    const p2: [number, number, number] = [x0 + span, y0 + slope * span, 0.06];
    const tri: Array<[number, number, number]> = [
      [x0, y0, 0.07],
      [x0 + 1, y0, 0.07],
      [x0 + 1, y0 + slope, 0.07],
    ];
    return { y0, slope, p1, p2, tri };
  }, [info, x0]);

  return (
    <group name="tangent-asymptote-workshop">
      {/* Concavity-colored 3D TubeGeometry ribbon */}
      {ribbonSegments.map((seg, idx) => (
        <mesh key={idx} geometry={seg.geometry}>
          <meshStandardMaterial
            color={seg.color}
            emissive={seg.color}
            emissiveIntensity={0.45}
            roughness={0.25}
            metalness={0.3}
          />
        </mesh>
      ))}

      {/* Neon dashed ghost asymptotes */}
      {presetMeta.asymptotes.map((asym, idx) => {
        if (asym.type === "vertical" && asym.x !== undefined) {
          return (
            <group key={idx}>
              <Line
                points={[[asym.x, -22, 0.02], [asym.x, 22, 0.02]]}
                color="#f43f5e"
                lineWidth={2}
                dashed
                dashSize={0.35}
                gapSize={0.22}
                transparent
                opacity={asymOpacity}
              />
              <Html position={[asym.x + 0.9, 3.6, 0]} center style={{ pointerEvents: "none" }}>
                <span className={`select-none rounded bg-rose-950/90 font-bold text-rose-200 border border-rose-400/50 ${badgeCls}`}>
                  <MathFormula tex={asym.labelTex} />
                </span>
              </Html>
            </group>
          );
        }
        if (asym.type === "horizontal" && asym.y !== undefined) {
          return (
            <group key={idx}>
              <Line
                points={[[-22, asym.y, 0.02], [22, asym.y, 0.02]]}
                color="#f59e0b"
                lineWidth={2}
                dashed
                dashSize={0.35}
                gapSize={0.22}
                transparent
                opacity={asymOpacity}
              />
              <Html position={[-3.2, asym.y + 0.55, 0]} center style={{ pointerEvents: "none" }}>
                <span className={`select-none rounded bg-amber-950/90 font-bold text-amber-200 border border-amber-400/50 ${badgeCls}`}>
                  <MathFormula tex={asym.labelTex} />
                </span>
              </Html>
            </group>
          );
        }
        if ((asym.type === "oblique" || asym.type === "parabolic") && asym.m !== undefined && asym.p !== undefined) {
          const xL = -10;
          const xR = 24;
          return (
            <group key={idx}>
              <Line
                points={[
                  [xL, asym.m * xL + asym.p, 0.02],
                  [xR, asym.m * xR + asym.p, 0.02],
                ]}
                color="#34d399"
                lineWidth={2}
                dashed
                dashSize={0.4}
                gapSize={0.24}
                transparent
                opacity={asymOpacity}
              />
            </group>
          );
        }
        return null;
      })}

      {/* Surfer carriage + Tangent rail + Slope triangle (dx = 1, dy = f'(x0)) */}
      {tangentData && (
        <group>
          {/* Rigid tangent rail */}
          <Line
            points={[tangentData.p1, tangentData.p2]}
            color={info.isCorner ? "#f43f5e" : info.isInflection ? "#ffffff" : "#facc15"}
            lineWidth={3}
          />

          {/* Slope triangle */}
          {!info.isCorner && (
            <>
              <Line
                points={tangentData.tri}
                color="#34d399"
                lineWidth={2}
                dashed
                dashSize={0.14}
                gapSize={0.08}
              />
              <Html
                position={[x0 + 1.35, tangentData.y0 + tangentData.slope * 0.5, 0.1]}
                center
                style={{ pointerEvents: "none" }}
              >
                <span className={`select-none whitespace-nowrap rounded bg-emerald-950/92 font-bold text-emerald-300 border border-emerald-400/50 ${badgeCls}`}>
                  <MathFormula tex={`f'(x_0) = ${formatLatexNumber(tangentData.slope, 2)}`} />
                </span>
              </Html>
            </>
          )}

          {/* Surfer glowing sphere */}
          <mesh position={[x0, tangentData.y0, 0.1]}>
            <sphereGeometry args={[0.17, 22, 22]} />
            <meshStandardMaterial
              color={info.isCorner ? "#f43f5e" : "#facc15"}
              emissive={info.isCorner ? "#ef4444" : "#f59e0b"}
              emissiveIntensity={1.3}
            />
          </mesh>

          {/* Inflection white flash sphere */}
          <mesh ref={flashRef} position={[x0, tangentData.y0, 0.12]}>
            <sphereGeometry args={[0.35, 24, 24]} />
            <meshBasicMaterial
              ref={flashMatRef}
              color="#ffffff"
              transparent
              opacity={0}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
};
