import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Target,
} from "lucide-react";
import { useAnalysisStore } from "../../store/useAnalysisStore";
import { MathFormula } from "../../../spatial3d/components/common/MathFormula";

const TONE_STYLES = {
  info: {
    border: "border-sky-400/45",
    bg: "bg-slate-950/90",
    badge: "text-sky-300",
    icon: Sparkles,
    stroke: "#38bdf8",
  },
  challenge: {
    border: "border-violet-400/50",
    bg: "bg-slate-950/90",
    badge: "text-violet-300",
    icon: Target,
    stroke: "#a855f7",
  },
  warning: {
    border: "border-amber-400/65",
    bg: "bg-amber-950/90",
    badge: "text-amber-300",
    icon: AlertTriangle,
    stroke: "#f59e0b",
  },
  success: {
    border: "border-emerald-400/65",
    bg: "bg-emerald-950/90",
    badge: "text-emerald-300",
    icon: CheckCircle2,
    stroke: "#34d399",
  },
} as const;

export const DrEulerDialog: React.FC = () => {
  const euler = useAnalysisStore((s) => s.euler);
  const boardMode = useAnalysisStore((s) => s.boardMode);
  const [collapsed, setCollapsed] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    if (euler.tone === "warning" || euler.tone === "success") {
      setCollapsed(false);
    }
  }, [euler.id, euler.tone]);

  const style = TONE_STYLES[euler.tone];
  const ToneIcon = style.icon;

  return (
    <div
      className={`pointer-events-auto rounded-2xl border ${style.border} ${style.bg} text-slate-100 shadow-2xl backdrop-blur-md transition-all ${
        boardMode ? "max-w-xl" : "max-w-[calc(100vw-2rem)] sm:max-w-sm"
      }`}
    >
      <div className={`flex items-start gap-2.5 sm:gap-3 ${boardMode ? "p-4" : "p-2.5 sm:p-3"}`}>
        {/* Minimalist Holographic Geometric Avatar — Dr. Euler */}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className={`relative shrink-0 rounded-xl bg-slate-900/90 border border-white/15 flex items-center justify-center ${
            boardMode ? "h-12 w-12" : "h-9 w-9 sm:h-10 sm:w-10"
          }`}
          title="Dr. Euler"
        >
          <svg
            viewBox="0 0 40 40"
            className={boardMode ? "h-9 w-9" : "h-7 w-7 sm:h-8 sm:w-8"}
            fill="none"
            aria-hidden="true"
          >
            <circle cx="20" cy="20" r="15" stroke={style.stroke} strokeWidth="1.5" strokeDasharray="4 2" />
            <path
              d="M11 26 C15 26, 17 14, 29 12"
              stroke={style.stroke}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="20" cy="19" r="2.6" fill={style.stroke} />
          </svg>
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className={`flex items-center gap-1.5 font-bold ${style.badge} ${boardMode ? "text-sm" : "text-[11px]"}`}>
              <ToneIcon className={boardMode ? "h-4 w-4 shrink-0" : "h-3.5 w-3.5 shrink-0"} />
              <span className="truncate">{euler.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className={`rounded-lg text-slate-300 hover:bg-white/10 hover:text-white ${boardMode ? "p-2" : "p-1"}`}
              title={collapsed ? "Déplier Dr. Euler" : "Réduire Dr. Euler"}
            >
              {collapsed ? (
                <ChevronDown className={boardMode ? "h-5 w-5" : "h-3.5 w-3.5"} />
              ) : (
                <ChevronUp className={boardMode ? "h-5 w-5" : "h-3.5 w-3.5"} />
              )}
            </button>
          </div>

          {!collapsed && (
            <>
              <p className={`leading-relaxed text-slate-200 ${boardMode ? "text-sm sm:text-base" : "text-[11px] sm:text-xs"}`}>
                {euler.body}
              </p>
              {euler.formula && (
                <div
                  className={`mt-1.5 overflow-x-auto rounded-xl border border-white/15 bg-black/45 text-cyan-200 ${
                    boardMode ? "px-3 py-2 text-sm sm:text-base" : "px-2.5 py-1.5 text-xs"
                  }`}
                >
                  <MathFormula tex={euler.formula} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
