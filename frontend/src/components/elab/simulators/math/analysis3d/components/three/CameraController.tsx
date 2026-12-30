import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useAnalysisStore } from "../../store/useAnalysisStore";

export const CameraController: React.FC = () => {
  const isDragging = useAnalysisStore((s) => s.isDragging);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  const lastReqRef = useRef<number>(-1);
  const animatingRef = useRef<boolean>(false);
  const desiredPosRef = useRef<THREE.Vector3>(new THREE.Vector3(0.5, 0.8, 12));
  const desiredTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0.5, 0.8, 0));

  useFrame((_, delta) => {
    const state = useAnalysisStore.getState();

    if (state.cameraRequestId !== lastReqRef.current) {
      lastReqRef.current = state.cameraRequestId;
      animatingRef.current = true;

      if (state.cameraMode === "2D") {
        if (state.currentWorkshop === 3) {
          desiredPosRef.current.set(3.5, 3.2, 13.5);
          desiredTargetRef.current.set(3.5, 3.2, 0);
        } else {
          desiredPosRef.current.set(0.6, 0.9, 11.8);
          desiredTargetRef.current.set(0.6, 0.9, 0);
        }
      } else if (state.cameraMode === "3D") {
        if (state.currentWorkshop === 5) {
          desiredPosRef.current.set(5.4, 3.6, 7.2);
          desiredTargetRef.current.set(2.0, 0.0, 0);
        } else {
          desiredPosRef.current.set(6.2, 4.2, 9.5);
          desiredTargetRef.current.set(0.8, 0.8, 0);
        }
      } else if (state.cameraMode === "asymptotic") {
        desiredPosRef.current.set(14, 10, 38);
        desiredTargetRef.current.set(10, 7, 0);
      }
    }

    if (animatingRef.current && controlsRef.current) {
      const alpha = Math.min(1, delta * 5.2);
      camera.position.lerp(desiredPosRef.current, alpha);
      controlsRef.current.target.lerp(desiredTargetRef.current, alpha);
      controlsRef.current.update();

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.08 &&
        controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.08
      ) {
        animatingRef.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!isDragging}
      enableDamping
      dampingFactor={0.08}
      minDistance={3}
      maxDistance={90}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};
