import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  mathToThree,
  normalize,
  planeAnchorPoint,
  planeFromNormalAndD,
  vecAdd,
  vecScale,
} from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";

export const CameraRig: React.FC = () => {
  const isDragging = useLabStore((s) => s.isDragging);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();

  const lastRequestIdRef = useRef<number>(-1);
  const animatingRef = useRef<boolean>(false);
  const desiredPosRef = useRef<THREE.Vector3>(new THREE.Vector3(8.5, 6.8, 8.5));
  const desiredTargetRef = useRef<THREE.Vector3>(new THREE.Vector3(0, 1.0, 0));

  useFrame((_, delta) => {
    const state = useLabStore.getState();

    if (state.cameraRequestId !== lastRequestIdRef.current) {
      lastRequestIdRef.current = state.cameraRequestId;
      animatingRef.current = true;

      if (state.cameraPreset === "perspective") {
        desiredPosRef.current.set(8.8, 6.6, 8.8);
        desiredTargetRef.current.set(0, 1.0, 0);
      } else if (state.cameraPreset === "topXY") {
        // Looking straight down along -Z_math (Three.js +Y -> 0)
        desiredPosRef.current.set(0.01, 13.5, 0.01);
        desiredTargetRef.current.set(0, 0, 0);
      } else if (state.cameraPreset === "frontXZ") {
        // Looking along +Y_math (from -Y_math toward origin -> Three.js +Z)
        desiredPosRef.current.set(0, 1.5, 13.5);
        desiredTargetRef.current.set(0, 1.5, 0);
      } else if (state.cameraPreset === "orthogonalToPlane") {
        const plane = planeFromNormalAndD(state.n, state.planeD);
        const anchor = planeAnchorPoint(plane);
        const unitN = normalize(state.n);
        const camMath = vecAdd(anchor, vecScale(unitN, 10.5));
        const [cx, cy, cz] = mathToThree(camMath);
        const [tx, ty, tz] = mathToThree(anchor);
        desiredPosRef.current.set(cx, cy, cz);
        desiredTargetRef.current.set(tx, ty, tz);
      }
    }

    if (animatingRef.current && controlsRef.current) {
      const alpha = Math.min(1, delta * 6.5);
      camera.position.lerp(desiredPosRef.current, alpha);
      controlsRef.current.target.lerp(desiredTargetRef.current, alpha);
      controlsRef.current.update();

      if (
        camera.position.distanceTo(desiredPosRef.current) < 0.06 &&
        controlsRef.current.target.distanceTo(desiredTargetRef.current) < 0.06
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
      minDistance={3.2}
      maxDistance={26}
      onStart={() => {
        // User manual orbit immediately cancels preset lerp
        animatingRef.current = false;
      }}
    />
  );
};
