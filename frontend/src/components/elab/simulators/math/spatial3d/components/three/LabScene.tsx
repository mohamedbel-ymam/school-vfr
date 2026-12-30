import React, { useMemo } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Html, Line } from "@react-three/drei";
import {
  formatLatexNumber,
  formatVec3Latex,
  intersectLinePlane,
  mathToThree,
  planeFromNormalAndD,
  pointToPlaneProjection,
  vecAdd,
  vecScale,
} from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import { MathFormula } from "../common/MathFormula";
import { CameraRig } from "./CameraRig";
import { CoordinateSystem } from "./CoordinateSystem";
import { InteractivePoint } from "./InteractivePoint";
import { ParametricLine3D } from "./ParametricLine3D";
import { Plane3D } from "./Plane3D";
import { Sphere3D } from "./Sphere3D";
import { Vector3D } from "./Vector3D";
import { CrossProductArea } from "./effects/CrossProductArea";
import { OrthogonalityEffect } from "./effects/OrthogonalityEffect";
import { SphereIntersectionEffects } from "./effects/SphereIntersectionEffects";

const SceneContent: React.FC = () => {
  const currentMission = useLabStore((s) => s.currentMission);
  const freeMode = useLabStore((s) => s.freeMode);
  const boardMode = useLabStore((s) => s.boardMode);
  const badgeSize = boardMode ? "px-2.5 py-1 text-xs sm:text-sm" : "px-2 py-0.5 text-[10px]";

  const u = useLabStore((s) => s.u);
  const v = useLabStore((s) => s.v);
  const n = useLabStore((s) => s.n);
  const planeD = useLabStore((s) => s.planeD);
  const pointA = useLabStore((s) => s.pointA);
  const pointB = useLabStore((s) => s.pointB);
  const pointC = useLabStore((s) => s.pointC);
  const lineDir = useLabStore((s) => s.lineDir);
  const lineT = useLabStore((s) => s.lineT);
  const omega = useLabStore((s) => s.omega);
  const sphereR = useLabStore((s) => s.sphereR);

  const setU = useLabStore((s) => s.setU);
  const setV = useLabStore((s) => s.setV);
  const setPointA = useLabStore((s) => s.setPointA);
  const setPointB = useLabStore((s) => s.setPointB);
  const setPointC = useLabStore((s) => s.setPointC);
  const setOmega = useLabStore((s) => s.setOmega);

  const plane = useMemo(() => planeFromNormalAndD(n, planeD), [n, planeD]);
  const distAPlane = useMemo(
    () => pointToPlaneProjection(pointA, plane),
    [pointA, plane]
  );
  const linePlane = useMemo(
    () => intersectLinePlane(pointA, lineDir, plane),
    [pointA, lineDir, plane]
  );

  const showM1 = currentMission === 1 || freeMode;
  const showM2 = currentMission === 2 || freeMode;
  const showM3 = currentMission === 3;
  const showM4 = currentMission === 4;
  const showM5 = currentMission === 5 || freeMode;

  return (
    <>
      <color attach="background" args={["#050a14"]} />
      <fog attach="fog" args={["#050a14", 20, 42]} />

      {/* Studio PBR Lighting + City IBL Environment */}
      <Environment preset="city" />
      <ambientLight intensity={0.45} />
      <directionalLight
        position={[9, 14, 10]}
        intensity={1.1}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight position={[-8, 6, -6]} intensity={0.55} color="#38bdf8" />

      <CoordinateSystem />
      <CameraRig />

      {/* MISSION 1: Dot product & Orthogonality Radar */}
      {showM1 && (
        <group name="mission-1">
          <Vector3D origin={[0, 0, 0]} vector={u} color="#38bdf8" labelTex="\vec{u}" radius={0.055} />
          <Vector3D origin={[0, 0, 0]} vector={v} color="#f43f5e" labelTex="\vec{v}" radius={0.055} />
          <InteractivePoint
            position={v}
            onChange={setV}
            labelTex="\vec{v}"
            color="#f43f5e"
          />
          {freeMode && (
            <InteractivePoint
              position={u}
              onChange={setU}
              labelTex="\vec{u}"
              color="#38bdf8"
            />
          )}
          <OrthogonalityEffect u={u} v={v} />
        </group>
      )}

      {/* MISSION 2: Plane, Normal Vector & Orthogonal Distance Laser */}
      {showM2 && (
        <group name="mission-2">
          <Plane3D plane={plane} />
          <InteractivePoint
            position={pointA}
            onChange={setPointA}
            labelTex="A"
            color="#f43f5e"
          />
          {distAPlane.isValidPlane && (
            <>
              {/* Perpendicular laser ray from A to H */}
              <Line
                points={[mathToThree(pointA), mathToThree(distAPlane.footH)]}
                color="#f43f5e"
                lineWidth={3}
              />
              <mesh position={mathToThree(distAPlane.footH)}>
                <sphereGeometry args={[0.12, 16, 16]} />
                <meshStandardMaterial
                  color="#34d399"
                  emissive="#10b981"
                  emissiveIntensity={1.2}
                />
              </mesh>
              <Html
                position={mathToThree(
                  vecScale(vecAdd(pointA, distAPlane.footH), 0.5)
                )}
                center
                style={{ pointerEvents: "none" }}
              >
                <span className={`select-none whitespace-nowrap rounded-md bg-rose-950/92 font-bold text-rose-200 border border-rose-400/55 ${badgeSize}`}>
                  <MathFormula tex={`d(A,(P)) = ${formatLatexNumber(distAPlane.distance, 2)}`} />
                </span>
              </Html>
              <Html
                position={mathToThree([
                  distAPlane.footH[0],
                  distAPlane.footH[1],
                  distAPlane.footH[2] - 0.35,
                ])}
                center
                style={{ pointerEvents: "none" }}
              >
                <span className={`select-none whitespace-nowrap rounded bg-emerald-950/92 font-bold text-emerald-300 border border-emerald-400/50 ${badgeSize}`}>
                  <MathFormula tex={`H\\,${formatVec3Latex(distAPlane.footH, 1)}`} />
                </span>
              </Html>
            </>
          )}
        </group>
      )}

      {/* MISSION 3: Parametric Line & Plane Intersection */}
      {showM3 && (
        <group name="mission-3">
          <Plane3D plane={plane} />
          <InteractivePoint
            position={pointA}
            onChange={setPointA}
            labelTex="A"
            color="#f59e0b"
          />
          <ParametricLine3D
            originA={pointA}
            dirU={lineDir}
            t={lineT}
            impactPoint={linePlane.point}
          />
        </group>
      )}

      {/* MISSION 4: Cross Product & Parallelogram / Triangle Areas */}
      {showM4 && (
        <group name="mission-4">
          <InteractivePoint
            position={pointA}
            onChange={setPointA}
            labelTex="A"
            color="#facc15"
            draggable={false}
          />
          <InteractivePoint
            position={pointB}
            onChange={setPointB}
            labelTex="B"
            color="#38bdf8"
          />
          <InteractivePoint
            position={pointC}
            onChange={setPointC}
            labelTex="C"
            color="#a855f7"
          />
          <CrossProductArea pointA={pointA} pointB={pointB} pointC={pointC} />
        </group>
      )}

      {/* MISSION 5: Sphere-Plane & Line-Sphere (Examen National) */}
      {showM5 && (
        <group name="mission-5">
          {!showM2 && <Plane3D plane={plane} color="#38bdf8" />}
          <Sphere3D omega={omega} radius={sphereR} />
          {!showM2 && (
            <InteractivePoint
              position={omega}
              onChange={setOmega}
              labelTex="\Omega"
              color="#facc15"
              radius={0.15}
            />
          )}
          <ParametricLine3D
            originA={pointA}
            dirU={lineDir}
            t={lineT}
            color="#f43f5e"
            showMobilePoint={false}
            showDirectionVector={true}
          />
          <SphereIntersectionEffects
            omega={omega}
            sphereR={sphereR}
            plane={plane}
            lineOrigin={pointA}
            lineDir={lineDir}
          />
        </group>
      )}
    </>
  );
};

export const LabScene: React.FC = () => {
  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener(
          "webglcontextlost",
          (e) => {
            e.preventDefault();
          },
          false
        );
      }}
      camera={{ position: [8.8, 6.6, 8.8], fov: 44, near: 0.1, far: 120 }}
      className="h-full w-full touch-none"
      style={{ touchAction: "none" }}
    >
      <SceneContent />
    </Canvas>
  );
};
