import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { Html, Line } from "@react-three/drei";
import {
  formatLatexNumber,
  formatVec3Latex,
  intersectLineSphere,
  intersectSpherePlane,
  mathToThree,
  normalize,
  planeFromNormalAndD,
  vecAdd,
  vecScale,
  vecSub,
} from "../../../engine/geometrySolver";
import { useLabStore } from "../../../store/useLabStore";
import type { PlaneEquation, Vec3 } from "../../../types/lab";
import { MathFormula } from "../../common/MathFormula";

interface SphereIntersectionEffectsProps {
  omega: Vec3;
  sphereR: number;
  plane: PlaneEquation;
  lineOrigin: Vec3;
  lineDir: Vec3;
}

const SPARKS_PER_IMPACT = 18;

export const SphereIntersectionEffects: React.FC<SphereIntersectionEffectsProps> = ({
  omega,
  sphereR,
  plane,
  lineOrigin,
  lineDir,
}) => {
  const boardMode = useLabStore((s) => s.boardMode);
  const badgeSize = boardMode ? "px-2 py-1 text-xs sm:text-sm" : "px-1.5 py-0.5 text-[10px]";
  const haloRef = useRef<THREE.Mesh>(null);
  const sparksRef = useRef<THREE.Points>(null);

  const sp = useMemo(
    () => intersectSpherePlane(omega, sphereR, plane),
    [omega, sphereR, plane]
  );

  const ls = useMemo(
    () => intersectLineSphere(lineOrigin, lineDir, omega, sphereR),
    [lineOrigin, lineDir, omega, sphereR]
  );

  // Orientation of intersection circle (C) or tangent halo on plane (P)
  const circleQuat = useMemo(() => {
    const nThree = new THREE.Vector3(...mathToThree(sp.normalUnit)).normalize();
    return new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      nThree
    );
  }, [sp.normalUnit]);

  // Right-angle marker at H inside triangle (Omega H M)
  const rightAngleAtH = useMemo<Vec3[]>(() => {
    if (sp.relation !== "secant" || sp.distance < 0.15 || sp.circleRadius < 0.15) {
      return [];
    }
    const dirHOmega = normalize(vecSub(omega, sp.circleCenterH));
    const dirHM = normalize(vecSub(sp.sampleCirclePointM, sp.circleCenterH));
    const s = Math.min(0.32, sp.distance * 0.35, sp.circleRadius * 0.35);
    const p1 = vecAdd(sp.circleCenterH, vecScale(dirHOmega, s));
    const p2 = vecAdd(p1, vecScale(dirHM, s));
    const p3 = vecAdd(sp.circleCenterH, vecScale(dirHM, s));
    return [mathToThree(p1), mathToThree(p2), mathToThree(p3)];
  }, [omega, sp]);

  // Pre-allocate spark particle buffer & deterministic burst velocities
  const sparkSeeds = useMemo(() => {
    const count = SPARKS_PER_IMPACT * 2;
    const dirs: Array<[number, number, number]> = [];
    const phases: number[] = [];
    for (let i = 0; i < count; i++) {
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = (((i * 53.7) % 140) - 70) * (Math.PI / 180);
      dirs.push([
        Math.cos(phi) * Math.cos(theta),
        Math.sin(phi),
        Math.cos(phi) * Math.sin(theta),
      ]);
      phases.push((i % SPARKS_PER_IMPACT) / SPARKS_PER_IMPACT);
    }
    return { count, dirs, phases };
  }, []);

  const sparkPositions = useMemo(
    () => new Float32Array(sparkSeeds.count * 3),
    [sparkSeeds.count]
  );

  // 60 FPS animation reading live state from useLabStore.getState()
  useFrame((state) => {
    const t = state.clock.getElapsedTime();

    // Pulsing golden tangency halo
    if (haloRef.current) {
      const pulse = 1 + Math.sin(t * 5.2) * 0.22;
      haloRef.current.scale.set(pulse, pulse, 1);
    }

    // Animated red laser sparks at Line-Sphere impacts
    if (sparksRef.current) {
      const store = useLabStore.getState();
      const liveLs = intersectLineSphere(
        store.pointA,
        store.lineDir,
        store.omega,
        store.sphereR
      );
      const posAttr = sparksRef.current.geometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;

      for (let i = 0; i < sparkSeeds.count; i++) {
        const impactIdx = Math.floor(i / SPARKS_PER_IMPACT);
        const impact = liveLs.points[impactIdx];
        if (!impact) {
          posAttr.setXYZ(i, 9999, 9999, 9999);
          continue;
        }
        const [ix, iy, iz] = mathToThree(impact);
        const life = (t * 2.1 + sparkSeeds.phases[i]) % 1;
        const spread = life * 0.58;
        const [dx, dy, dz] = sparkSeeds.dirs[i];
        posAttr.setXYZ(
          i,
          ix + dx * spread,
          iy + dy * spread - life * life * 0.14,
          iz + dz * spread
        );
      }
      posAttr.needsUpdate = true;
    }

    // Silence unused import warning if planeFromNormalAndD is referenced in future checks
    void planeFromNormalAndD;
  });

  const omegaT = mathToThree(omega);
  const hT = mathToThree(sp.circleCenterH);
  const mT = mathToThree(sp.sampleCirclePointM);
  const midD = mathToThree(vecScale(vecAdd(omega, sp.circleCenterH), 0.5));
  const midR = mathToThree(vecScale(vecAdd(sp.circleCenterH, sp.sampleCirclePointM), 0.5));
  const midHyp = mathToThree(vecScale(vecAdd(omega, sp.sampleCirclePointM), 0.5));

  return (
    <group name="sphere-intersection-effects">
      {/* CASE 1: TANGENCY (d ≈ R) -> Pulsing golden halo at H */}
      {sp.relation === "tangent" && (
        <group position={hT}>
          <mesh>
            <sphereGeometry args={[0.17, 20, 20]} />
            <meshStandardMaterial
              color="#facc15"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
            />
          </mesh>
          <mesh ref={haloRef} quaternion={circleQuat}>
            <ringGeometry args={[0.26, 0.52, 48]} />
            <meshBasicMaterial
              color="#fde047"
              transparent
              opacity={0.85}
              side={THREE.DoubleSide}
            />
          </mesh>
          <Line points={[omegaT, hT]} color="#facc15" lineWidth={2.5} />
          <Html position={[0, 0.44, 0]} center style={{ pointerEvents: "none" }}>
            <span className={`select-none whitespace-nowrap rounded-md bg-amber-950/95 font-extrabold text-amber-300 border border-amber-400/60 shadow-lg ${badgeSize}`}>
              <MathFormula tex={`\\text{Tangence}\\;H\\,${formatVec3Latex(sp.circleCenterH, 1)}\\;(d = R)`} />
            </span>
          </Html>
        </group>
      )}

      {/* CASE 2: SECANT (d < R) -> Glowing intersection circle (C) + 3D Right Triangle (Omega H M) */}
      {sp.relation === "secant" && sp.circleRadius > 0.05 && (
        <group>
          {/* Glowing intersection ring (C) */}
          <mesh position={hT} quaternion={circleQuat}>
            <torusGeometry args={[sp.circleRadius, 0.045, 16, 72]} />
            <meshStandardMaterial
              color="#34d399"
              emissive="#10b981"
              emissiveIntensity={1.45}
              roughness={0.2}
            />
          </mesh>

          {/* Center H & Point M on circle (C) */}
          <mesh position={hT}>
            <sphereGeometry args={[0.11, 16, 16]} />
            <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={1} />
          </mesh>
          <mesh position={mT}>
            <sphereGeometry args={[0.11, 16, 16]} />
            <meshStandardMaterial color="#34d399" emissive="#10b981" emissiveIntensity={1} />
          </mesh>

          {/* 3 color-coded edges of right triangle (Omega H M): d, r, R */}
          <Line points={[omegaT, hT]} color="#f59e0b" lineWidth={3} />
          <Line points={[hT, mT]} color="#10b981" lineWidth={3} />
          <Line points={[omegaT, mT]} color="#38bdf8" lineWidth={3} />

          {rightAngleAtH.length === 3 && (
            <Line points={rightAngleAtH} color="#facc15" lineWidth={2} />
          )}

          {/* Labels for d, r, R */}
          {sp.distance > 0.25 && (
            <Html position={midD} center style={{ pointerEvents: "none" }}>
              <span className={`select-none rounded bg-slate-950/92 font-bold text-amber-300 border border-amber-400/45 ${badgeSize}`}>
                <MathFormula tex={`d=${formatLatexNumber(sp.distance, 2)}`} />
              </span>
            </Html>
          )}
          <Html position={midR} center style={{ pointerEvents: "none" }}>
            <span className={`select-none rounded bg-slate-950/92 font-bold text-emerald-300 border border-emerald-400/45 ${badgeSize}`}>
              <MathFormula tex={`r=${formatLatexNumber(sp.circleRadius, 2)}`} />
            </span>
          </Html>
          <Html position={midHyp} center style={{ pointerEvents: "none" }}>
            <span className={`select-none rounded bg-slate-950/92 font-bold text-sky-300 border border-sky-400/45 ${badgeSize}`}>
              <MathFormula tex={`R=${formatLatexNumber(sp.radiusR, 2)}`} />
            </span>
          </Html>
        </group>
      )}

      {/* LINE-SPHERE IMPACT POINTS & ANIMATED RED LASER SPARKS */}
      {ls.points.map((pt, idx) => (
        <group key={idx} position={mathToThree(pt)}>
          <mesh>
            <sphereGeometry args={[0.14, 16, 16]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#ff2a4b"
              emissiveIntensity={1.8}
            />
          </mesh>
          <Html position={[0, -0.34, 0]} center style={{ pointerEvents: "none" }}>
            <span className={`select-none whitespace-nowrap rounded bg-rose-950/92 font-bold text-rose-200 border border-rose-400/55 ${badgeSize}`}>
              <MathFormula tex={`P_${idx + 1}\\,${formatVec3Latex(pt, 1)}`} />
            </span>
          </Html>
        </group>
      ))}

      <points ref={sparksRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[sparkPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#fb7185"
          size={0.14}
          sizeAttenuation
          transparent
          opacity={0.95}
          depthWrite={false}
        />
      </points>
    </group>
  );
};
