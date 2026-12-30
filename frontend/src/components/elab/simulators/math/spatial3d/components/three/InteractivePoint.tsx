import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Html, TransformControls } from "@react-three/drei";
import type { TransformControls as TransformControlsImpl } from "three-stdlib";
import { formatVec3, mathToThree, threeToMath } from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import type { Vec3 } from "../../types/lab";

interface InteractivePointProps {
  position: Vec3;
  onChange: (next: Vec3) => void;
  label: string;
  color: string;
  radius?: number;
  draggable?: boolean;
  showCoords?: boolean;
}

export const InteractivePoint: React.FC<InteractivePointProps> = ({
  position,
  onChange,
  label,
  color,
  radius = 0.17,
  draggable = true,
  showCoords = true,
}) => {
  const setDragging = useLabStore((s) => s.setDragging);
  const meshRef = useRef<THREE.Mesh>(null);
  const controlsRef = useRef<TransformControlsImpl>(null);
  const isLocallyDraggingRef = useRef(false);
  const [hovered, setHovered] = useState(false);

  // Keep mesh synced with external Zustand slider updates when not actively dragging gizmo
  useEffect(() => {
    if (!meshRef.current || isLocallyDraggingRef.current) return;
    const [tx, ty, tz] = mathToThree(position);
    meshRef.current.position.set(tx, ty, tz);
  }, [position]);

  // Cursor pointer feedback on hover
  useEffect(() => {
    if (!draggable) return;
    document.body.style.cursor = hovered ? "pointer" : "auto";
    return () => {
      document.body.style.cursor = "auto";
    };
  }, [hovered, draggable]);

  // Bind TransformControls dragging-changed to OrbitControls lock
  useEffect(() => {
    const ctrl = controlsRef.current as unknown as {
      addEventListener: (type: string, listener: (event: { value?: unknown }) => void) => void;
      removeEventListener: (type: string, listener: (event: { value?: unknown }) => void) => void;
    } | null;
    if (!ctrl) return;

    const handleDraggingChanged = (event: { value?: unknown }) => {
      const dragging = Boolean(event.value);
      isLocallyDraggingRef.current = dragging;
      setDragging(dragging);
      if (!dragging && meshRef.current) {
        // Snap visual mesh back to canonical Zustand coordinates after release
        const current = mathToThree(position);
        meshRef.current.position.set(current[0], current[1], current[2]);
      }
    };

    const handleObjectChange = () => {
      if (!isLocallyDraggingRef.current || !meshRef.current) return;
      const p = meshRef.current.position;
      const mathPos = threeToMath([p.x, p.y, p.z]);
      onChange(mathPos);
    };

    ctrl.addEventListener("dragging-changed", handleDraggingChanged);
    ctrl.addEventListener("objectChange", handleObjectChange);

    return () => {
      ctrl.removeEventListener("dragging-changed", handleDraggingChanged);
      ctrl.removeEventListener("objectChange", handleObjectChange);
    };
  }, [onChange, setDragging, position]);

  const threePos = mathToThree(position);

  const sphere = (
    <mesh
      ref={meshRef}
      position={threePos}
      castShadow
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        setHovered(false);
      }}
    >
      <sphereGeometry args={[hovered && draggable ? radius * 1.24 : radius, 24, 24]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={hovered ? 0.95 : 0.45}
        roughness={0.2}
        metalness={0.25}
      />
      <Html
        position={[0, radius + 0.28, 0]}
        center
        style={{ pointerEvents: "none" }}
      >
        <div
          className="select-none whitespace-nowrap rounded-lg bg-slate-950/90 px-2 py-0.5 font-mono text-[10px] font-bold shadow-md border backdrop-blur-xs"
          style={{ color, borderColor: `${color}80` }}
        >
          <span>{label}</span>
          {showCoords && (
            <span className="ml-1 text-slate-300 font-normal">
              {formatVec3(position, 1)}
            </span>
          )}
        </div>
      </Html>
    </mesh>
  );

  if (!draggable) {
    return sphere;
  }

  return (
    <TransformControls
      ref={controlsRef}
      mode="translate"
      size={0.58}
      showX
      showY
      showZ
    >
      {sphere}
    </TransformControls>
  );
};
