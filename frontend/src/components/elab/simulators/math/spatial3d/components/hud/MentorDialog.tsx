import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Target,
} from "lucide-react";
import { useLabStore } from "../../store/useLabStore";
import { MathFormula } from "../common/MathFormula";

const TONE_STYLES = {
  info: {
    border: "border-sky-400/45",
    bg: "bg-slate-950/90",
    badge: "text-sky-300",
    icon: Sparkles,
    avatarStroke: "#38bdf8",
  },
  challenge: {
    border: "border-violet-400/50",
    bg: "bg-slate-950/90",
    badge: "text-violet-300",
    icon: Target,
    avatarStroke: "#a855f7",
  },
  warning: {
    border: "border-amber-400/65",
    bg: "bg-amber-950/90",
    badge: "text-amber-300",
    icon: AlertTriangle,
    avatarStroke: "#f59e0b",
  },
  success: {
    border: "border-emerald-400/65",
    bg: "bg-emerald-950/90",
    badge: "text-emerald-300",
    icon: CheckCircle2,
    avatarStroke: "#34d399",
  },
} as const;

export const MentorDialog: React.FC = () => {
  const mentor = useLabStore((s) => s.mentor);
  const boardMode = useLabStore((s) => s.boardMode);
  const [collapsed, setCollapsed] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );

  // Auto-expand when an important warning/success arrives so students never miss feedback
  useEffect(() => {
    if (mentor.tone === "warning" || mentor.tone === "success") {
      setCollapsed(false);
    }
  }, [mentor.id, mentor.tone]);

  const style = TONE_STYLES[mentor.tone];
  const ToneIcon = style.icon;

  return (
    <div
      className={`pointer-events-auto rounded-2xl border ${style.border} ${style.bg} text-slate-100 shadow-2xl backdrop-blur-md transition-all ${
        boardMode
          ? "max-w-xl"
          : "max-w-[calc(100vw-2rem)] sm:max-w-sm"
      }`}
    >
      <div className={`flex items-start gap-2.5 sm:gap-3 ${boardMode ? "p-4" : "p-2.5 sm:p-3"}`}>
        {/* Minimalist Geometric Holographic Avatar — Dr. Khawarizmi */}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className={`relative shrink-0 rounded-xl bg-slate-900/90 border border-white/15 flex items-center justify-center overflow-hidden ${
            boardMode ? "h-12 w-12" : "h-9 w-9 sm:h-10 sm:w-10"
          }`}
          title="Dr. Khawarizmi"
        >
          <svg
            viewBox="0 0 40 40"
            className={boardMode ? "h-9 w-9" : "h-7 w-7 sm:h-8 sm:w-8"}
            fill="none"
            aria-hidden="true"
          >
            <polygon
              points="20,4 35,13 35,27 20,36 5,27 5,13"
              stroke={style.avatarStroke}
              strokeWidth="1.6"
              fill={`${style.avatarStroke}18`}
            />
            <polygon
              points="20,10 29,15 29,25 20,30 11,25 11,15"
              stroke={style.avatarStroke}
              strokeWidth="1.1"
              strokeOpacity="0.65"
            />
            <circle cx="20" cy="20" r="3" fill={style.avatarStroke} />
          </svg>
        </button>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div
              className={`flex items-center gap-1.5 font-bold ${style.badge} ${
                boardMode ? "text-sm" : "text-[11px]"
              }`}
            >
              <ToneIcon className={boardMode ? "h-4 w-4 shrink-0" : "h-3.5 w-3.5 shrink-0"} />
              <span className="truncate">{mentor.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className={`rounded-lg text-slate-300 hover:bg-white/10 hover:text-white ${
                boardMode ? "p-2" : "p-1"
              }`}
              title={collapsed ? "Afficher le conseil" : "Réduire le conseil"}
            >
              {collapsed ? (
                <ChevronUp className={boardMode ? "h-5 w-5" : "h-3.5 w-3.5"} />
              ) : (
                <ChevronDown className={boardMode ? "h-5 w-5" : "h-3.5 w-3.5"} />
              )}
            </button>
          </div>

          {!collapsed && (
            <>
              <p
                className={`leading-relaxed text-slate-200 ${
                  boardMode ? "text-sm sm:text-base" : "text-[11px] sm:text-xs"
                }`}
              >
                {mentor.body}
              </p>
              {mentor.formula && (
                <div
                  className={`mt-1.5 overflow-x-auto rounded-xl border border-white/15 bg-black/45 text-cyan-200 ${
                    boardMode ? "px-3 py-2 text-sm sm:text-base" : "px-2.5 py-1.5 text-xs"
                  }`}
                >
                  <MathFormula tex={mentor.formula} />
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
