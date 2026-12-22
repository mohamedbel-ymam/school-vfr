import React from "react";
import { motion } from "framer-motion";
import { Award, Brain, CheckCircle2, Sparkles, Trophy } from "lucide-react";

/**
 * Persistent gamified header for the Student Academy ("Plateforme de Code Gamifiée").
 * Always displays current Level, animated XP progress bar, total XP badge, and achievements.
 */
export default function StudentXpHeader({
  levelStats,
  validatedQuests = 0,
  solvedRiddles = 0,
  compact = false,
}) {
  const stats = levelStats || {
    xp_points: 0,
    level: 1,
    level_title: "Apprenti Codeur",
    current_level_xp: 0,
    next_level_xp: 150,
    progress_percent: 0,
  };

  const pct = Math.min(100, Math.max(0, Number(stats.progress_percent) || 0));
  const isNegative = Boolean(stats.is_negative) || Number(stats.xp_points || 0) < 0;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white shadow-xl ${
        isNegative ? "border-red-500/45" : "border-indigo-500/25"
      } ${compact ? "p-4 sm:p-5" : "p-5 sm:p-6"}`}
    >
      {/* Ambient decorative glow */}
      <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-indigo-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-14 left-1/3 h-40 w-40 rounded-full bg-amber-400/15 blur-3xl" />

      <div className="relative flex flex-wrap items-center justify-between gap-4">
        {/* Level Crest & Title */}
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-400/25 to-indigo-500/30 shadow-inner">
            <Award className="h-7 w-7 text-amber-300" />
            <span className="absolute -bottom-1.5 -right-1.5 rounded-lg border border-slate-900 bg-amber-400 px-1.5 py-0.5 text-[10px] font-black text-slate-950 shadow">
              N{stats.level}
            </span>
          </div>

          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
              <Sparkles className="h-3 w-3 text-amber-300" />
              Académie Pratique · Niveau {stats.level}
            </div>
            <h1 className="truncate text-lg sm:text-xl font-extrabold tracking-tight">
              {stats.level_title}
            </h1>
          </div>
        </div>

        {/* Stat Badges */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div
            className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2 backdrop-blur-xs ${
              isNegative
                ? "border-red-400/60 bg-red-500/25"
                : "border-amber-400/35 bg-amber-400/15"
            }`}
          >
            <Trophy className={`h-4 w-4 ${isNegative ? "text-red-300" : "text-amber-300"}`} />
            <div>
              <div
                className={`text-sm sm:text-base font-black leading-none ${
                  isNegative ? "text-red-200" : "text-amber-200"
                }`}
              >
                {stats.xp_points} XP
              </div>
              <div
                className={`text-[10px] ${
                  isNegative ? "text-red-100/90 font-semibold" : "text-amber-100/75"
                }`}
              >
                {isNegative ? "Solde négatif (sanction)" : "Crédit XP"}
              </div>
            </div>
          </div>

          {!compact && (
            <>
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-400/10 px-3 py-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                <div>
                  <div className="text-sm font-black leading-none text-emerald-200">
                    {validatedQuests}
                  </div>
                  <div className="text-[10px] text-emerald-100/75">Quêtes</div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-2xl border border-purple-400/25 bg-purple-400/10 px-3 py-2">
                <Brain className="h-4 w-4 text-purple-300" />
                <div>
                  <div className="text-sm font-black leading-none text-purple-200">
                    {solvedRiddles}
                  </div>
                  <div className="text-[10px] text-purple-100/75">Énigmes</div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Animated XP Progress Bar */}
      <div className="relative mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-medium text-indigo-200/90">
          <span>
            {isNegative
              ? "Rattrape ton solde négatif en validant honnêtement tes quêtes !"
              : stats.next_level_xp
              ? `Prochain palier : Niveau ${stats.level + 1}`
              : "Rang maximal atteint !"}
          </span>
          <span className={`font-bold ${isNegative ? "text-red-300" : "text-amber-200"}`}>
            {isNegative
              ? `${stats.xp_points} XP (à remonter vers 0)`
              : stats.next_level_xp
              ? `${stats.xp_points} / ${stats.next_level_xp} XP (${pct}%)`
              : `${stats.xp_points} XP · MAX`}
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/15 p-0.5">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.7, ease: "easeOut" }}
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 shadow-[0_0_12px_rgba(251,191,36,0.65)]"
          />
        </div>
      </div>
    </div>
  );
}
