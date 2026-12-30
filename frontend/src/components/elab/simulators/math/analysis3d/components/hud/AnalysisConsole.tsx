import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FunctionSquare,
  SlidersHorizontal,
} from "lucide-react";
import {
  FUNCTION_PRESETS,
  analyzeAtPoint,
  computeIntegralsAndVolume,
  evaluateGrowthDuel,
  evaluatePiecewiseContinuity,
  evaluateTVI,
  formatLatexNumber,
} from "../../engine/analysisSolver";
import { useAnalysisStore } from "../../store/useAnalysisStore";
import type { FunctionPresetId } from "../../types/analysis";
import { MathFormula } from "../../../../core/MathFormula";
import {
  expressionToLatex,
  formatLargeExpLatex,
  formatLargeNumberLatex,
} from "../../../../core/mathExpressionParser";
import { SmartScalarControl } from "../../../../core/SmartNumericInput";

const CUSTOM_EXAMPLES = [
  "x^2 - 2x - 1",
  "(2x - 1)e^x",
  "ln(x^2 + 1)",
  "sqrt(x + 2)",
  "sin(x)",
];

export const AnalysisConsole: React.FC = () => {
  const [open, setOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );

  const currentWorkshop = useAnalysisStore((s) => s.currentWorkshop);
  const selectedPreset = useAnalysisStore((s) => s.selectedPreset);
  const customExpression = useAnalysisStore((s) => s.customExpression);
  const customError = useAnalysisStore((s) => s.customError);
  const boardMode = useAnalysisStore((s) => s.boardMode);
  const paramK = useAnalysisStore((s) => s.paramK);
  const boundA = useAnalysisStore((s) => s.boundA);
  const boundB = useAnalysisStore((s) => s.boundB);
  const mirrorAngle = useAnalysisStore((s) => s.mirrorAngle);
  const x0 = useAnalysisStore((s) => s.x0);
  const duelN = useAnalysisStore((s) => s.duelN);
  const duelBaseA = useAnalysisStore((s) => s.duelBaseA);
  const duelX = useAnalysisStore((s) => s.duelX);
  const duelSymmetry = useAnalysisStore((s) => s.duelSymmetry);
  const riemannN = useAnalysisStore((s) => s.riemannN);
  const primitiveC = useAnalysisStore((s) => s.primitiveC);
  const integralMode = useAnalysisStore((s) => s.integralMode);
  const revolutionAngle = useAnalysisStore((s) => s.revolutionAngle);
  const sliceX = useAnalysisStore((s) => s.sliceX);

  const setPreset = useAnalysisStore((s) => s.setPreset);
  const setCustomExpression = useAnalysisStore((s) => s.setCustomExpression);
  const setParamK = useAnalysisStore((s) => s.setParamK);
  const setBoundA = useAnalysisStore((s) => s.setBoundA);
  const setBoundB = useAnalysisStore((s) => s.setBoundB);
  const setMirrorAngle = useAnalysisStore((s) => s.setMirrorAngle);
  const setX0 = useAnalysisStore((s) => s.setX0);
  const setDuelN = useAnalysisStore((s) => s.setDuelN);
  const setDuelBaseA = useAnalysisStore((s) => s.setDuelBaseA);
  const setDuelX = useAnalysisStore((s) => s.setDuelX);
  const toggleDuelSymmetry = useAnalysisStore((s) => s.toggleDuelSymmetry);
  const setRiemannN = useAnalysisStore((s) => s.setRiemannN);
  const setPrimitiveC = useAnalysisStore((s) => s.setPrimitiveC);
  const setIntegralMode = useAnalysisStore((s) => s.setIntegralMode);
  const setRevolutionAngle = useAnalysisStore((s) => s.setRevolutionAngle);
  const setSliceX = useAnalysisStore((s) => s.setSliceX);

  const evalOpts = useMemo(
    () => ({ k: paramK, customExpr: customExpression }),
    [paramK, customExpression]
  );

  const presetMeta = FUNCTION_PRESETS[selectedPreset];
  const cont = useMemo(() => evaluatePiecewiseContinuity(paramK), [paramK]);
  const tvi = useMemo(
    () => evaluateTVI(selectedPreset, boundA, boundB, evalOpts),
    [selectedPreset, boundA, boundB, evalOpts]
  );
  const deriv = useMemo(
    () => analyzeAtPoint(selectedPreset, x0, evalOpts),
    [selectedPreset, x0, evalOpts]
  );
  const duel = useMemo(
    () => evaluateGrowthDuel(duelX, duelN, duelBaseA),
    [duelX, duelN, duelBaseA]
  );
  const integ = useMemo(
    () => computeIntegralsAndVolume(selectedPreset, boundA, boundB, riemannN, evalOpts),
    [selectedPreset, boundA, boundB, riemannN, evalOpts]
  );

  const formulaCls = boardMode ? "text-sm sm:text-base" : "text-xs";

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`pointer-events-auto inline-flex items-center gap-2 rounded-2xl border border-sky-400/50 bg-slate-950/92 font-bold text-sky-200 shadow-2xl backdrop-blur-md hover:bg-slate-900 ${
          boardMode ? "px-4 py-3 text-sm" : "px-3 py-2 text-xs"
        }`}
      >
        <SlidersHorizontal className="h-4 w-4" />
        <span>Console d'Analyse</span>
        <ChevronRight className="h-4 w-4" />
      </button>
    );
  }

  return (
    <aside
      className={`pointer-events-auto overflow-y-auto rounded-2xl border border-white/15 bg-slate-950/92 text-slate-100 shadow-2xl backdrop-blur-md ${
        boardMode
          ? "w-[92vw] sm:w-[26rem] xl:w-[29rem] max-h-[75vh]"
          : "w-[92vw] sm:w-80 md:w-[22rem] max-h-[50vh] md:max-h-[calc(100%-0.5rem)]"
      }`}
    >
      <div className={`sticky top-0 z-10 flex items-center justify-between border-b border-white/12 bg-slate-950/95 ${boardMode ? "px-4 py-3" : "px-3.5 py-2.5"}`}>
        <div className={`flex items-center gap-2 font-bold text-sky-300 ${boardMode ? "text-sm" : "text-xs"}`}>
          <SlidersHorizontal className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
          <span>Console d'Analyse · 2BAC</span>
        </div>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className={`rounded-xl text-slate-300 hover:bg-white/10 hover:text-white ${boardMode ? "p-2" : "p-1"}`}
          title="Masquer la console"
        >
          <ChevronLeft className={boardMode ? "h-5 w-5" : "h-4 w-4"} />
        </button>
      </div>

      <div className={`space-y-3 ${boardMode ? "p-4" : "p-3"}`}>
        {/* Active function expression + FREE CUSTOM f(x) INPUT (Workshops 1, 2, 4, 5) */}
        {currentWorkshop !== 3 && (
          <div className="rounded-xl border border-sky-500/35 bg-sky-950/25 p-2.5 space-y-2">
            <div className={`overflow-x-auto font-bold text-white ${formulaCls}`}>
              <MathFormula
                tex={
                  selectedPreset === "custom"
                    ? `f(x) = ${expressionToLatex(customExpression || "x")}`
                    : presetMeta.tex
                }
              />
            </div>
            <div className="text-[11px] text-sky-300">
              <MathFormula tex={presetMeta.domainTex} />
            </div>

            {/* Free custom function input */}
            <div className="pt-1.5 border-t border-white/10 space-y-1.5">
              <label className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-200">
                <FunctionSquare className="h-3.5 w-3.5 shrink-0" />
                <span>Ma propre fonction f(x) :</span>
              </label>
              <input
                type="text"
                value={customExpression}
                onChange={(e) => setCustomExpression(e.target.value)}
                onFocus={() => {
                  if (selectedPreset !== "custom") {
                    setCustomExpression(customExpression);
                  }
                }}
                placeholder="ex: x^2 - 3x + 2, (2x-1)e^x, ln(x+1)"
                className={`w-full rounded-lg border bg-slate-950/90 px-2.5 font-mono text-cyan-100 focus:outline-none focus:ring-2 focus:ring-cyan-400/60 ${
                  boardMode ? "h-10 text-sm" : "h-8 text-xs"
                } ${customError ? "border-rose-500" : "border-white/20"}`}
              />
              {customError && (
                <p className="text-[10px] font-semibold text-rose-300">{customError}</p>
              )}
              <div className="flex flex-wrap gap-1">
                {CUSTOM_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setCustomExpression(ex)}
                    className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] transition-colors ${
                      selectedPreset === "custom" && customExpression === ex
                        ? "border-cyan-400 bg-cyan-500/25 text-cyan-100"
                        : "border-white/10 bg-slate-900/75 text-slate-300 hover:text-white"
                    }`}
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* WORKSHOP 1: CONTINUITY, TVI & RECIPROCAL */}
        {currentWorkshop === 1 && (
          <div className="space-y-2.5">
            {selectedPreset === "piecewise_k" && (
              <div className="rounded-xl border border-white/12 bg-slate-900/70 p-2.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span className="text-slate-300">Soudure en x = 1</span>
                  <span className={cont.isContinuous ? "text-emerald-400" : "text-rose-400"}>
                    {cont.isContinuous ? "Continue" : "Discontinue"}
                  </span>
                </div>
                <div className={`overflow-x-auto text-slate-200 ${formulaCls}`}>
                  <MathFormula
                    tex={`\\lim_{x\\to 1^-} f(x) = ${formatLatexNumber(cont.leftLimit, 2)} \\;\\; ; \\;\\; \\lim_{x\\to 1^+} f(x) = ${formatLatexNumber(cont.rightLimit, 2)}`}
                  />
                </div>
              </div>
            )}

            <div
              className={`rounded-xl border p-2.5 space-y-1 text-xs ${
                tvi.applies
                  ? "border-emerald-500/50 bg-emerald-950/30"
                  : "border-amber-500/45 bg-amber-950/25"
              }`}
            >
              <div className="flex items-center justify-between font-bold">
                <span>Badge TVI sur [a ; b]</span>
                <span className={tvi.applies ? "text-emerald-300" : "text-amber-300"}>
                  {tvi.applies ? "Applicable" : "Bloqué"}
                </span>
              </div>
              {tvi.productFaFb !== null && (
                <div className={`overflow-x-auto ${formulaCls}`}>
                  <MathFormula
                    tex={`f(a)\\times f(b) = ${formatLargeNumberLatex(tvi.productFaFb, 2)} ${tvi.productFaFb <= 0 ? "\\le 0" : "> 0"}`}
                  />
                </div>
              )}
              {tvi.applies && tvi.rootAlpha !== null && (
                <div className="font-bold text-emerald-300">
                  <MathFormula tex={`\\alpha \\approx ${formatLatexNumber(tvi.rootAlpha, 3)}`} />
                </div>
              )}
            </div>

            {selectedPreset === "piecewise_k" && (
              <SmartScalarControl
                label="Paramètre de soudure"
                labelTex="k"
                value={paramK}
                sliderMin={-2}
                sliderMax={2}
                step={0.1}
                onChange={setParamK}
                boardMode={boardMode}
              />
            )}
            <SmartScalarControl
              label="Borne gauche"
              labelTex="a"
              value={boundA}
              sliderMin={selectedPreset === "bac_x_ln" ? 0.1 : -5}
              sliderMax={5}
              hardMin={selectedPreset === "bac_x_ln" ? 0.01 : undefined}
              step={0.25}
              onChange={setBoundA}
              boardMode={boardMode}
            />
            <SmartScalarControl
              label="Borne droite"
              labelTex="b"
              value={boundB}
              sliderMin={selectedPreset === "bac_x_ln" ? 0.2 : -5}
              sliderMax={5}
              hardMin={selectedPreset === "bac_x_ln" ? 0.02 : undefined}
              step={0.25}
              onChange={setBoundB}
              boardMode={boardMode}
            />
            <SmartScalarControl
              label="Miroir 3D (y = x)"
              labelTex="\theta"
              value={mirrorAngle}
              sliderMin={0}
              sliderMax={180}
              hardMin={0}
              hardMax={180}
              step={15}
              onChange={setMirrorAngle}
              boardMode={boardMode}
              suffixTex="^\circ"
            />
          </div>
        )}

        {/* WORKSHOP 2: TANGENT, CONCAVITY & ASYMPTOTES */}
        {currentWorkshop === 2 && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2">
                <div className="text-[10px] text-slate-400">
                  <MathFormula tex="f(x_0)" />
                </div>
                <div className="font-bold text-white text-xs mt-0.5">
                  <MathFormula tex={deriv.value !== null ? formatLargeNumberLatex(deriv.value, 2) : "\\varnothing"} />
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2">
                <div className="text-[10px] text-emerald-300">
                  <MathFormula tex="f'(x_0)" />
                </div>
                <div className="font-bold text-emerald-300 text-xs mt-0.5">
                  {deriv.isCorner ? (
                    <span>Anguleux</span>
                  ) : (
                    <MathFormula tex={deriv.derivative !== null ? formatLargeNumberLatex(deriv.derivative, 2) : "\\varnothing"} />
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2">
                <div className="text-[10px] text-violet-300">
                  <MathFormula tex="f''(x_0)" />
                </div>
                <div className="font-bold text-violet-300 text-xs mt-0.5">
                  <MathFormula tex={deriv.secondDerivative !== null ? formatLargeNumberLatex(deriv.secondDerivative, 2) : "\\varnothing"} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "bac_x_exp" as FunctionPresetId, label: "(x-1)eˣ" },
                  { id: "bac_x_ln" as FunctionPresetId, label: "x-1+ln(x)" },
                  { id: "bac_exp_quot" as FunctionPresetId, label: "(eˣ-1)/x" },
                  { id: "corner_abs" as FunctionPresetId, label: "|x-1|+0,5" },
                  { id: "inflection_cub" as FunctionPresetId, label: "Inflexion" },
                ]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset(p.id)}
                  className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition-all ${
                    selectedPreset === p.id
                      ? "border-sky-400 bg-sky-500 text-slate-950"
                      : "border-white/12 bg-slate-900/75 text-slate-300 hover:text-white"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <SmartScalarControl
              label="Abscisse du surfeur"
              labelTex="x_0"
              value={x0}
              sliderMin={selectedPreset === "bac_x_ln" ? 0.15 : -5}
              sliderMax={5}
              hardMin={selectedPreset === "bac_x_ln" ? 0.01 : undefined}
              step={0.1}
              onChange={setX0}
              boardMode={boardMode}
            />
          </div>
        )}

        {/* WORKSHOP 3: COMPARATIVE GROWTH DUEL (Arbitrary x up to 10^6 with exact scientific notation!) */}
        {currentWorkshop === 3 && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-3 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                Croissances comparées (notation scientifique)
              </div>
              <div className={`overflow-x-auto text-slate-100 space-y-1 ${formulaCls}`}>
                <div>
                  <MathFormula tex={`\\ln(x) = ${formatLargeNumberLatex(duel.lnVal, 3)} \\;\\; ; \\;\\; x^{${duelN}} = ${formatLargeNumberLatex(duel.powVal, 2)}`} />
                </div>
                <div>
                  <MathFormula tex={`e^x \\approx ${formatLargeExpLatex(duel.x)}`} />
                </div>
                <div>
                  <MathFormula
                    tex={`\\dfrac{e^x}{x^{${duelN}}} \\approx ${duel.x > 30 ? formatLargeExpLatex(duel.x - duelN * Math.log(duel.x)) : formatLargeNumberLatex(duel.ratioExpOverPow, 2)}`}
                  />
                </div>
                <div>
                  <MathFormula
                    tex={`\\dfrac{\\ln(x)}{x^{${duelN}}} = ${formatLargeNumberLatex(duel.ratioLnOverPow, 5)}`}
                  />
                </div>
              </div>
            </div>

            {/* Quick jump chips toward +infinity (no limit at 20!) */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-semibold text-slate-400">Vers +∞ :</span>
              {[
                { label: "10", val: 10 },
                { label: "100", val: 100 },
                { label: "1000", val: 1000 },
                { label: "10⁶", val: 1000000 },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => setDuelX(q.val)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold ${
                    duelX === q.val
                      ? "border-rose-400 bg-rose-500 text-white"
                      : "border-white/15 bg-slate-900 text-slate-300 hover:text-white"
                  }`}
                >
                  x = {q.label}
                </button>
              ))}
            </div>

            <SmartScalarControl
              label="Valeur libre de x (> 0)"
              labelTex="x"
              value={duelX}
              sliderMin={0.1}
              sliderMax={25}
              hardMin={0.01}
              hardMax={1000000}
              step={0.5}
              onChange={setDuelX}
              boardMode={boardMode}
              placeholder="ex: 1000"
            />

            <SmartScalarControl
              label="Exposant entier"
              labelTex="n"
              value={duelN}
              sliderMin={1}
              sliderMax={5}
              hardMin={1}
              hardMax={10}
              step={1}
              onChange={setDuelN}
              boardMode={boardMode}
            />

            <SmartScalarControl
              label="Base logarithmique / exp"
              labelTex="a"
              value={duelBaseA}
              sliderMin={0.3}
              sliderMax={5.0}
              hardMin={0.1}
              step={0.1}
              onChange={setDuelBaseA}
              boardMode={boardMode}
            />

            <button
              type="button"
              onClick={toggleDuelSymmetry}
              className={`w-full rounded-xl border py-2.5 text-xs font-bold transition-all ${
                duelSymmetry
                  ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                  : "border-white/15 bg-slate-900 text-slate-300 hover:text-white"
              }`}
            >
              {duelSymmetry ? "Masquer la symétrie (y = x)" : "Afficher la symétrie ln / exp (y = x)"}
            </button>
          </div>
        )}

        {/* WORKSHOP 4: INTEGRAL & AREAS */}
        {currentWorkshop === 4 && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-sky-500/40 bg-sky-950/25 p-2.5 text-center">
                <div className="text-[10px] text-sky-300">
                  <MathFormula tex="\int_a^b f(x)\,dx" />
                </div>
                <div className={`font-extrabold text-white mt-0.5 ${boardMode ? "text-base" : "text-sm"}`}>
                  <MathFormula tex={formatLargeNumberLatex(integ.algebraicIntegral, 2)} />
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-2.5 text-center">
                <div className="text-[10px] text-emerald-300">
                  <MathFormula tex="\mathcal{A} = \int_a^b |f(x)|\,dx" />
                </div>
                <div className={`font-extrabold text-emerald-300 mt-0.5 ${boardMode ? "text-base" : "text-sm"}`}>
                  <MathFormula tex={`${formatLargeNumberLatex(integ.geometricArea, 2)}\\;\\text{u.a.}`} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setIntegralMode("integral")}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  integralMode === "integral"
                    ? "border-sky-400 bg-sky-500 text-slate-950"
                    : "border-white/12 bg-slate-900 text-slate-300"
                }`}
              >
                Intégrale (signée)
              </button>
              <button
                type="button"
                onClick={() => setIntegralMode("area")}
                className={`rounded-xl border py-2 text-xs font-bold ${
                  integralMode === "area"
                    ? "border-emerald-400 bg-emerald-500 text-slate-950"
                    : "border-white/12 bg-slate-900 text-slate-300"
                }`}
              >
                Aire |f(x)| (u.a.)
              </button>
            </div>

            <SmartScalarControl
              label="Subdivisions Riemann"
              labelTex="N"
              value={riemannN}
              sliderMin={4}
              sliderMax={200}
              hardMin={4}
              hardMax={200}
              step={4}
              onChange={setRiemannN}
              boardMode={boardMode}
            />
            <SmartScalarControl
              label="Constante primitive"
              labelTex="C"
              value={primitiveC}
              sliderMin={-5}
              sliderMax={5}
              step={0.25}
              onChange={setPrimitiveC}
              boardMode={boardMode}
            />
            <SmartScalarControl
              label="Borne gauche"
              labelTex="a"
              value={boundA}
              sliderMin={-5}
              sliderMax={5}
              step={0.25}
              onChange={setBoundA}
              boardMode={boardMode}
            />
            <SmartScalarControl
              label="Borne droite"
              labelTex="b"
              value={boundB}
              sliderMin={-5}
              sliderMax={5}
              step={0.25}
              onChange={setBoundB}
              boardMode={boardMode}
            />
          </div>
        )}

        {/* WORKSHOP 5: 3D SOLID OF REVOLUTION */}
        {currentWorkshop === 5 && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-amber-500/45 bg-amber-950/25 p-3 space-y-1.5 text-center">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Volume du solide de révolution
              </div>
              <div className={`font-extrabold text-white ${boardMode ? "text-lg" : "text-sm"}`}>
                <MathFormula
                  tex={`\\mathcal{V} = \\pi\\int_{${formatLatexNumber(Math.min(boundA, boundB), 1)}}^{${formatLatexNumber(Math.max(boundA, boundB), 1)}} [f(x)]^2\\,dx \\approx ${formatLargeNumberLatex(integ.volumeOfRevolution, 2)}\\;\\text{u.v.}`}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "rev_sqrt" as FunctionPresetId, label: "√x" },
                  { id: "rev_exp" as FunctionPresetId, label: "0,65 e^(0,35x)" },
                  { id: "rev_poly" as FunctionPresetId, label: "Polynôme" },
                ]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPreset(p.id)}
                  className={`flex-1 rounded-xl border px-2 py-1.5 text-xs font-bold ${
                    selectedPreset === p.id
                      ? "border-sky-400 bg-sky-500 text-slate-950"
                      : "border-white/12 bg-slate-900 text-slate-300"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <SmartScalarControl
              label="Angle de révolution"
              labelTex="\theta"
              value={revolutionAngle}
              sliderMin={0}
              sliderMax={360}
              hardMin={0}
              hardMax={360}
              step={15}
              onChange={setRevolutionAngle}
              boardMode={boardMode}
              suffixTex="^\circ"
            />
            <SmartScalarControl
              label="Disque élémentaire"
              labelTex="x"
              value={sliceX}
              sliderMin={Math.min(boundA, boundB)}
              sliderMax={Math.max(boundA, boundB)}
              hardMin={Math.min(boundA, boundB)}
              hardMax={Math.max(boundA, boundB)}
              step={0.1}
              onChange={setSliceX}
              boardMode={boardMode}
            />
            <div className="grid grid-cols-2 gap-2">
              <SmartScalarControl
                label="Borne"
                labelTex="a"
                value={boundA}
                sliderMin={0}
                sliderMax={6}
                step={0.25}
                onChange={setBoundA}
                boardMode={boardMode}
              />
              <SmartScalarControl
                label="Borne"
                labelTex="b"
                value={boundB}
                sliderMin={0.5}
                sliderMax={8}
                step={0.25}
                onChange={setBoundB}
                boardMode={boardMode}
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
