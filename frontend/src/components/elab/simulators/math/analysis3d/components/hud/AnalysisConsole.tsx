import React, { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Minus,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import {
  FUNCTION_PRESETS,
  analyzeAtPoint,
  clamp,
  computeIntegralsAndVolume,
  evaluateGrowthDuel,
  evaluatePiecewiseContinuity,
  evaluateTVI,
  formatLatexNumber,
  roundTo,
} from "../../engine/analysisSolver";
import { useAnalysisStore } from "../../store/useAnalysisStore";
import type { FunctionPresetId } from "../../types/analysis";
import { MathFormula } from "../../../spatial3d/components/common/MathFormula";

interface StepperSliderProps {
  label: string;
  labelTex?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (val: number) => void;
  boardMode: boolean;
  suffixTex?: string;
}

const StepperSlider: React.FC<StepperSliderProps> = ({
  label,
  labelTex,
  value,
  min,
  max,
  step,
  onChange,
  boardMode,
  suffixTex = "",
}) => (
  <div className={`rounded-xl border border-white/12 bg-slate-900/75 space-y-1.5 ${boardMode ? "p-3" : "p-2.5"}`}>
    <div className="flex items-center justify-between gap-2">
      <span className={`font-semibold text-slate-200 flex items-center gap-1.5 ${boardMode ? "text-sm" : "text-xs"}`}>
        <span>{label}</span>
        {labelTex && <MathFormula tex={labelTex} className="text-sky-300" />}
      </span>
      <span className={`font-bold text-amber-300 ${boardMode ? "text-base" : "text-xs"}`}>
        <MathFormula tex={`${formatLatexNumber(value, 2)}${suffixTex}`} />
      </span>
    </div>
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(roundTo(clamp(value - step, min, max), 2))}
        className={`shrink-0 inline-flex items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700 active:scale-95 ${
          boardMode ? "h-10 w-10" : "h-8 w-8"
        }`}
        aria-label={`Diminuer ${label}`}
      >
        <Minus className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
      </button>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className={`flex-1 accent-sky-400 cursor-pointer ${boardMode ? "h-3" : "h-2"}`}
      />
      <button
        type="button"
        onClick={() => onChange(roundTo(clamp(value + step, min, max), 2))}
        className={`shrink-0 inline-flex items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700 active:scale-95 ${
          boardMode ? "h-10 w-10" : "h-8 w-8"
        }`}
        aria-label={`Augmenter ${label}`}
      >
        <Plus className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
      </button>
    </div>
  </div>
);

