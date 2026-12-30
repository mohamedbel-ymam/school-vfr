import React, { useMemo } from "react";
import * as THREE from "three";
import { Line } from "@react-three/drei";
import {
  computeCrossProduct,
  formatLatexNumber,
  mathToThree,
  normalize,
  vecAdd,
  vecScale,
  vecSub,
} from "../../../engine/geometrySolver";
import type { Vec3 } from "../../../types/lab";
import { Vector3D } from "../Vector3D";

interface CrossProductAreaProps {
  pointA: Vec3;
  pointB: Vec3;
  pointC: Vec3;
}

const VERTEX_SHADER = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform float uIntensity;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    vec2 grid = abs(fract(vUv * 8.0 - 0.5) - 0.5) / fwidth(vUv * 8.0);
    float line = 1.0 - min(min(grid.x, grid.y), 1.0);

    // Subtle hatching inside triangle ABC (u + v <= 1)
    float inTriangle = step(vUv.x + vUv.y, 1.0);
    float hatch = step(0.55, fract((vUv.x - vUv.y) * 14.0)) * inTriangle;

    vec3 col = mix(uColor, vec3(0.95, 0.78, 0.25), hatch * 0.45);
    float alpha = (0.14 + 0.28 * line + 0.16 * hatch) * clamp(uIntensity, 0.25, 1.45);
    gl_FragColor = vec4(col * (0.9 + 0.55 * uIntensity), clamp(alpha, 0.0, 0.78));
  }
`;

export const CrossProductArea: React.FC<CrossProductAreaProps> = ({
  pointA,
  pointB,
  pointC,
}) => {
  const crossRes = useMemo(
    () => computeCrossProduct(pointA, pointB, pointC),
    [pointA, pointB, pointC]
  );

  const ab = useMemo(() => vecSub(pointB, pointA), [pointA, pointB]);
  const ac = useMemo(() => vecSub(pointC, pointA), [pointA, pointC]);
  const pointD = useMemo(() => vecAdd(pointB, ac), [pointB, ac]);

  const geometry = useMemo(() => {
    const aT = mathToThree(pointA);
    const bT = mathToThree(pointB);
    const cT = mathToThree(pointC);
    const dT = mathToThree(pointD);

    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array([
      ...aT,
      ...bT,
      ...dT,
      ...aT,
      ...dT,
      ...cT,
    ]);
    const uvs = new Float32Array([
      0, 0,
      1, 0,
      1, 1,
      0, 0,
      1, 1,
      0, 1,
    ]);
    geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geom.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geom.computeVertexNormals();
    return geom;
  }, [pointA, pointB, pointC, pointD]);

  const shaderMat = useMemo(() => {
    const intensity = Math.min(1.4, Math.max(0.25, crossRes.norm / 9));
    return new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uIntensity: { value: intensity },
        uColor: { value: new THREE.Color("#06b6d4") },
      },
      transparent: true,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  }, [crossRes.norm]);

  // Display cross vector capped visually at 4.8 units so extreme values stay inside viewport
  const displayNormal = useMemo<Vec3>(() => {
    if (crossRes.isCollinear) return [0, 0, 0];
    const visualLen = Math.min(4.8, crossRes.norm * 0.45 + 0.7);
    return vecScale(normalize(crossRes.cross), visualLen);
  }, [crossRes]);

  const aT = mathToThree(pointA);
  const bT = mathToThree(pointB);
  const cT = mathToThree(pointC);
  const dT = mathToThree(pointD);

  return (
    <group name="cross-product-area">
      {/* Vectors AB and AC */}
      <Vector3D origin={pointA} vector={ab} color="#38bdf8" labelTex="\overrightarrow{AB}" radius={0.05} />
      <Vector3D origin={pointA} vector={ac} color="#a855f7" labelTex="\overrightarrow{AC}" radius={0.05} />

      {/* Parallelogram mesh with custom glowing grid shader & triangle ABC hatching */}
      {!crossRes.isCollinear && (
        <>
          <mesh geometry={geometry} material={shaderMat} />

          {/* Parallelogram perimeter */}
          <Line
            points={[aT, bT, dT, cT, aT]}
            color="#22d3ee"
            lineWidth={1.6}
            transparent
            opacity={0.75}
          />

          {/* Diagonal BC highlighting triangle ABC */}
          <Line
            points={[bT, cT]}
            color="#facc15"
            lineWidth={2.2}
            dashed
            dashSize={0.18}
            gapSize={0.1}
          />

          {/* Perpendicular cross-product vector n = AB ^ AC */}
          <Vector3D
            origin={pointA}
            vector={displayNormal}
            color="#10b981"
            labelTex={`\\vec{n} = \\overrightarrow{AB}\\wedge\\overrightarrow{AC}\\;(\\|\\vec{n}\\|=${formatLatexNumber(crossRes.norm, 1)})`}
            radius={0.065}
            emissiveIntensity={0.65}
          />
        </>
      )}
    </group>
  );
};
