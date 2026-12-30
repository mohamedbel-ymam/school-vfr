import React, { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import {
  WELD_X,
  evaluateFunction,
  evaluatePiecewiseContinuity,
  evaluateTVI,
  formatLatexNumber,
} from "../../../engine/analysisSolver";
import { useAnalysisStore } from "../../../store/useAnalysisStore";
import { MathFormula } from "../../../../spatial3d/components/common/MathFormula";

export const ContinuityTVIWorkshop: React.FC = () => {
  const selectedPreset = useAnalysisStore((s) => s.selectedPreset);
  const customExpression = useAnalysisStore((s) => s.customExpression);
  const paramK = useAnalysisStore((s) => s.paramK);
  const boundA = useAnalysisStore((s) => s.boundA);
  const boundB = useAnalysisStore((s) => s.boundB);
  const mirrorAngle = useAnalysisStore((s) => s.mirrorAngle);
  const boardMode = useAnalysisStore((s) => s.boardMode);
  const setBoundA = useAnalysisStore((s) => s.setBoundA);
  const setBoundB = useAnalysisStore((s) => s.setBoundB);

  const [hoverBound, setHoverBound] = useState<"a" | "b" | null>(null);

  const marbleRef = useRef<THREE.Mesh>(null);
  const sparkRef = useRef<THREE.Mesh>(null);
  const sparkMatRef = useRef<THREE.MeshBasicMaterial>(null);
  const lastSparkNonceRef = useRef<number>(0);
  const sparkAgeRef = useRef<number>(1);
  const marbleProgressRef = useRef<number>(-2.5);
  const marbleFallYRef = useRef<number>(0);
  const marbleFallingRef = useRef<boolean>(false);

  const cont = useMemo(() => evaluatePiecewiseContinuity(paramK), [paramK]);
  const evalOpts = useMemo(
    () => ({ k: paramK, customExpr: customExpression }),
    [paramK, customExpression]
  );
  const tvi = useMemo(
    () => evaluateTVI(selectedPreset, boundA, boundB, evalOpts),
    [selectedPreset, boundA, boundB, evalOpts]
  );

  // Build left & right curve branches (dynamically adapts to boundA/boundB scale)
  const { leftPts, rightPts, mirrorPts } = useMemo(() => {
    const left: Array<[number, number, number]> = [];
    const right: Array<[number, number, number]> = [];
    const full: Array<[number, number, number]> = [];

    const loB = Math.min(boundA, boundB);
    const hiB = Math.max(boundA, boundB);
    const xMin = selectedPreset === "bac_x_ln" ? 0.12 : Math.min(-3.8, loB - 1.5);
    const xMax = Math.max(4.6, hiB + 1.5);
    const yClip = Math.max(12, Math.abs(xMax - xMin) * 1.4);
    const steps = 160;

    for (let i = 0; i <= steps; i++) {
      const x = xMin + ((xMax - xMin) * i) / steps;
      const y = evaluateFunction(selectedPreset, x, evalOpts);
      if (y === null || Math.abs(y) > yClip) continue;

      if (selectedPreset === "piecewise_k") {
        if (x < WELD_X - 0.015) {
          left.push([x, y, 0]);
        } else if (x > WELD_X + 0.015) {
          right.push([x, y, 0]);
        }
      } else {
        left.push([x, y, 0]);
      }

      if (x >= Math.min(-2.5, loB) && x <= Math.max(3.5, hiB)) {
        full.push([x, y, 0]);
      }
    }

    // Rotate curve around (Delta): y = x by mirrorAngle (0..180 deg) to generate C_{f^-1}
    const rad = (mirrorAngle * Math.PI) / 180;
    const axis = new THREE.Vector3(1, 1, 0).normalize();
    const rotQuat = new THREE.Quaternion().setFromAxisAngle(axis, rad);
    const mirrored: Array<[number, number, number]> = full.map(([x, y, z]) => {
      const v = new THREE.Vector3(x, y, z).applyQuaternion(rotQuat);
      return [v.x, v.y, v.z];
    });

    return { leftPts: left, rightPts: right, mirrorPts: mirrored };
  }, [selectedPreset, evalOpts, boundA, boundB, mirrorAngle]);

  // 60 FPS marble physics & golden weld spark animation via useAnalysisStore.getState()
  useFrame((state, delta) => {
    const store = useAnalysisStore.getState();

    // Weld spark animation
    if (store.weldSparkNonce !== lastSparkNonceRef.current) {
      lastSparkNonceRef.current = store.weldSparkNonce;
      sparkAgeRef.current = 0;
    }
    if (sparkRef.current && sparkMatRef.current) {
      if (sparkAgeRef.current < 1) {
        sparkAgeRef.current = Math.min(1, sparkAgeRef.current + delta * 1.4);
        const s = 0.25 + sparkAgeRef.current * 2.2;
        sparkRef.current.scale.set(s, s, s);
        sparkMatRef.current.opacity = (1 - sparkAgeRef.current) * 0.95;
      } else {
        sparkMatRef.current.opacity = 0;
      }
    }

    // Marble gliding along f(x) and falling into void at discontinuity
    if (marbleRef.current) {
      const isPiecewise = store.selectedPreset === "piecewise_k";
      const pieceCont = evaluatePiecewiseContinuity(store.paramK);

      if (marbleFallingRef.current) {
        marbleFallYRef.current -= delta * 7.5;
        marbleRef.current.position.set(WELD_X, marbleFallYRef.current, 0.08);
        if (marbleFallYRef.current < -5) {
          marbleFallingRef.current = false;
          marbleProgressRef.current = -2.2;
        }
      } else {
        const minX = store.selectedPreset === "bac_x_ln" ? 0.25 : -2.6;
        const maxX = 3.8;
        marbleProgressRef.current += delta * 1.25;
        if (marbleProgressRef.current > maxX) {
          marbleProgressRef.current = minX;
        }

        const x = marbleProgressRef.current;
        if (isPiecewise && !pieceCont.isContinuous && Math.abs(x - WELD_X) < 0.08) {
          marbleFallingRef.current = true;
          marbleFallYRef.current = pieceCont.leftLimit;
        } else {
          const y = evaluateFunction(store.selectedPreset, x, {
            k: store.paramK,
            customExpr: store.customExpression,
          });
          if (y !== null && Math.abs(y) < 7) {
            marbleRef.current.position.set(x, y, 0.08);
          }
        }
      }
    }

    void state;
  });

  const fa = evaluateFunction(selectedPreset, boundA, evalOpts);
  const fb = evaluateFunction(selectedPreset, boundB, evalOpts);
  const badgeCls = boardMode ? "px-2 py-0.5 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]";

  return (
    <group name="continuity-tvi-workshop">
      {/* Main curve (Cf) */}
      {leftPts.length >= 2 && (
        <Line points={leftPts} color="#38bdf8" lineWidth={3.2} />
      )}
      {rightPts.length >= 2 && (
        <Line
          points={rightPts}
          color={cont.isContinuous ? "#34d399" : "#fb7185"}
          lineWidth={3.2}
        />
      )}

      {/* Piecewise discontinuity / weld visuals at x = 1 */}
      {selectedPreset === "piecewise_k" && (
        <group>
          {/* Hollow ring at left limit (excluded point) */}
          <mesh position={[WELD_X, cont.leftLimit, 0.04]}>
            <torusGeometry args={[0.13, 0.032, 12, 28]} />
            <meshStandardMaterial
              color={cont.isContinuous ? "#34d399" : "#ef4444"}
              emissive={cont.isContinuous ? "#10b981" : "#ef4444"}
              emissiveIntensity={1.2}
            />
          </mesh>
          {/* Solid sphere at right value f(1) (included point) */}
          <mesh position={[WELD_X, cont.rightLimit, 0.04]}>
            <sphereGeometry args={[0.13, 20, 20]} />
            <meshStandardMaterial
              color={cont.isContinuous ? "#facc15" : "#f43f5e"}
              emissive={cont.isContinuous ? "#f59e0b" : "#ef4444"}
              emissiveIntensity={1.3}
            />
          </mesh>
          {!cont.isContinuous && (
            <Line
              points={[
                [WELD_X, cont.leftLimit, 0.02],
                [WELD_X, cont.rightLimit, 0.02],
              ]}
              color="#f43f5e"
              lineWidth={2}
              dashed
              dashSize={0.14}
              gapSize={0.1}
            />
          )}
          {/* Golden weld spark ring */}
          <mesh ref={sparkRef} position={[WELD_X, cont.leftLimit, 0.06]}>
            <ringGeometry args={[0.35, 0.52, 48]} />
            <meshBasicMaterial
              ref={sparkMatRef}
              color="#fde047"
              transparent
              opacity={0}
              side={THREE.DoubleSide}
            />
          </mesh>
        </group>
      )}

      {/* Rolling test marble */}
      <mesh ref={marbleRef} position={[-2, 2.5, 0.08]}>
        <sphereGeometry args={[0.15, 20, 20]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#f59e0b"
          emissiveIntensity={1.1}
          roughness={0.15}
        />
      </mesh>

      {/* Silver laser bisector (Delta): y = x + rotating reciprocal curve (Cf^-1) */}
      <Line
        points={[[-4.5, -4.5, 0], [5.2, 5.2, 0]]}
        color="#cbd5e1"
        lineWidth={1.6}
        dashed
        dashSize={0.22}
        gapSize={0.14}
        transparent
        opacity={0.7}
      />
      <Html position={[4.5, 4.9, 0]} center style={{ pointerEvents: "none" }}>
        <span className={`select-none rounded bg-slate-950/90 font-bold text-slate-200 border border-slate-500/45 ${badgeCls}`}>
          <MathFormula tex="(\Delta) : y = x" />
        </span>
      </Html>

      {mirrorAngle > 2 && mirrorPts.length >= 2 && (
        <group>
          <Line points={mirrorPts} color="#c084fc" lineWidth={3} />
          {mirrorAngle >= 170 && (
            <Html
              position={mirrorPts[Math.floor(mirrorPts.length * 0.72)]}
              center
              style={{ pointerEvents: "none" }}
            >
              <span className={`select-none rounded bg-violet-950/92 font-bold text-violet-200 border border-violet-400/55 ${badgeCls}`}>
                <MathFormula tex="(C_{f^{-1}})" />
              </span>
            </Html>
          )}
        </group>
      )}

      {/* Interactive TVI bounds a and b on Ox */}
      {(
        [
          { key: "a" as const, x: boundA, fy: fa, setter: setBoundA, color: "#f59e0b" },
          { key: "b" as const, x: boundB, fy: fb, setter: setBoundB, color: "#22d3ee" },
        ]
      ).map((item) => (
        <group key={item.key}>
          <mesh
            position={[item.x, 0, 0.06]}
            onPointerOver={(e) => {
              e.stopPropagation();
              setHoverBound(item.key);
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              setHoverBound(null);
              document.body.style.cursor = "auto";
            }}
            onClick={(e) => {
              e.stopPropagation();
              item.setter(item.x + 0.5);
            }}
          >
            <sphereGeometry args={[hoverBound === item.key ? 0.19 : 0.14, 18, 18]} />
            <meshStandardMaterial
              color={item.color}
              emissive={item.color}
              emissiveIntensity={hoverBound === item.key ? 1.4 : 0.7}
            />
          </mesh>
          <Html position={[item.x, -0.45, 0]} center style={{ pointerEvents: "none" }}>
            <span
              className={`select-none rounded bg-slate-950/90 font-bold border ${badgeCls}`}
              style={{ color: item.color, borderColor: `${item.color}66` }}
            >
              <MathFormula tex={`${item.key}=${formatLatexNumber(item.x, 1)}`} />
            </span>
          </Html>
          {item.fy !== null && Math.abs(item.fy) < 8 && (
            <>
              <Line
                points={[[item.x, 0, 0.01], [item.x, item.fy, 0.01]]}
                color={item.color}
                lineWidth={1.6}
                dashed
                dashSize={0.14}
                gapSize={0.1}
              />
              <mesh position={[item.x, item.fy, 0.05]}>
                <sphereGeometry args={[0.1, 16, 16]} />
                <meshStandardMaterial color={item.color} emissive={item.color} emissiveIntensity={1} />
              </mesh>
            </>
          )}
        </group>
      ))}

      {/* TVI Root alpha marker on Ox */}
      {tvi.applies && tvi.rootAlpha !== null && (
        <group position={[tvi.rootAlpha, 0, 0.1]}>
          <mesh>
            <octahedronGeometry args={[0.18, 0]} />
            <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1.5} />
          </mesh>
          <Html position={[0, 0.45, 0]} center style={{ pointerEvents: "none" }}>
            <span className={`select-none rounded-md bg-emerald-950/92 font-extrabold text-emerald-300 border border-emerald-400/60 ${badgeCls}`}>
              <MathFormula tex={`\\alpha \\approx ${formatLatexNumber(tvi.rootAlpha, 2)}`} />
            </span>
          </Html>
        </group>
      )}
    </group>
  );
};
