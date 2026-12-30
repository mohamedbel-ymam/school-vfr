import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Target,
} from "lucide-react";
import { useLabStore } from "../../store/useLabStore";

const TONE_STYLES = {
  info: {
    border: "border-sky-400/40",
    bg: "bg-slate-950/85",
    badge: "text-sky-300",
    icon: Sparkles,
    avatarStroke: "#38bdf8",
  },
  challenge: {
    border: "border-violet-400/45",
    bg: "bg-slate-950/85",
    badge: "text-violet-300",
    icon: Target,
    avatarStroke: "#a855f7",
  },
  warning: {
    border: "border-amber-400/60",
    bg: "bg-amber-950/85",
    badge: "text-amber-300",
    icon: AlertTriangle,
    avatarStroke: "#f59e0b",
  },
  success: {
    border: "border-emerald-400/60",
    bg: "bg-emerald-950/85",
    badge: "text-emerald-300",
    icon: CheckCircle2,
    avatarStroke: "#34d399",
  },
} as const;

export const MentorDialog: React.FC = () => {
  const mentor = useLabStore((s) => s.mentor);
  const [collapsed, setCollapsed] = useState(false);

  const style = TONE_STYLES[mentor.tone];
  const ToneIcon = style.icon;

  return (
    <div
      className={`pointer-events-auto max-w-sm rounded-2xl border ${style.border} ${style.bg} text-slate-100 shadow-2xl backdrop-blur-md transition-all`}
    >
      <div className="flex items-start gap-3 p-3">
        {/* Minimalist Geometric Holographic Avatar — Dr. Khawarizmi */}
        <div className="relative h-10 w-10 shrink-0 rounded-xl bg-slate-900/90 border border-white/10 flex items-center justify-center overflow-hidden">
          <svg
            viewBox="0 0 40 40"
            className="h-8 w-8"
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
            <line
              x1="20"
              y1="4"
              x2="20"
              y2="10"
              stroke={style.avatarStroke}
              strokeWidth="1"
              strokeOpacity="0.5"
            />
            <line
              x1="20"
              y1="30"
              x2="20"
              y2="36"
              stroke={style.avatarStroke}
              strokeWidth="1"
              strokeOpacity="0.5"
            />
          </svg>
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className={`flex items-center gap-1.5 text-[11px] font-bold ${style.badge}`}>
              <ToneIcon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{mentor.title}</span>
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="rounded-md p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
              title={collapsed ? "Déplier le mentor" : "Réduire le mentor"}
            >
              {collapsed ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {!collapsed && (
            <>
              <p className="text-[11px] leading-relaxed text-slate-200">
                {mentor.body}
              </p>
              {mentor.formula && (
                <div className="mt-1.5 rounded-lg border border-white/10 bg-black/40 px-2 py-1 font-mono text-[10px] font-semibold text-cyan-200">
                  {mentor.formula}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
