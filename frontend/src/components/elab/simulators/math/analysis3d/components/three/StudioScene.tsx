import React from "react";
import { Canvas } from "@react-three/fiber";
import { Environment } from "@react-three/drei";
import { useAnalysisStore } from "../../store/useAnalysisStore";
import { AdaptiveCartesianGrid } from "./AdaptiveCartesianGrid";
import { CameraController } from "./CameraController";
import { ContinuityTVIWorkshop } from "./workshops/ContinuityTVIWorkshop";
import { GrowthDuelWorkshop } from "./workshops/GrowthDuelWorkshop";
import { IntegralSculptorWorkshop } from "./workshops/IntegralSculptorWorkshop";
import { RevolutionSolidWorkshop } from "./workshops/RevolutionSolidWorkshop";
import { TangentAsymptoteWorkshop } from "./workshops/TangentAsymptoteWorkshop";

const ActiveWorkshop: React.FC = () => {
  const currentWorkshop = useAnalysisStore((s) => s.currentWorkshop);

  return (
    <>
      <color attach="background" args={["#050a14"]} />
      <Environment preset="studio" />
      <ambientLight intensity={0.5} />
      <directionalLight position={[8, 12, 10]} intensity={1.1} castShadow />
      <pointLight position={[-8, -4, 8]} intensity={0.5} color="#38bdf8" />

      <AdaptiveCartesianGrid />
      <CameraController />

      {currentWorkshop === 1 && <ContinuityTVIWorkshop />}
      {currentWorkshop === 2 && <TangentAsymptoteWorkshop />}
      {currentWorkshop === 3 && <GrowthDuelWorkshop />}
      {currentWorkshop === 4 && <IntegralSculptorWorkshop />}
      {currentWorkshop === 5 && <RevolutionSolidWorkshop />}
    </>
  );
};

export const StudioScene: React.FC = () => {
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
      camera={{ position: [0.6, 0.9, 11.8], fov: 44, near: 0.1, far: 250 }}
      className="h-full w-full touch-none"
      style={{ touchAction: "none" }}
    >
      <ActiveWorkshop />
    </Canvas>
  );
};
