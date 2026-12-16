import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
} from "lucide-react";
import { Button } from "../../../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../ui/card";
import SimpleMarkdownBlock, { VsCodeBlock } from "../../SimpleMarkdownBlock";

function formatClock(totalSeconds) {
  const s = Math.max(0, Number(totalSeconds) || 0);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function parseStepRangeMinutes(timeStr) {
  if (!timeStr) return null;
  const parts = String(timeStr).split("-").map((x) => x.trim());
  if (parts.length !== 2) return null;
  const toSec = (val) => {
    if (val.includes(":")) {
      const [hOrM, mOrS] = val.split(":").map(Number);
      if (!Number.isNaN(hOrM) && !Number.isNaN(mOrS)) {
        return (hOrM * 60 + mOrS) * 60;
      }
    }
    const n = Number(val);
    return Number.isNaN(n) ? null : n * 60;
  };
  const start = toSec(parts[0]);
  const end = toSec(parts[1]);
  return start !== null && end !== null ? [start, end] : null;
}

/**
 * Onglet 2 — Support Prof Privé (15 min) :
 * - Checklist interactive des étapes chronométrées (cochables en classe)
 * - Mini-chrono 15:00 avec progression visuelle
 * - Bloc de code démo VS Code Dark+ copiable en 1 clic
 * - Encart rouge "Pièges à éviter"
 */
export default function TeacherGuide15mTab({
  session,
  guideTotalSec,
  guideSeconds,
  guideRunning,
  onToggleRun,
  onResetTimer,
}) {
  const guide = session?.teacher_guide || null;
  const steps = Array.isArray(guide?.steps) ? guide.steps : [];
  const pitfalls = Array.isArray(guide?.common_pitfalls) ? guide.common_pitfalls : [];
  const demoCode = guide?.live_demo_code || guide?.live_code_example || "";
  const lang = session?.track?.language === "html_css" ? "html" : "python";

  const storageKey = `academy_guide_checked_${session?.id}`;
  const [checkedSteps, setCheckedSteps] = useState({});

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      setCheckedSteps(raw ? JSON.parse(raw) : {});
    } catch {
      setCheckedSteps({});
    }
  }, [storageKey]);

  const toggleStep = (idx) => {
    setCheckedSteps((prev) => {
      const next = { ...prev, [idx]: !prev[idx] };
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const completedCount = steps.filter((_, i) => Boolean(checkedSteps[i])).length;
  const elapsedSec = Math.max(0, guideTotalSec - guideSeconds);
  const progress = Math.min(100, Math.max(0, Math.round((elapsedSec / Math.max(1, guideTotalSec)) * 100)));

  return (
    <div className="space-y-5">
      {/* Private Banner + Mini 15-min Chrono */}
      <div className="rounded-3xl border border-amber-300/80 bg-gradient-to-r from-amber-50/90 via-card to-orange-50/70 p-4 sm:p-5 shadow-xs dark:border-amber-800/80 dark:from-amber-950/35 dark:via-card dark:to-orange-950/25 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-amber-950 dark:text-amber-200">
                Support Prof Privé ({guide?.duration_minutes || 15} min chrono)
              </div>
              <div className="text-xs text-muted-foreground">
                Invisible côté élève · Cochez chaque étape au fil de votre explication.
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 font-mono text-xl font-black ${
                guideSeconds === 0
                  ? "border-red-500 bg-red-500/15 text-red-600 animate-pulse"
                  : guideSeconds <= 180
                  ? "border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "border-border bg-background text-foreground"
              }`}
            >
              <Clock className="h-4 w-4 opacity-70" />
              {formatClock(guideSeconds)}
            </div>

            <Button type="button" size="sm" onClick={onToggleRun} className="rounded-xl">
              {guideRunning ? <Pause className="mr-1.5 h-3.5 w-3.5" /> : <Play className="mr-1.5 h-3.5 w-3.5" />}
              {guideRunning ? "Pause" : "Lancer 15:00"}
            </Button>

            <Button type="button" size="sm" variant="outline" onClick={onResetTimer} className="rounded-xl">
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-amber-950/10 dark:bg-white/10">
          <div
            className={`h-full rounded-full transition-all duration-500 ${
              guideSeconds <= 180 ? "bg-red-500" : "bg-amber-500"
            }`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Interactive Timed Checklist + Red Pitfalls Card */}
        <div className="lg:col-span-7 space-y-4">
          {steps.length > 0 ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-muted-foreground px-1">
                <span>CHECKLIST DE COURS ({completedCount}/{steps.length} FAITES)</span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setCheckedSteps({});
                      try {
                        sessionStorage.removeItem(storageKey);
                      } catch {}
                    }}
                    className="text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Tout décocher
                  </button>
                )}
              </div>

              {steps.map((step, idx) => {
                const isDone = Boolean(checkedSteps[idx]);
                const range = parseStepRangeMinutes(step.time || step.minute);
                const isActiveNow =
                  guideRunning && !isDone && range && elapsedSec >= range[0] && elapsedSec < range[1];

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => toggleStep(idx)}
                    className={`w-full rounded-2xl border p-4 text-left transition-all ${
                      isDone
                        ? "border-emerald-300/70 bg-emerald-50/40 opacity-75 dark:border-emerald-800/60 dark:bg-emerald-950/20"
                        : isActiveNow
                        ? "border-amber-500 bg-amber-50/70 shadow-sm ring-2 ring-amber-400/35 dark:bg-amber-950/35"
                        : "border-border/80 bg-card hover:border-indigo-300"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 shrink-0">
                        {isDone ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle
                            className={`h-5 w-5 ${
                              isActiveNow ? "text-amber-600" : "text-muted-foreground/50"
                            }`}
                          />
                        )}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`text-sm font-extrabold ${
                              isDone ? "line-through text-muted-foreground" : "text-foreground"
                            }`}
                          >
                            {step.phase || step.title}
                          </span>
                          <span
                            className={`rounded-lg px-2 py-0.5 font-mono text-xs font-bold ${
                              isActiveNow
                                ? "bg-amber-500 text-white"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {step.time || step.minute}
                          </span>
                        </div>

                        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                          {step.notes}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : guide?.markdown ? (
            <Card className="rounded-3xl">
              <CardContent className="p-5">
                <SimpleMarkdownBlock content={guide.markdown} />
              </CardContent>
            </Card>
          ) : (
            <Card className="rounded-3xl border-dashed">
              <CardContent className="p-8 text-center text-xs text-muted-foreground">
                Aucun guide chronométré renseigné pour cette séance.
              </CardContent>
            </Card>
          )}

          {/* Prominent Red "Pièges à éviter" Callout */}
          {pitfalls.length > 0 && (
            <div className="rounded-3xl border-2 border-red-300/80 bg-red-50/75 p-5 shadow-xs dark:border-red-900/80 dark:bg-red-950/35 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-red-700 dark:text-red-300">
                <AlertTriangle className="h-5 w-5 shrink-0" />
                <span>Pièges à éviter (à signaler avant la pratique)</span>
              </div>
              <ul className="space-y-1.5 pl-4 text-xs sm:text-sm text-red-900/90 dark:text-red-200/90">
                {pitfalls.map((p, idx) => (
                  <li
                    key={idx}
                    className="relative pl-2 before:absolute before:-left-2.5 before:top-2 before:h-1.5 before:w-1.5 before:rounded-full before:bg-red-500"
                  >
                    {p}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Right: VS Code Dark+ Live Demo Code */}
        <div className="lg:col-span-5">
          <Card className="rounded-3xl border-border/80 shadow-sm">
            <CardHeader className="pb-1">
              <CardTitle className="text-sm font-extrabold">Exemple à coder en direct (VS Code)</CardTitle>
              <CardDescription className="text-xs">
                Copiez en 1 clic pour projeter ou comparer rapidement pendant la démo.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-1">
              {demoCode ? (
                <VsCodeBlock code={demoCode} lang={lang} />
              ) : (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Aucun exemple de code enregistré.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
