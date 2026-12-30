import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { useAnalysisStore } from "../../store/useAnalysisStore";

export const CameraController: React.FC = () => {
  const isDragging = useAnalysisStore((s) => s.isDragging);
  const cameraLocked = useAnalysisStore((s) => s.cameraLocked);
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
        const span = Math.max(4, Math.abs(state.boundB - state.boundA), Math.abs(state.x0));
        const scale = Math.min(18, Math.max(1, span / 4.5));
        if (state.currentWorkshop === 3) {
          desiredPosRef.current.set(3.5, 3.2, 13.5);
          desiredTargetRef.current.set(3.5, 3.2, 0);
        } else {
          const midX =
            state.currentWorkshop === 2
              ? state.x0
              : 0.5 * (state.boundA + state.boundB);
          desiredPosRef.current.set(midX, 0.9 * scale, 11.8 * scale);
          desiredTargetRef.current.set(midX, 0.9 * scale, 0);
        }
      } else if (state.cameraMode === "3D") {
        const span = Math.max(4, Math.abs(state.boundB - state.boundA));
        const scale = Math.min(15, Math.max(1, span / 4.5));
        if (state.currentWorkshop === 5) {
          const midX = 0.5 * (state.boundA + state.boundB);
          desiredPosRef.current.set(midX + 3.4 * scale, 3.6 * scale, 7.2 * scale);
          desiredTargetRef.current.set(midX, 0.0, 0);
        } else {
          const midX = 0.5 * (state.boundA + state.boundB);
          desiredPosRef.current.set(midX + 5.2 * scale, 4.2 * scale, 9.5 * scale);
          desiredTargetRef.current.set(midX, 0.8 * scale, 0);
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
      enabled={!isDragging && !cameraLocked}
      enableDamping
      dampingFactor={0.08}
      minDistance={2.5}
      maxDistance={260}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};
