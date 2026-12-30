import React, { useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  mathToThree,
  norm,
  normalize,
  planeAnchorPoint,
  planeFromNormalAndD,
  vecAdd,
  vecScale,
} from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";

function estimateSceneRadius(): number {
  const s = useLabStore.getState();
  const candidates = [
    norm(s.u),
    norm(s.v),
    norm(s.pointA),
    norm(s.pointB),
    norm(s.pointC),
    norm(s.omega) + s.sphereR,
    Math.abs(s.planeD) / Math.max(1, norm(s.n)),
  ];
  return Math.max(5, Math.min(400, Math.max(...candidates) * 1.15));
}

export const CameraRig: React.FC = () => {
  const isDragging = useLabStore((s) => s.isDragging);
  const cameraLocked = useLabStore((s) => s.cameraLocked);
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

      const scale = estimateSceneRadius() / 5;

      if (state.cameraPreset === "perspective") {
        desiredPosRef.current.set(8.8 * scale, 6.6 * scale, 8.8 * scale);
        desiredTargetRef.current.set(0, 1.0 * scale, 0);
      } else if (state.cameraPreset === "topXY") {
        desiredPosRef.current.set(0.01, 13.5 * scale, 0.01);
        desiredTargetRef.current.set(0, 0, 0);
      } else if (state.cameraPreset === "frontXZ") {
        desiredPosRef.current.set(0, 1.5 * scale, 13.5 * scale);
        desiredTargetRef.current.set(0, 1.5 * scale, 0);
      } else if (state.cameraPreset === "orthogonalToPlane") {
        const plane = planeFromNormalAndD(state.n, state.planeD);
        const anchor = planeAnchorPoint(plane);
        const unitN = normalize(state.n);
        const camMath = vecAdd(anchor, vecScale(unitN, 10.5 * scale));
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
      maxDistance={500}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
};
