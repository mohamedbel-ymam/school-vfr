import React, { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { parseScalarExpression } from "./mathExpressionParser";
import { MathFormula } from "./MathFormula";

interface SmartScalarControlProps {
  label: string;
  labelTex?: string;
  value: number;
  onChange: (next: number) => void;
  /** Default visual slider range (direct typed input can freely exceed this!) */
  sliderMin: number;
  sliderMax: number;
  step?: number;
  /** Optional hard mathematical guard (e.g. min > 0 for ln(x) or R > 0 for sphere) */
  hardMin?: number;
  hardMax?: number;
  highlighted?: boolean;
  boardMode?: boolean;
  suffixTex?: string;
  placeholder?: string;
}

function formatInputValue(v: number): string {
  const r = Math.round(v * 1000) / 1000;
  return String(Object.is(r, -0) ? 0 : r).replace(".", ",");
}

/**
 * Shared E-Lab control combining:
 * 1) Direct text input supporting arbitrary real numbers, French decimals (2,5), fractions (1/2) & constants (pi, sqrt(2))
 * 2) Touch/stylus-friendly - / + steppers (TBI & mobile)
 * 3) Auto-adapting range slider that seamlessly follows typed values outside the initial window
 */
export const SmartScalarControl: React.FC<SmartScalarControlProps> = ({
  label,
  labelTex,
  value,
  onChange,
  sliderMin,
  sliderMax,
  step = 0.5,
  hardMin,
  hardMax,
  highlighted = false,
  boardMode = false,
  suffixTex = "",
  placeholder = "ex: 2,5 ou 1/2",
}) => {
  const [draft, setDraft] = useState<string>(() => formatInputValue(value));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    setDraft(formatInputValue(value));
    setInvalid(false);
  }, [value]);

  const applyValue = (rawNum: number) => {
    let next = rawNum;
    if (hardMin !== undefined) next = Math.max(hardMin, next);
    if (hardMax !== undefined) next = Math.min(hardMax, next);
    if (Number.isFinite(next)) {
      onChange(Math.round(next * 1000) / 1000);
    }
  };

  const commitDraft = () => {
    const parsed = parseScalarExpression(draft);
    if (parsed === null) {
      setInvalid(true);
      return;
    }
    if (
      (hardMin !== undefined && parsed < hardMin) ||
      (hardMax !== undefined && parsed > hardMax)
    ) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    applyValue(parsed);
  };

  // Auto-expand visual slider bounds if user typed a large value (zero ceiling!)
  const dynamicMin =
    value < sliderMin ? Math.floor(value - Math.abs(sliderMax - sliderMin) * 0.5) : sliderMin;
  const dynamicMax =
    value > sliderMax ? Math.ceil(value + Math.abs(sliderMax - sliderMin) * 0.5) : sliderMax;
  const boundedMin = hardMin !== undefined ? Math.max(hardMin, dynamicMin) : dynamicMin;
  const boundedMax = hardMax !== undefined ? Math.min(hardMax, dynamicMax) : dynamicMax;

  return (
    <div
      className={`rounded-xl border space-y-1.5 transition-colors ${
        boardMode ? "p-3" : "p-2.5"
      } ${
        highlighted
          ? "border-cyan-400/65 bg-cyan-950/30"
          : "border-white/12 bg-slate-900/75"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`font-semibold text-slate-200 flex items-center gap-1.5 min-w-0 ${
            boardMode ? "text-sm" : "text-xs"
          }`}
        >
          <span className="truncate">{label}</span>
          {labelTex && <MathFormula tex={labelTex} className="text-sky-300 shrink-0" />}
        </span>

        {/* Direct typed input (unlimited real values + fractions like 1/2 or pi) */}
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="text"
            inputMode="decimal"
            value={draft}
            placeholder={placeholder}
            onChange={(e) => {
              setDraft(e.target.value);
              setInvalid(false);
            }}
            onBlur={commitDraft}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitDraft();
              }
            }}
            className={`w-20 sm:w-24 rounded-lg border px-2 py-0.5 text-right font-mono font-bold text-amber-200 bg-slate-950/90 focus:outline-none focus:ring-2 focus:ring-sky-400/60 ${
              boardMode ? "h-9 text-sm" : "h-7 text-xs"
            } ${invalid ? "border-rose-500 text-rose-300" : "border-white/20"}`}
            title="Saisissez n'importe quelle valeur (ex : 12, -3,5, 1/2, pi, sqrt(2))"
          />
          {suffixTex && (
            <span className="text-amber-300 text-xs font-bold">
              <MathFormula tex={suffixTex} />
            </span>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => applyValue(value - step)}
          className={`shrink-0 inline-flex items-center justify-center rounded-lg border border-white/15 bg-slate-800 text-slate-200 hover:bg-slate-700 active:scale-95 ${
            boardMode ? "h-10 w-10" : "h-8 w-8"
          }`}
          aria-label={`Diminuer ${label}`}
        >
          <Minus className={boardMode ? "h-4 w-4" : "h-3.5 w-3.5"} />
        </button>

        <input
          type="range"
          min={boundedMin}
          max={boundedMax}
          step={step}
          value={Math.max(boundedMin, Math.min(boundedMax, value))}
          onChange={(e) => applyValue(parseFloat(e.target.value))}
          className={`flex-1 accent-amber-400 cursor-pointer ${boardMode ? "h-3" : "h-2"}`}
        />

        <button
          type="button"
          onClick={() => applyValue(value + step)}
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
};

interface SmartVec3ControlProps {
  labelTex: string;
  subLabel?: string;
  value: [number, number, number];
  onChange: (next: [number, number, number]) => void;
  sliderMin?: number;
  sliderMax?: number;
  step?: number;
  highlighted?: boolean;
  boardMode?: boolean;
}

/**
 * Shared E-Lab 3D Vector/Point control with direct unlimited coordinate entry (supports 1/2, -12, sqrt(2), etc.) + TBI steppers.
 */
export const SmartVec3Control: React.FC<SmartVec3ControlProps> = ({
  labelTex,
  subLabel,
  value,
  onChange,
  sliderMin = -5,
  sliderMax = 5,
  step = 0.5,
  highlighted = false,
  boardMode = false,
}) => {
  const [drafts, setDrafts] = useState<[string, string, string]>(() => [
    formatInputValue(value[0]),
    formatInputValue(value[1]),
    formatInputValue(value[2]),
  ]);

  useEffect(() => {
    setDrafts([
      formatInputValue(value[0]),
      formatInputValue(value[1]),
      formatInputValue(value[2]),
    ]);
  }, [value]);

  const axes: Array<{ idx: 0 | 1 | 2; axis: string; color: string }> = [
    { idx: 0, axis: "x", color: "text-red-400" },
    { idx: 1, axis: "y", color: "text-emerald-400" },
    { idx: 2, axis: "z", color: "text-blue-400" },
  ];

  const updateAxis = (idx: 0 | 1 | 2, nextVal: number) => {
    if (!Number.isFinite(nextVal)) return;
    const next: [number, number, number] = [...value];
    next[idx] = Math.round(nextVal * 1000) / 1000;
    onChange(next);
  };

  const commitAxis = (idx: 0 | 1 | 2) => {
    const parsed = parseScalarExpression(drafts[idx]);
    if (parsed !== null) {
      updateAxis(idx, parsed);
    } else {
      const reset: [string, string, string] = [...drafts];
      reset[idx] = formatInputValue(value[idx]);
      setDrafts(reset);
    }
  };

  return (
    <div
      className={`rounded-xl border space-y-2 transition-colors ${
        boardMode ? "p-3" : "p-2.5"
      } ${
        highlighted
          ? "border-cyan-400/65 bg-cyan-950/30"
          : "border-white/12 bg-slate-900/75"
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-slate-100">
        <span
          className={`font-semibold flex items-center gap-1.5 ${
            boardMode ? "text-sm" : "text-xs"
          }`}
        >
          <MathFormula tex={labelTex} />
          {subLabel && (
            <span className="text-[11px] font-normal text-slate-400">{subLabel}</span>
          )}
        </span>
        <span className="text-[10px] text-slate-400">Libre (ex: 12, 1/2)</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {axes.map(({ idx, axis, color }) => {
          const v = value[idx];
          const dynMin = v < sliderMin ? Math.floor(v - 5) : sliderMin;
          const dynMax = v > sliderMax ? Math.ceil(v + 5) : sliderMax;
          return (
            <div key={axis} className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className={`font-bold ${color} ${boardMode ? "text-xs" : "text-[11px]"}`}>
                  <MathFormula tex={axis} />
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={drafts[idx]}
                  onChange={(e) => {
                    const nextDrafts: [string, string, string] = [...drafts];
                    nextDrafts[idx] = e.target.value;
                    setDrafts(nextDrafts);
                  }}
                  onBlur={() => commitAxis(idx)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitAxis(idx);
                    }
                  }}
                  className={`w-14 rounded-md border border-white/20 bg-slate-950/90 px-1.5 text-right font-mono font-bold text-cyan-200 focus:outline-none focus:ring-1 focus:ring-sky-400 ${
                    boardMode ? "h-8 text-xs" : "h-6 text-[11px]"
                  }`}
                />
              </div>

              <input
                type="range"
                min={dynMin}
                max={dynMax}
                step={step}
                value={Math.max(dynMin, Math.min(dynMax, v))}
                onChange={(e) => updateAxis(idx, parseFloat(e.target.value))}
                className={`w-full accent-cyan-400 cursor-pointer ${boardMode ? "h-3" : "h-1.5"}`}
              />

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => updateAxis(idx, v - step)}
                  className={`flex-1 inline-flex items-center justify-center rounded-lg border border-white/15 bg-slate-800/90 text-slate-200 hover:bg-slate-700 active:scale-95 ${
                    boardMode ? "h-9" : "h-7"
                  }`}
                  aria-label={`Diminuer ${axis}`}
                >
                  <Minus className={boardMode ? "h-4 w-4" : "h-3 w-3"} />
                </button>
                <button
                  type="button"
                  onClick={() => updateAxis(idx, v + step)}
                  className={`flex-1 inline-flex items-center justify-center rounded-lg border border-white/15 bg-slate-800/90 text-slate-200 hover:bg-slate-700 active:scale-95 ${
                    boardMode ? "h-9" : "h-7"
                  }`}
                  aria-label={`Augmenter ${axis}`}
                >
                  <Plus className={boardMode ? "h-4 w-4" : "h-3 w-3"} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