export const AnalysisConsole: React.FC = () => {
  const [open, setOpen] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 768 : true
  );

  const currentWorkshop = useAnalysisStore((s) => s.currentWorkshop);
  const selectedPreset = useAnalysisStore((s) => s.selectedPreset);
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

  const presetMeta = FUNCTION_PRESETS[selectedPreset];
  const cont = useMemo(() => evaluatePiecewiseContinuity(paramK), [paramK]);
  const tvi = useMemo(
    () => evaluateTVI(selectedPreset, boundA, boundB, { k: paramK }),
    [selectedPreset, boundA, boundB, paramK]
  );
  const deriv = useMemo(
    () => analyzeAtPoint(selectedPreset, x0, { k: paramK }),
    [selectedPreset, x0, paramK]
  );
  const duel = useMemo(
    () => evaluateGrowthDuel(duelX, duelN, duelBaseA),
    [duelX, duelN, duelBaseA]
  );
  const integ = useMemo(
    () => computeIntegralsAndVolume(selectedPreset, boundA, boundB, riemannN, { k: paramK }),
    [selectedPreset, boundA, boundB, riemannN, paramK]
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
          ? "w-[92vw] sm:w-[25rem] xl:w-[28rem] max-h-[75vh]"
          : "w-[92vw] sm:w-80 md:w-[21rem] max-h-[50vh] md:max-h-[calc(100%-0.5rem)]"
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
        {/* Active function expression & Domain (except Workshop 3 which compares 3 curves) */}
        {currentWorkshop !== 3 && (
          <div className="rounded-xl border border-sky-500/35 bg-sky-950/25 p-2.5 space-y-1">
            <div className={`overflow-x-auto font-bold text-white ${formulaCls}`}>
              <MathFormula tex={presetMeta.tex} />
            </div>
            <div className="text-[11px] text-sky-300">
              <MathFormula tex={presetMeta.domainTex} />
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

            {/* TVI live badge */}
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
                    tex={`f(a)\\times f(b) = ${formatLatexNumber(tvi.productFaFb, 2)} ${tvi.productFaFb <= 0 ? "\\le 0" : "> 0"}`}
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
              <StepperSlider
                label="Paramètre de soudure"
                labelTex="k"
                value={paramK}
                min={-1.5}
                max={1.5}
                step={0.1}
                onChange={setParamK}
                boardMode={boardMode}
              />
            )}
            <StepperSlider
              label="Borne gauche"
              labelTex="a"
              value={boundA}
              min={selectedPreset === "bac_x_ln" ? 0.1 : -4}
              max={4}
              step={0.25}
              onChange={setBoundA}
              boardMode={boardMode}
            />
            <StepperSlider
              label="Borne droite"
              labelTex="b"
              value={boundB}
              min={selectedPreset === "bac_x_ln" ? 0.2 : -4}
              max={4.5}
              step={0.25}
              onChange={setBoundB}
              boardMode={boardMode}
            />
            <StepperSlider
              label="Miroir 3D (y = x)"
              labelTex="\theta"
              value={mirrorAngle}
              min={0}
              max={180}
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
                  <MathFormula tex={deriv.value !== null ? formatLatexNumber(deriv.value, 2) : "\\varnothing"} />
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
                    <MathFormula tex={deriv.derivative !== null ? formatLatexNumber(deriv.derivative, 2) : "\\varnothing"} />
                  )}
                </div>
              </div>
              <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2">
                <div className="text-[10px] text-violet-300">
                  <MathFormula tex="f''(x_0)" />
                </div>
                <div className="font-bold text-violet-300 text-xs mt-0.5">
                  <MathFormula tex={deriv.secondDerivative !== null ? formatLatexNumber(deriv.secondDerivative, 2) : "\\varnothing"} />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "bac_x_exp" as FunctionPresetId, label: "(x-1)eˣ" },
                  { id: "bac_x_ln" as FunctionPresetId, label: "x-1+ln(x)" },
                  { id: "bac_exp_quot" as FunctionPresetId, label: "(eˣ-1)/x" },
                  { id: "corner_abs" as FunctionPresetId, label: "|x-1|+0,5 (Anguleux)" },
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

            <StepperSlider
              label="Abscisse du surfeur"
              labelTex="x_0"
              value={x0}
              min={selectedPreset === "bac_x_ln" ? 0.15 : -3.5}
              max={4.0}
              step={0.1}
              onChange={setX0}
              boardMode={boardMode}
            />
          </div>
        )}

        {/* WORKSHOP 3: COMPARATIVE GROWTH DUEL */}
        {currentWorkshop === 3 && (
          <div className="space-y-2.5">
            <div className="rounded-xl border border-rose-500/35 bg-rose-950/20 p-3 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                Ratios de croissance comparée
              </div>
              <div className={`overflow-x-auto text-slate-100 space-y-1 ${formulaCls}`}>
                <div>
                  <MathFormula
                    tex={`\\dfrac{e^x}{x^{${duelN}}} = ${duel.ratioExpOverPow > 99999 ? "+\\infty\\;(\\gg 10^5)" : formatLatexNumber(duel.ratioExpOverPow, 2)}`}
                  />
                </div>
                <div>
                  <MathFormula
                    tex={`\\dfrac{\\ln(x)}{x^{${duelN}}} = ${formatLatexNumber(duel.ratioLnOverPow, 4)}`}
                  />
                </div>
              </div>
            </div>

            <StepperSlider
              label="Progression du duel"
              labelTex="x \in ]0\,;\,20]"
              value={duelX}
              min={0.1}
              max={20}
              step={0.25}
              onChange={setDuelX}
              boardMode={boardMode}
            />

            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-slate-900/75 p-2.5">
              <span className="text-xs font-semibold text-slate-200">
                Exposant <MathFormula tex="n" />
              </span>
              <div className="flex gap-1.5">
                {[1, 2, 3].map((nv) => (
                  <button
                    key={nv}
                    type="button"
                    onClick={() => setDuelN(nv)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                      duelN === nv
                        ? "bg-amber-500 text-slate-950 border-amber-400"
                        : "bg-slate-800 text-slate-300 border-white/10"
                    }`}
                  >
                    n = {nv}
                  </button>
                ))}
              </div>
            </div>

            <StepperSlider
              label="Base logarithmique / exp"
              labelTex="a"
              value={duelBaseA}
              min={0.3}
              max={4.0}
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
                  <MathFormula tex={formatLatexNumber(integ.algebraicIntegral, 2)} />
                </div>
              </div>
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-2.5 text-center">
                <div className="text-[10px] text-emerald-300">
                  <MathFormula tex="\mathcal{A} = \int_a^b |f(x)|\,dx" />
                </div>
                <div className={`font-extrabold text-emerald-300 mt-0.5 ${boardMode ? "text-base" : "text-sm"}`}>
                  <MathFormula tex={`${formatLatexNumber(integ.geometricArea, 2)}\\;\\text{u.a.}`} />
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

            <StepperSlider
              label="Subdivisions Riemann"
              labelTex="N"
              value={riemannN}
              min={4}
              max={200}
              step={4}
              onChange={setRiemannN}
              boardMode={boardMode}
            />
            <StepperSlider
              label="Constante primitive"
              labelTex="C"
              value={primitiveC}
              min={-3}
              max={3}
              step={0.25}
              onChange={setPrimitiveC}
              boardMode={boardMode}
            />
            <div className="grid grid-cols-2 gap-2">
              <StepperSlider
                label="Borne"
                labelTex="a"
                value={boundA}
                min={-3.5}
                max={3.5}
                step={0.25}
                onChange={setBoundA}
                boardMode={boardMode}
              />
              <StepperSlider
                label="Borne"
                labelTex="b"
                value={boundB}
                min={-3.5}
                max={3.5}
                step={0.25}
                onChange={setBoundB}
                boardMode={boardMode}
              />
            </div>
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
                  tex={`\\mathcal{V} = \\pi\\int_{${formatLatexNumber(Math.min(boundA, boundB), 1)}}^{${formatLatexNumber(Math.max(boundA, boundB), 1)}} [f(x)]^2\\,dx \\approx ${formatLatexNumber(integ.volumeOfRevolution, 2)}\\;\\text{u.v.}`}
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

            <StepperSlider
              label="Angle de révolution"
              labelTex="\theta"
              value={revolutionAngle}
              min={0}
              max={360}
              step={15}
              onChange={setRevolutionAngle}
              boardMode={boardMode}
              suffixTex="^\circ"
            />
            <StepperSlider
              label="Disque élémentaire"
              labelTex="x"
              value={sliceX}
              min={Math.min(boundA, boundB)}
              max={Math.max(boundA, boundB)}
              step={0.1}
              onChange={setSliceX}
              boardMode={boardMode}
            />
          </div>
        )}
      </div>
    </aside>
  );
};
