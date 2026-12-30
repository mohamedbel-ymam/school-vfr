import React, { useMemo, useState } from "react";
import { CheckCircle2, Circle, SlidersHorizontal, ChevronRight, ChevronLeft } from "lucide-react";
import {
  computeCrossProduct,
  computeDotProduct,
  formatPlaneEquation,
  formatVec3,
  intersectLinePlane,
  intersectLineSphere,
  intersectSpherePlane,
  linePointAt,
  planeFromNormalAndD,
  pointToPlaneProjection,
  roundTo,
  vecSub,
} from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import type { Vec3 } from "../../types/lab";

interface VecSliderRowProps {
  label: string;
  value: Vec3;
  onChange: (next: Vec3) => void;
  min?: number;
  max?: number;
  step?: number;
  highlighted?: boolean;
}

const VecSliderGroup: React.FC<VecSliderRowProps> = ({
  label,
  value,
  onChange,
  min = -4,
  max = 4,
  step = 0.5,
  highlighted = false,
}) => {
  const axes: Array<{ idx: 0 | 1 | 2; axis: string; color: string }> = [
    { idx: 0, axis: "x", color: "text-red-400" },
    { idx: 1, axis: "y", color: "text-emerald-400" },
    { idx: 2, axis: "z", color: "text-blue-400" },
  ];

  return (
    <div
      className={`rounded-xl border p-2.5 space-y-1.5 transition-colors ${
        highlighted
          ? "border-cyan-400/60 bg-cyan-950/25"
          : "border-white/10 bg-slate-900/60"
      }`}
    >
      <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200">
        <span>{label}</span>
        <span className="font-mono text-[10px] text-cyan-300">{formatVec3(value, 1)}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {axes.map(({ idx, axis, color }) => (
          <label key={axis} className="space-y-0.5 block">
            <div className="flex items-center justify-between text-[10px] font-mono">
              <span className={color}>{axis}</span>
              <span className="text-slate-300">{roundTo(value[idx], 1)}</span>
            </div>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={value[idx]}
              onChange={(e) => {
                const next: Vec3 = [...value];
                next[idx] = parseFloat(e.target.value);
                onChange(next);
              }}
              className="w-full h-1.5 accent-cyan-400 cursor-pointer"
            />
          </label>
        ))}
      </div>
    </div>
  );
};

interface ScalarSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
  highlighted?: boolean;
  unit?: string;
}

const ScalarSlider: React.FC<ScalarSliderProps> = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  highlighted = false,
  unit = "",
}) => (
  <div
    className={`rounded-xl border p-2.5 space-y-1 transition-colors ${
      highlighted
        ? "border-cyan-400/60 bg-cyan-950/25"
        : "border-white/10 bg-slate-900/60"
    }`}
  >
    <div className="flex items-center justify-between text-[11px]">
      <span className="font-semibold text-slate-200">{label}</span>
      <span className="font-mono font-bold text-amber-300">
        {roundTo(value, 2)}
        {unit}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="w-full h-1.5 accent-amber-400 cursor-pointer"
    />
  </div>
);

