import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Brain,
  Clock,
  Eye,
  EyeOff,
  Lightbulb,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { Button } from "../../../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../ui/card";

function formatClock(totalSeconds) {
  const s = Math.max(0, Number(totalSeconds) || 0);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

const MEDALS = ["🥇", "🥈", "🥉"];

/**
 * Onglet 1 — Échauffement Logique (5 min) + Mode Projecteur Plein Écran haute lisibilité.
 */
export default function RiddleProjectorTab({
  session,
  podium,
  eligibleCount,
  riddleSeconds,
  riddleRunning,
  onToggleRun,
  onResetTimer,
}) {
  const [projectorMode, setProjectorMode] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  const riddle = session?.logic_riddle || null;
  const totalSec = Number(riddle?.duration_seconds || 300);
  const progress = Math.min(100, Math.max(0, Math.round(((totalSec - riddleSeconds) / Math.max(1, totalSec)) * 100)));

  const enterProjector = () => {
    setProjectorMode(true);
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {}
  };

  const exitProjector = () => {
    setProjectorMode(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    } catch {}
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setProjectorMode(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape" && projectorMode) {
        setProjectorMode(false);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [projectorMode]);

  /* ==================== PROJECTOR FULLSCREEN THEME ==================== */
  if (projectorMode) {
    return (
      <div className="fixed inset-0 z-[60] flex flex-col bg-[#060913] text-white p-6 sm:p-10 overflow-y-auto">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
          <div className="flex items-center gap-4">
            <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30">
              <Brain className="h-7 w-7 text-white" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-bold uppercase tracking-widest text-indigo-300">
                Échauffement Logique (5 min) · {session.title}
              </div>
              <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
                {riddle?.title || "Énigme logique du jour"}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`rounded-2xl border-2 px-6 py-3 font-mono text-4xl sm:text-5xl font-black tracking-wider shadow-lg ${
                riddleSeconds === 0
                  ? "border-red-500 bg-red-950/80 text-red-300 animate-pulse"
                  : riddleSeconds <= 60
                  ? "border-amber-400 bg-amber-950/60 text-amber-300"
                  : "border-indigo-400/70 bg-indigo-950/60 text-indigo-100"
              }`}
            >
              {formatClock(riddleSeconds)}
            </div>

            <Button
              type="button"
              size="lg"
              onClick={onToggleRun}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
            >
              {riddleRunning ? <Pause className="mr-1.5 h-5 w-5" /> : <Play className="mr-1.5 h-5 w-5" />}
              {riddleRunning ? "Pause" : "Lancer"}
            </Button>

            <Button
              type="button"
              size="lg"
              variant="secondary"
              onClick={onResetTimer}
              className="rounded-xl"
              title="Réinitialiser 5:00"
            >
              <RotateCcw className="h-5 w-5" />
            </Button>

            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={exitProjector}
              className="rounded-xl border-white/20 bg-white/5 text-white hover:bg-white/15"
            >
              <Minimize2 className="mr-1.5 h-5 w-5" />
              Quitter
            </Button>
          </div>
        </div>

        {/* High-visibility progress bar */}
        <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              riddleSeconds <= 60 ? "bg-amber-400" : "bg-gradient-to-r from-indigo-500 to-cyan-400"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Main 2-column classroom layout */}
        <div className="mt-8 grid flex-1 grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Giant Riddle Statement */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-3xl border border-white/15 bg-white/[0.04] p-8 sm:p-11 shadow-2xl space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/15 px-4 py-1.5 text-base font-extrabold text-amber-300">
                <Trophy className="h-5 w-5" /> +{riddle?.xp_reward || 30} XP pour la bonne réponse !
              </div>

              <p className="text-2xl sm:text-4xl leading-snug font-semibold text-slate-50">
                {riddle?.question || riddle?.prompt || "Aucune énigme configurée pour cette séance."}
              </p>

              <div className="flex flex-wrap gap-3 pt-4">
                {(riddle?.hint || (riddle?.hints || []).length > 0) && (
                  <Button
                    type="button"
                    size="lg"
                    variant="secondary"
                    onClick={() => setShowHint((v) => !v)}
                    className="rounded-xl text-base"
                  >
                    <Lightbulb className="mr-2 h-5 w-5 text-amber-500" />
                    {showHint ? "Masquer l'indice" : "Afficher l'indice"}
                  </Button>
                )}

                <Button
                  type="button"
                  size="lg"
                  variant="secondary"
                  onClick={() => setShowAnswer((v) => !v)}
                  className="rounded-xl text-base"
                >
                  {showAnswer ? <EyeOff className="mr-2 h-5 w-5" /> : <Eye className="mr-2 h-5 w-5" />}
                  {showAnswer ? "Masquer la solution" : "Révéler la solution"}
                </Button>
              </div>

              <AnimatePresence>
                {showHint && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="rounded-2xl border border-amber-400/40 bg-amber-500/15 p-5 text-xl text-amber-200"
                  >
                    <strong>Indice :</strong> {riddle?.hint || riddle?.hints?.[0]}
                  </motion.div>
                )}
              </AnimatePresence>

              <AnimatePresence>
                {showAnswer && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="rounded-2xl border border-emerald-400/50 bg-emerald-500/15 p-6 space-y-2"
                  >
                    <div className="text-2xl font-black text-emerald-300">
                      Réponse : {(riddle?.accepted_answers || [])[0] || "—"}
                    </div>
                    {riddle?.explanation && (
                      <p className="text-lg text-emerald-100 leading-relaxed">{riddle.explanation}</p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Live Animated Top 3 Podium */}
          <div className="lg:col-span-4 rounded-3xl border border-white/15 bg-white/[0.04] p-6 sm:p-7 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-2xl font-black flex items-center gap-2.5">
                <Trophy className="h-7 w-7 text-amber-400" />
                Podium Top 3
              </h2>
              <span className="rounded-full bg-indigo-500/25 px-3.5 py-1 text-sm font-extrabold text-indigo-200">
                {podium.solved_count} / {eligibleCount}
              </span>
            </div>

            {podium.top3.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/15 p-10 text-center text-slate-400 text-lg">
                En attente du premier élève...
              </div>
            ) : (
              <div className="space-y-3.5">
                {podium.top3.map((entry, idx) => (
                  <motion.div
                    key={entry.student_id}
                    initial={{ opacity: 0, scale: 0.9, x: 16 }}
                    animate={{ opacity: 1, scale: 1, x: 0 }}
                    className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-4 ${
                      idx === 0
                        ? "border-amber-400 bg-amber-400/15 shadow-lg shadow-amber-500/10"
                        : idx === 1
                        ? "border-slate-300/60 bg-slate-300/10"
                        : "border-orange-400/60 bg-orange-400/10"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-4xl">{MEDALS[idx] || `#${entry.rank}`}</span>
                      <div className="min-w-0">
                        <div className="truncate text-xl font-black">{entry.student_name}</div>
                        <div className="text-xs text-slate-300/80">
                          {entry.group_name || "Informatique"} · {entry.solved_time}
                        </div>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-xl bg-emerald-500/25 px-3 py-1.5 text-sm font-black text-emerald-300">
                      +{entry.xp_awarded} XP
                    </span>
                  </motion.div>
                ))}
              </div>
            )}

            <p className="text-xs text-slate-400 text-center pt-1">
              Mise à jour en direct toutes les 4s · Réponse depuis l’Espace Pratique élève
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== STANDARD COCKPIT RIDDLE VIEW ==================== */
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <Card className="lg:col-span-7 rounded-3xl border-border/80 shadow-sm">
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 pb-3">
          <div>
            <CardTitle className="text-base font-extrabold flex items-center gap-2">
              <Brain className="h-5 w-5 text-indigo-500" />
              {riddle?.title || "Énigme logique du jour"}
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Échauffement sans code · +{riddle?.xp_reward || 30} XP automatiques à la bonne réponse.
            </CardDescription>
          </div>

          <Button
            type="button"
            size="sm"
            onClick={enterProjector}
            className="rounded-xl bg-slate-900 hover:bg-slate-800 text-white dark:bg-indigo-600 dark:hover:bg-indigo-500 font-bold shadow-sm"
          >
            <Maximize2 className="mr-1.5 h-4 w-4" />
            Plein écran Projecteur
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Visual 5:00 Chrono */}
          <div className="rounded-2xl border border-border bg-muted/35 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Clock className={`h-5 w-5 ${riddleSeconds <= 60 ? "text-amber-500" : "text-indigo-500"}`} />
                <span className="font-mono text-2xl font-black tracking-tight">
                  {formatClock(riddleSeconds)}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant={riddleRunning ? "secondary" : "default"}
                  onClick={onToggleRun}
                  className="rounded-xl"
                >
                  {riddleRunning ? <Pause className="mr-1.5 h-3.5 w-3.5" /> : <Play className="mr-1.5 h-3.5 w-3.5" />}
                  {riddleRunning ? "Pause" : "Lancer 5:00"}
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={onResetTimer} className="rounded-xl">
                  <RotateCcw className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>

            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  riddleSeconds <= 60 ? "bg-amber-500" : "bg-indigo-600"
                }`}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border/80 bg-background p-4 text-sm sm:text-base leading-relaxed">
            {riddle?.question || riddle?.prompt || "Aucune énigme configurée pour cette séance."}
          </div>

          {(riddle?.hint || (riddle?.hints || []).length > 0) && (
            <div className="rounded-2xl border border-amber-300/70 bg-amber-50/70 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/35 dark:text-amber-200">
              <strong>Indice :</strong> {riddle?.hint || riddle?.hints?.[0]}
            </div>
          )}

          <div className="rounded-2xl border border-emerald-300/70 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-200 space-y-1">
            <div>
              <strong>Réponses acceptées (privé prof) :</strong>{" "}
              <span className="font-mono font-bold">
                {(riddle?.accepted_answers || []).join(" · ") || "—"}
              </span>
            </div>
            {riddle?.explanation && (
              <div>
                <strong>Explication :</strong> {riddle.explanation}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Live Podium Card */}
      <Card className="lg:col-span-5 rounded-3xl border-border/80 shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base font-extrabold flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-500" />
              Podium en direct
            </span>
            <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
              {podium.solved_count} / {eligibleCount}
            </span>
          </CardTitle>
          <CardDescription className="text-xs">
            Classement en temps réel par vitesse de résolution.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-2.5 max-h-[500px] overflow-y-auto">
          {podium.all_solvers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
              En attente de la première bonne réponse. Assurez-vous que la séance est 🔓 Ouverte !
            </div>
          ) : (
            podium.all_solvers.map((entry, idx) => (
              <div
                key={entry.student_id}
                className={`flex items-center justify-between gap-2.5 rounded-2xl border p-3 ${
                  idx < 3
                    ? "border-amber-300/80 bg-amber-50/60 dark:border-amber-800 dark:bg-amber-950/25"
                    : "border-border/70 bg-background"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 text-center text-lg font-black">
                    {MEDALS[idx] || `#${entry.rank}`}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-xs sm:text-sm font-bold">{entry.student_name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {entry.group_name || "Informatique"} · {entry.solved_time}
                    </div>
                  </div>
                </div>
                <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-black text-emerald-700 dark:text-emerald-300">
                  +{entry.xp_awarded} XP
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
