import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  SlidersHorizontal,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import {
  computeCrossProduct,
  computeDotProduct,
  formatLatexNumber,
  formatParametricLineLatex,
  formatPlaneEquationLatex,
  formatSphereEquationLatex,
  formatVec3Latex,
  intersectLinePlane,
  intersectLineSphere,
  intersectSpherePlane,
  linePointAt,
  planeFromNormalAndD,
  pointToPlaneProjection,
  vecSub,
} from "../../engine/geometrySolver";
import { useLabStore } from "../../store/useLabStore";
import { MathFormula } from "../common/MathFormula";
import {
  SmartScalarControl,
  SmartVec3Control,
} from "../../../../core/SmartNumericInput";

export const AnalyticalInspector: React.FC = () => {
  // Collapsed by default on phones (<768px) so the 3D scene stays immediately usable by touch
  const [open, setOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );

  const currentMission = useLabStore((s) => s.currentMission);
  const freeMode = useLabStore((s) => s.freeMode);
  const boardMode = useLabStore((s) => s.boardMode);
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
  const setOmega = useLabStore((s) => s.setOmega);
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

  const formulaTextClass = boardMode ? "text-sm sm:text-base" : "text-xs";

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`pointer-events-auto inline-flex items-center gap-2 rounded-2xl border border-sky-400/50 bg-slate-950/92 font-bold text-sky-200 shadow-2xl backdrop-blur-md hover:bg-slate-900 active:scale-95 ${
          boardMode ? "px-4 py-3 text-sm" : "px-3 py-2 text-xs"
        }`}
      >
        <ChevronLeft className="h-4 w-4" />
        <SlidersHorizontal className="h-4 w-4" />
        <span>Équations & Réglages</span>
      </button>
    );
  }

  return (
    <aside
      className={`pointer-events-auto overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/92 text-slate-100 shadow-2xl backdrop-blur-md ${
        boardMode
          ? "w-[92vw] sm:w-[25rem] xl:w-[28rem] max-h-[75vh]"
          : "w-[92vw] sm:w-80 md:w-[21rem] max-h-[52vh] md:max-h-[calc(100%-0.5rem)]"
      }`}
    >
      {/* Sticky Header */}
      <div
        className={`sticky top-0 z-10 flex items-center justify-between border-b border-white/12 bg-slate-950/95 ${
          boardMode ? "px-4 py-3" : "px-3.5 py-2.5"
        }`}
      >
        <div className={`flex items-center gap-2 font-bold text-sky-300 ${boardMode ? "text-sm" : "text-xs"}`}>
          <SlidersHorizontal className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
          <span>Inspecteur Analytique · 2BAC</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={`rounded-xl text-slate-300 hover:bg-white/10 hover:text-white ${
            boardMode ? "p-2" : "p-1"
          }`}
          title="Masquer le panneau"
        >
          <ChevronRight className={boardMode ? "h-5 w-5" : "h-4 w-4"} />
        </button>
      </div>

      <div className={`space-y-3 ${boardMode ? "p-4" : "p-3"}`}>
        {/* MISSION 1 ANALYTICS */}
        {(currentMission === 1 || freeMode) && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-sky-500/35 bg-sky-950/25 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider font-bold text-sky-300">
                <span>Produit scalaire</span>
                <span
                  className={
                    dotRes.isOrthogonal
                      ? "text-emerald-300"
                      : dotRes.dot > 0
                      ? "text-cyan-300"
                      : "text-orange-300"
                  }
                >
                  {dotRes.isOrthogonal ? (
                    <MathFormula tex="\vec{u} \perp \vec{v}\;(90^\circ)" />
                  ) : (
                    <MathFormula tex={`\\theta = ${formatLatexNumber(dotRes.angleDeg, 1)}^\\circ`} />
                  )}
                </span>
              </div>

              <div className={`overflow-x-auto text-slate-100 ${formulaTextClass}`}>
                <MathFormula
                  tex={`\\vec{u}\\cdot\\vec{v} = (${formatLatexNumber(u[0], 1)})(${formatLatexNumber(v[0], 1)}) + (${formatLatexNumber(u[1], 1)})(${formatLatexNumber(v[1], 1)}) + (${formatLatexNumber(u[2], 1)})(${formatLatexNumber(v[2], 1)})`}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="text-slate-300 text-xs">
                  <MathFormula
                    tex={`\\|\\vec{u}\\|=${formatLatexNumber(dotRes.normU, 2)}\\;,\\;\\|\\vec{v}\\|=${formatLatexNumber(dotRes.normV, 2)}`}
                  />
                </span>
                <span
                  className={`font-extrabold ${boardMode ? "text-base" : "text-sm"} ${
                    dotRes.isOrthogonal
                      ? "text-emerald-400"
                      : dotRes.dot > 0
                      ? "text-cyan-300"
                      : "text-orange-400"
                  }`}
                >
                  <MathFormula tex={`\\vec{u}\\cdot\\vec{v} = ${formatLatexNumber(dotRes.dot, 2)}`} />
                </span>
              </div>
            </div>

            <SmartVec3Control
              labelTex="\vec{v}"
              subLabel="(manipulable)"
              value={v}
              onChange={setV}
              step={step}
              highlighted={lastModifiedField === "v"}
              boardMode={boardMode}
            />
            <SmartVec3Control
              labelTex="\vec{u}"
              subLabel="(libre)"
              value={u}
              onChange={setU}
              step={step}
              highlighted={lastModifiedField === "u"}
              boardMode={boardMode}
            />
          </div>
        )}

        {/* MISSION 2 ANALYTICS */}
        {(currentMission === 2 || freeMode) && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-sky-500/35 bg-sky-950/25 p-3 space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-sky-300 font-bold">
                Plan cartésien et distance
              </div>
              <div className={`overflow-x-auto font-bold text-white ${formulaTextClass}`}>
                <MathFormula tex={`(P) : ${formatPlaneEquationLatex(plane)}`} />
              </div>
              <div className="text-emerald-300 text-xs">
                <MathFormula tex={`H\\,${formatVec3Latex(distAPlane.footH, 2)}`} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                <span className="text-xs text-slate-300">
                  <MathFormula tex={`\\|\\vec{n}\\| = ${formatLatexNumber(distAPlane.normalNorm, 2)}`} />
                </span>
                <span className={`font-extrabold text-rose-300 ${boardMode ? "text-base" : "text-sm"}`}>
                  <MathFormula tex={`d(A,(P)) = ${formatLatexNumber(distAPlane.distance, 2)}`} />
                </span>
              </div>
            </div>

            <SmartVec3Control
              labelTex="\vec{n}"
              subLabel="vecteur normal"
              value={n}
              onChange={setN}
              sliderMin={-5}
              sliderMax={5}
              step={step}
              highlighted={lastModifiedField === "n"}
              boardMode={boardMode}
            />
            <SmartScalarControl
              label="Paramètre du plan"
              labelTex="d"
              value={planeD}
              sliderMin={-8}
              sliderMax={8}
              step={0.25}
              onChange={setPlaneD}
              highlighted={lastModifiedField === "planeD"}
              boardMode={boardMode}
            />
            <SmartVec3Control
              labelTex="A"
              subLabel="point libre"
              value={pointA}
              onChange={setPointA}
              step={step}
              highlighted={lastModifiedField === "pointA"}
              boardMode={boardMode}
            />
          </div>
        )}

        {/* MISSION 3 ANALYTICS */}
        {currentMission === 3 && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-violet-500/40 bg-violet-950/25 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-violet-300 font-bold">
                <span>Droite (D) et Plan (P)</span>
                <span className="text-cyan-300">
                  <MathFormula tex={`\\vec{u}\\cdot\\vec{n} = ${formatLatexNumber(linePlane.dotUN, 2)}`} />
                </span>
              </div>
              <div className={`overflow-x-auto rounded-lg bg-black/35 p-2 text-slate-100 ${formulaTextClass}`}>
                <MathFormula tex={`(D) : ${formatParametricLineLatex(pointA, lineDir)}`} />
              </div>
              <div className={`overflow-x-auto text-sky-300 ${formulaTextClass}`}>
                <MathFormula tex={`(P) : ${formatPlaneEquationLatex(plane)}`} />
              </div>
              <div className="text-xs text-cyan-200">
                <MathFormula tex={`M(${formatLatexNumber(lineT, 1)})\\,${formatVec3Latex(lineM, 2)}`} />
              </div>
              <div className="text-xs font-bold text-rose-300">
                {linePlane.relation === "intersect" && linePlane.point ? (
                  <MathFormula
                    tex={`I = (D)\\cap(P)\\,${formatVec3Latex(linePlane.point, 2)}\\;(t=${formatLatexNumber(linePlane.t ?? 0, 2)})`}
                  />
                ) : linePlane.relation === "contained" ? (
                  <MathFormula tex="(D) \subset (P)\;\text{(incluse dans le plan)}" />
                ) : (
                  <MathFormula tex="(D) \parallel (P)\;\text{et}\;(D)\cap(P)=\varnothing" />
                )}
              </div>
            </div>

            <div className={`rounded-xl border border-white/12 bg-slate-900/70 p-2.5 space-y-1.5 ${boardMode ? "text-xs" : "text-[11px]"}`}>
              {[
                { ok: mission3Steps.parallel, tex: "1.\\;(D) \\parallel (P) \\iff \\vec{u}\\cdot\\vec{n} = 0" },
                { ok: mission3Steps.perpendicular, tex: "2.\\;(D) \\perp (P) \\iff \\vec{u}\\wedge\\vec{n} = \\vec{0}" },
                { ok: mission3Steps.impact, tex: "3.\\;\\text{Amener } M(t) \\text{ sur } I = (D)\\cap(P)" },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  {item.ok ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <Circle className="h-4 w-4 text-slate-500 shrink-0" />
                  )}
                  <span className={item.ok ? "text-emerald-300" : "text-slate-200"}>
                    <MathFormula tex={item.tex} />
                  </span>
                </div>
              ))}
            </div>

            <SmartScalarControl
              label="Paramètre"
              labelTex="t"
              value={lineT}
              sliderMin={-6}
              sliderMax={6}
              step={0.1}
              onChange={setLineT}
              highlighted={lastModifiedField === "lineT"}
              boardMode={boardMode}
            />
            <SmartVec3Control
              labelTex="\vec{u}"
              subLabel="vecteur directeur"
              value={lineDir}
              onChange={setLineDir}
              sliderMin={-5}
              sliderMax={5}
              step={step}
              highlighted={lastModifiedField === "lineDir"}
              boardMode={boardMode}
            />
            <SmartVec3Control
              labelTex="A"
              subLabel="point de (D)"
              value={pointA}
              onChange={setPointA}
              step={step}
              highlighted={lastModifiedField === "pointA"}
              boardMode={boardMode}
            />
          </div>
        )}

        {/* MISSION 4 ANALYTICS */}
        {currentMission === 4 && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-3 space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-emerald-300 font-bold">
                Produit vectoriel et aires
              </div>
              <div className="overflow-x-auto text-xs text-sky-300 space-y-1">
                <div>
                  <MathFormula tex={`\\overrightarrow{AB}\\,${formatVec3Latex(vecSub(pointB, pointA), 1)}`} />
                </div>
                <div>
                  <MathFormula tex={`\\overrightarrow{AC}\\,${formatVec3Latex(vecSub(pointC, pointA), 1)}`} />
                </div>
              </div>
              <div className={`overflow-x-auto font-bold text-emerald-300 ${formulaTextClass}`}>
                <MathFormula tex={`\\overrightarrow{AB}\\wedge\\overrightarrow{AC}\\,${formatVec3Latex(crossRes.cross, 2)}`} />
              </div>
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                <div className="rounded-lg bg-black/35 p-2 text-center">
                  <div className="text-[10px] text-slate-400">Parallélogramme</div>
                  <div className={`font-extrabold text-cyan-300 mt-0.5 ${boardMode ? "text-sm" : "text-xs"}`}>
                    <MathFormula tex={`${formatLatexNumber(crossRes.parallelogramArea, 2)}\\;\\text{u}^2`} />
                  </div>
                </div>
                <div className="rounded-lg bg-black/35 p-2 text-center">
                  <div className="text-[10px] text-slate-400">Triangle ABC</div>
                  <div className={`font-extrabold text-amber-300 mt-0.5 ${boardMode ? "text-sm" : "text-xs"}`}>
                    <MathFormula tex={`${formatLatexNumber(crossRes.triangleArea, 2)}\\;\\text{u}^2`} />
                  </div>
                </div>
              </div>
            </div>

            <SmartVec3Control
              labelTex="A"
              value={pointA}
              onChange={setPointA}
              step={step}
              highlighted={lastModifiedField === "pointA"}
              boardMode={boardMode}
            />
            <SmartVec3Control
              labelTex="B"
              value={pointB}
              onChange={setPointB}
              step={step}
              highlighted={lastModifiedField === "pointB"}
              boardMode={boardMode}
            />
            <SmartVec3Control
              labelTex="C"
              value={pointC}
              onChange={setPointC}
              step={step}
              highlighted={lastModifiedField === "pointC"}
              boardMode={boardMode}
            />
          </div>
        )}

        {/* MISSION 5 ANALYTICS */}
        {(currentMission === 5 || freeMode) && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-amber-300 font-bold">
                <span>Sphère et Plan</span>
                <span>
                  {spherePlane.relation === "tangent"
                    ? "Tangent (d = R)"
                    : spherePlane.relation === "secant"
                    ? "Cercle (d < R)"
                    : "Disjoint (d > R)"}
                </span>
              </div>
              <div className={`overflow-x-auto text-slate-100 ${formulaTextClass}`}>
                <MathFormula tex={`(S) : ${formatSphereEquationLatex(omega, sphereR)}`} />
              </div>
              <div className={`overflow-x-auto text-sky-300 ${formulaTextClass}`}>
                <MathFormula tex={`(P) : ${formatPlaneEquationLatex(plane)}`} />
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-center pt-1">
                <div className="rounded-lg bg-black/40 p-1.5">
                  <div className="text-[10px] text-amber-300">
                    <MathFormula tex="d = \Omega H" />
                  </div>
                  <div className={`font-bold ${boardMode ? "text-sm" : "text-xs"}`}>
                    <MathFormula tex={formatLatexNumber(spherePlane.distance, 2)} />
                  </div>
                </div>
                <div className="rounded-lg bg-black/40 p-1.5">
                  <div className="text-[10px] text-sky-300">
                    <MathFormula tex="R" />
                  </div>
                  <div className={`font-bold ${boardMode ? "text-sm" : "text-xs"}`}>
                    <MathFormula tex={formatLatexNumber(sphereR, 2)} />
                  </div>
                </div>
                <div className="rounded-lg bg-black/40 p-1.5">
                  <div className="text-[10px] text-emerald-300">
                    <MathFormula tex="r" />
                  </div>
                  <div className={`font-bold ${boardMode ? "text-sm" : "text-xs"}`}>
                    {spherePlane.relation === "secant" ? (
                      <MathFormula tex={formatLatexNumber(spherePlane.circleRadius, 2)} />
                    ) : spherePlane.relation === "tangent" ? (
                      <MathFormula tex="0" />
                    ) : (
                      <MathFormula tex="\varnothing" />
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-rose-500/40 bg-rose-950/20 p-3 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-rose-300 font-bold">
                <span>Droite (D) et Sphère (S)</span>
                <span>
                  {lineSphere.discriminant > 0 ? (
                    <MathFormula tex="\Delta > 0\;(2\text{ pts})" />
                  ) : lineSphere.relation === "tangent" ? (
                    <MathFormula tex="\Delta = 0\;(1\text{ pt})" />
                  ) : (
                    <MathFormula tex="\Delta < 0\;(\varnothing)" />
                  )}
                </span>
              </div>
              <div className={`overflow-x-auto text-slate-200 ${formulaTextClass}`}>
                <MathFormula
                  tex={`${formatLatexNumber(lineSphere.A, 2)}t^2 + (${formatLatexNumber(lineSphere.B, 2)})t + (${formatLatexNumber(lineSphere.C, 2)}) = 0`}
                />
              </div>
              <div className={`font-bold text-rose-300 ${formulaTextClass}`}>
                <MathFormula
                  tex={
                    lineSphere.roots.length > 0
                      ? `\\Delta = ${formatLatexNumber(lineSphere.discriminant, 2)}\\;\\cdot\\;t \\in \\{${lineSphere.roots.map((r) => formatLatexNumber(r, 2)).join("\\,;\\,")}\\}`
                      : `\\Delta = ${formatLatexNumber(lineSphere.discriminant, 2)}`
                  }
                />
              </div>
            </div>

            {currentMission === 5 && (
              <div className={`rounded-xl border border-white/12 bg-slate-900/70 p-2.5 space-y-1.5 ${boardMode ? "text-xs" : "text-[11px]"}`}>
                {[
                  { ok: mission5Steps.secant, tex: "d < R \\implies \\text{cercle } (\\mathcal{C}),\\; r = \\sqrt{R^2 - d^2}" },
                  { ok: mission5Steps.tangent, tex: "d = R \\implies (P)\\text{ tangent à }(S)\\text{ en }H" },
                  { ok: mission5Steps.lineImpact, tex: "\\Delta \\ge 0 \\implies (D)\\cap(S) \\neq \\varnothing" },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    {item.ok ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-slate-500 shrink-0" />
                    )}
                    <span className={item.ok ? "text-emerald-300" : "text-slate-300"}>
                      <MathFormula tex={item.tex} />
                    </span>
                  </div>
                ))}
              </div>
            )}

            <SmartScalarControl
              label="Position du plan (P)"
              labelTex="d"
              value={planeD}
              sliderMin={-8}
              sliderMax={8}
              step={0.25}
              onChange={setPlaneD}
              highlighted={lastModifiedField === "planeD"}
              boardMode={boardMode}
            />
            <SmartVec3Control
              labelTex="\Omega"
              subLabel="centre de (S)"
              value={omega}
              onChange={setOmega}
              step={step}
              highlighted={lastModifiedField === "omega"}
              boardMode={boardMode}
            />
            <SmartScalarControl
              label="Rayon de la sphère (S)"
              labelTex="R"
              value={sphereR}
              sliderMin={0.5}
              sliderMax={6.0}
              hardMin={0.1}
              step={0.1}
              onChange={setSphereR}
              highlighted={lastModifiedField === "sphereR"}
              boardMode={boardMode}
            />
            <SmartVec3Control
              labelTex="\vec{u}"
              subLabel="direction de (D)"
              value={lineDir}
              onChange={setLineDir}
              sliderMin={-4}
              sliderMax={4}
              step={0.25}
              highlighted={lastModifiedField === "lineDir"}
              boardMode={boardMode}
            />
          </div>
        )}
      </div>
    </aside>
  );
};