export const AnalyticalInspector: React.FC = () => {
  const [open, setOpen] = useState(true);

  const currentMission = useLabStore((s) => s.currentMission);
  const freeMode = useLabStore((s) => s.freeMode);
  const snapToGrid = useLabStore((s) => s.snapToGrid);
  const lastModifiedField = useLabStore((s) => s.lastModifiedField);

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
  const mission3Steps = useLabStore((s) => s.mission3Steps);
  const mission5Steps = useLabStore((s) => s.mission5Steps);

  const setU = useLabStore((s) => s.setU);
  const setV = useLabStore((s) => s.setV);
  const setN = useLabStore((s) => s.setN);
  const setPlaneD = useLabStore((s) => s.setPlaneD);
  const setPointA = useLabStore((s) => s.setPointA);
  const setPointB = useLabStore((s) => s.setPointB);
  const setPointC = useLabStore((s) => s.setPointC);
  const setLineDir = useLabStore((s) => s.setLineDir);
  const setLineT = useLabStore((s) => s.setLineT);
  const setSphereR = useLabStore((s) => s.setSphereR);

  const step = snapToGrid ? 1 : 0.25;

  const dotRes = useMemo(() => computeDotProduct(u, v), [u, v]);
  const plane = useMemo(() => planeFromNormalAndD(n, planeD), [n, planeD]);
  const distAPlane = useMemo(() => pointToPlaneProjection(pointA, plane), [pointA, plane]);
  const linePlane = useMemo(() => intersectLinePlane(pointA, lineDir, plane), [pointA, lineDir, plane]);
  const lineM = useMemo(() => linePointAt(pointA, lineDir, lineT), [pointA, lineDir, lineT]);
  const crossRes = useMemo(() => computeCrossProduct(pointA, pointB, pointC), [pointA, pointB, pointC]);
  const spherePlane = useMemo(() => intersectSpherePlane(omega, sphereR, plane), [omega, sphereR, plane]);
  const lineSphere = useMemo(() => intersectLineSphere(pointA, lineDir, omega, sphereR), [pointA, lineDir, omega, sphereR]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-xl border border-sky-400/40 bg-slate-950/90 px-3 py-2 text-xs font-bold text-sky-200 shadow-xl backdrop-blur-md hover:bg-slate-900"
      >
        <ChevronLeft className="h-4 w-4" />
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Inspecteur
      </button>
    );
  }

  return (
    <aside className="pointer-events-auto w-72 sm:w-80 max-h-[calc(100%-1rem)] overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/88 text-slate-100 shadow-2xl backdrop-blur-md">
      {/* Header */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 bg-slate-950/95 px-3.5 py-2.5">
        <div className="flex items-center gap-2 text-xs font-bold text-sky-300">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span>Inspecteur Analytique</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white"
          title="Masquer l'inspecteur"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <div className="p-3 space-y-3 text-xs">
        {/* MISSION 1 ANALYTICS */}
        {(currentMission === 1 || freeMode) && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-sky-500/30 bg-sky-950/25 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-sky-300 font-bold">
                <span>Produit Scalaire</span>
                <span
                  className={
                    dotRes.isOrthogonal
                      ? "text-emerald-300"
                      : dotRes.dot > 0
                      ? "text-cyan-300"
                      : "text-orange-300"
                  }
                >
                  {dotRes.isOrthogonal ? "ORTHOGONAL (90°)" : `θ = ${roundTo(dotRes.angleDeg, 1)}°`}
                </span>
              </div>
              <p className="font-mono text-[11px] text-slate-200 leading-relaxed">
                u⃗·v⃗ = ({roundTo(u[0], 1)})({roundTo(v[0], 1)}) + ({roundTo(u[1], 1)})({roundTo(v[1], 1)}) + ({roundTo(u[2], 1)})({roundTo(v[2], 1)})
              </p>
              <div className="flex items-center justify-between pt-1 border-t border-white/10 font-mono">
                <span className="text-[11px] text-slate-400">
                  ‖u⃗‖={roundTo(dotRes.normU, 2)} · ‖v⃗‖={roundTo(dotRes.normV, 2)}
                </span>
                <span
                  className={`text-sm font-extrabold ${
                    dotRes.isOrthogonal
                      ? "text-emerald-400"
                      : dotRes.dot > 0
                      ? "text-cyan-300"
                      : "text-orange-400"
                  }`}
                >
                  u⃗·v⃗ = {roundTo(dotRes.dot, 2)}
                </span>
              </div>
            </div>

            <VecSliderGroup
              label="Vecteur v⃗ (manipulable)"
              value={v}
              onChange={setV}
              step={step}
              highlighted={lastModifiedField === "v"}
            />
            {freeMode && (
              <VecSliderGroup
                label="Vecteur u⃗"
                value={u}
                onChange={setU}
                step={step}
                highlighted={lastModifiedField === "u"}
              />
            )}
          </div>
        )}

        {/* MISSION 2 ANALYTICS */}
        {(currentMission === 2 || freeMode) && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-sky-500/30 bg-sky-950/25 p-2.5 space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-sky-300 font-bold">
                Plan (P) & Distance d(A, (P))
              </div>
              <p className="font-mono text-xs font-bold text-white">
                (P) : {formatPlaneEquation(plane)}
              </p>
              <p className="font-mono text-[10px] text-emerald-300">
                Projeté H = {formatVec3(distAPlane.footH, 2)}
              </p>
              <div className="flex items-center justify-between pt-1 border-t border-white/10 font-mono">
                <span className="text-[10px] text-slate-400">
                  ‖n⃗‖ = {roundTo(distAPlane.normalNorm, 2)}
                </span>
                <span className="text-sm font-extrabold text-rose-300">
                  d(A,(P)) = {roundTo(distAPlane.distance, 2)}
                </span>
              </div>
            </div>

            <VecSliderGroup
              label="Vecteur normal n⃗(a, b, c)"
              value={n}
              onChange={setN}
              min={-3}
              max={3}
              step={step}
              highlighted={lastModifiedField === "n"}
            />
            <ScalarSlider
              label="Paramètre d du plan"
              value={planeD}
              min={-6}
              max={6}
              step={0.25}
              onChange={setPlaneD}
              highlighted={lastModifiedField === "planeD"}
            />
            <VecSliderGroup
              label="Point A(x_A, y_A, z_A)"
              value={pointA}
              onChange={setPointA}
              step={step}
              highlighted={lastModifiedField === "pointA"}
            />
          </div>
        )}

        {/* MISSION 3 ANALYTICS */}
        {currentMission === 3 && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-violet-500/35 bg-violet-950/25 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-violet-300 font-bold">
                <span>Droite (D) & Plan (P)</span>
                <span className="text-cyan-300">u⃗·n⃗ = {roundTo(linePlane.dotUN, 2)}</span>
              </div>
              <div className="font-mono text-[10px] text-slate-200 space-y-0.5 bg-black/30 rounded-lg p-2">
                <div>x = {roundTo(pointA[0], 1)} + ({roundTo(lineDir[0], 1)})t</div>
                <div>y = {roundTo(pointA[1], 1)} + ({roundTo(lineDir[1], 1)})t</div>
                <div>z = {roundTo(pointA[2], 1)} + ({roundTo(lineDir[2], 1)})t</div>
              </div>
              <p className="font-mono text-[10px] text-sky-300">
                (P) : {formatPlaneEquation(plane)}
              </p>
              <p className="font-mono text-[10px] text-cyan-200">
                M(t) = {formatVec3(lineM, 2)}
              </p>
              <p className="font-mono text-[10px] font-bold text-rose-300">
                {linePlane.relation === "intersect" && linePlane.point
                  ? `Impact I (t=${roundTo(linePlane.t ?? 0, 2)}) = ${formatVec3(linePlane.point, 2)}`
                  : linePlane.relation === "contained"
                  ? "(D) ⊂ (P) : droite incluse dans le plan"
                  : "(D) ∥ (P) : strictement parallèle (aucun impact)"}
              </p>
            </div>

            {/* 3 Mission Steps Checklist */}
            <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2.5 space-y-1.5 text-[11px]">
              {[
                { ok: mission3Steps.parallel, label: "1. Rendre (D) ∥ (P)  (u⃗·n⃗ = 0)" },
                { ok: mission3Steps.perpendicular, label: "2. Rendre (D) ⊥ (P)  (u⃗ ∥ n⃗)" },
                { ok: mission3Steps.impact, label: "3. Poser M(t) sur I = (D)∩(P)" },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  {item.ok ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  )}
                  <span className={item.ok ? "text-emerald-300 line-through opacity-85" : "text-slate-200"}>
                    {item.label}
                  </span>
                </div>
              ))}
            </div>

            <ScalarSlider
              label="Paramètre t ∈ [-5, 5]"
              value={lineT}
              min={-5}
              max={5}
              step={0.1}
              onChange={setLineT}
              highlighted={lastModifiedField === "lineT"}
            />
            <VecSliderGroup
              label="Vecteur directeur u⃗(α, β, γ)"
              value={lineDir}
              onChange={setLineDir}
              min={-3}
              max={3}
              step={step}
              highlighted={lastModifiedField === "lineDir"}
            />
          </div>
        )}

        {/* MISSION 4 ANALYTICS */}
        {currentMission === 4 && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-2.5 space-y-1.5">
              <div className="text-[10px] uppercase tracking-wider text-emerald-300 font-bold">
                Produit Vectoriel & Aires
              </div>
              <p className="font-mono text-[10px] text-sky-300">
                AB⃗ = {formatVec3(vecSub(pointB, pointA), 1)} · AC⃗ = {formatVec3(vecSub(pointC, pointA), 1)}
              </p>
              <p className="font-mono text-xs font-bold text-emerald-300">
                n⃗ = AB⃗ ∧ AC⃗ = {formatVec3(crossRes.cross, 2)}
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10 font-mono">
                <div className="rounded-lg bg-black/35 p-1.5 text-center">
                  <div className="text-[9px] text-slate-400">Parallélogramme</div>
                  <div className="text-xs font-extrabold text-cyan-300">
                    {roundTo(crossRes.parallelogramArea, 2)} u²
                  </div>
                </div>
                <div className="rounded-lg bg-black/35 p-1.5 text-center">
                  <div className="text-[9px] text-slate-400">Triangle ABC</div>
                  <div className="text-xs font-extrabold text-amber-300">
                    {roundTo(crossRes.triangleArea, 2)} u²
                  </div>
                </div>
              </div>
            </div>

            <VecSliderGroup
              label="Point B"
              value={pointB}
              onChange={setPointB}
              step={step}
              highlighted={lastModifiedField === "pointB"}
            />
            <VecSliderGroup
              label="Point C"
              value={pointC}
              onChange={setPointC}
              step={step}
              highlighted={lastModifiedField === "pointC"}
            />
          </div>
        )}

        {/* MISSION 5 ANALYTICS */}
        {(currentMission === 5 || freeMode) && (
          <div className="space-y-2.5">
            {/* Sphere-Plane section */}
            <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                <span>Sphère (S) ∩ Plan (P)</span>
                <span>
                  {spherePlane.relation === "tangent"
                    ? "TANGENT (d = R)"
                    : spherePlane.relation === "secant"
                    ? "CERCLE (d < R)"
                    : "DISJOINT (d > R)"}
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-200">
                (P) : {formatPlaneEquation(plane)}
              </p>
              <div className="grid grid-cols-3 gap-1.5 font-mono text-center pt-1">
                <div className="rounded-lg bg-black/35 p-1">
                  <div className="text-[9px] text-amber-300">d = ΩH</div>
                  <div className="text-xs font-bold">{roundTo(spherePlane.distance, 2)}</div>
                </div>
                <div className="rounded-lg bg-black/35 p-1">
                  <div className="text-[9px] text-sky-300">R</div>
                  <div className="text-xs font-bold">{roundTo(sphereR, 2)}</div>
                </div>
                <div className="rounded-lg bg-black/35 p-1">
                  <div className="text-[9px] text-emerald-300">r = √(R²-d²)</div>
                  <div className="text-xs font-bold">
                    {spherePlane.relation === "secant"
                      ? roundTo(spherePlane.circleRadius, 2)
                      : spherePlane.relation === "tangent"
                      ? "0"
                      : "∅"}
                  </div>
                </div>
              </div>
            </div>

            {/* Line-Sphere quadratic equation */}
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-2.5 space-y-1">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-rose-300 font-bold">
                <span>Laser (D) ∩ Sphère (S)</span>
                <span>
                  {lineSphere.discriminant > 0
                    ? "Δ > 0 (2 pts)"
                    : lineSphere.relation === "tangent"
                    ? "Δ = 0 (1 pt)"
                    : "Δ < 0 (0 pt)"}
                </span>
              </div>
              <p className="font-mono text-[10px] text-slate-200">
                {roundTo(lineSphere.A, 2)}t² + ({roundTo(lineSphere.B, 2)})t + ({roundTo(lineSphere.C, 2)}) = 0
              </p>
              <p className="font-mono text-xs font-bold text-rose-300">
                Δ = {roundTo(lineSphere.discriminant, 2)}
                {lineSphere.roots.length > 0 &&
                  ` · t ∈ {${lineSphere.roots.map((r) => roundTo(r, 2)).join(" ; ")}}`}
              </p>
            </div>

            {currentMission === 5 && (
              <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2 space-y-1 text-[10px]">
                {[
                  { ok: mission5Steps.secant, label: "Section circulaire (d < R, triangle ΩHM)" },
                  { ok: mission5Steps.tangent, label: "Tangence plan-sphère (d = R, halo doré)" },
                  { ok: mission5Steps.lineImpact, label: "Impact laser droite-sphère (Δ ≥ 0)" },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    {item.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className={item.ok ? "text-emerald-300" : "text-slate-300"}>
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <ScalarSlider
              label="Position d du plan de coupe (P)"
              value={planeD}
              min={-6}
              max={4}
              step={0.1}
              onChange={setPlaneD}
              highlighted={lastModifiedField === "planeD"}
            />
            <ScalarSlider
              label="Rayon R de la sphère (S)"
              value={sphereR}
              min={0.8}
              max={4.0}
              step={0.1}
              onChange={setSphereR}
              highlighted={lastModifiedField === "sphereR"}
            />
            <VecSliderGroup
              label="Direction u⃗ du laser (D)"
              value={lineDir}
              onChange={setLineDir}
              min={-2}
              max={2}
              step={0.25}
              highlighted={lastModifiedField === "lineDir"}
            />
          </div>
        )}
      </div>
    </aside>
  );
};
