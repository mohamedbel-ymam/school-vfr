import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Gamepad2,
  Lock,
  Unlock,
  Trophy,
  Brain,
  BookOpen,
  Flame,
  Zap,
  CheckCircle2,
  Clock,
  Send,
  Lightbulb,
  ArrowLeft,
  ShieldAlert,
  Loader2,
  Sparkles,
  AlertTriangle,
  X,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import SimpleMarkdownBlock from "./SimpleMarkdownBlock";

const TIERS = [
  {
    id: "essentiel",
    title: "Palier 1 — Quêtes Essentielles",
    subtitle: "Les bases incontournables de la séance",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    Icon: CheckCircle2,
  },
  {
    id: "avance",
    title: "Palier 2 — Quêtes Avancées",
    subtitle: "Pour aller plus loin et combiner les notions",
    badge: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    Icon: Zap,
  },
  {
    id: "boss",
    title: "Palier 3 — Défis Boss",
    subtitle: "Challenges bonus & gros gains d'XP !",
    badge: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    Icon: Flame,
  },
];

export default function StudentAcademyPage() {
  const [loading, setLoading] = useState(true);
  const [notEligibleMsg, setNotEligibleMsg] = useState(null);
  const [overview, setOverview] = useState(null);
  const [activeTrackId, setActiveTrackId] = useState("");

  // Opened unlocked session workspace
  const [sessionLoading, setSessionLoading] = useState(false);
  const [sessionData, setSessionData] = useState(null);
  const [memoOpen, setMemoOpen] = useState(false);

  // Riddle interaction
  const [riddleAnswer, setRiddleAnswer] = useState("");
  const [showRiddleHint, setShowRiddleHint] = useState(false);
  const [submittingRiddle, setSubmittingRiddle] = useState(false);
  const [riddleFeedback, setRiddleFeedback] = useState(null);

  // Task submission state (per task id)
  const [taskDrafts, setTaskDrafts] = useState({});
  const [submittingTaskId, setSubmittingTaskId] = useState(null);
  const [openHints, setOpenHints] = useState({});

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setNotEligibleMsg(null);
    try {
      const res = await academyApi.studentTracks();
      const d = res.data || {};
      setOverview(d);
      const tracks = d.tracks || [];
      if (tracks.length > 0) {
        setActiveTrackId((prev) => prev || String(tracks[0].id));
      }
    } catch (err) {
      if (err.response?.status === 403) {
        setNotEligibleMsg(
          err.response?.data?.message ||
            "L'Académie Pratique est réservée aux étudiants inscrits et validés dans l'espace informatique."
        );
      } else {
        toast.error(err.response?.data?.message || "Impossible de charger l'Académie Pratique.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openSession = async (sessionId) => {
    setSessionLoading(true);
    setRiddleAnswer("");
    setShowRiddleHint(false);
    setRiddleFeedback(null);
    setMemoOpen(false);
    try {
      const res = await academyApi.studentSession(sessionId);
      setSessionData(res.data);

      // Initialize draft inputs from existing submissions
      const drafts = {};
      (res.data?.session?.tasks || []).forEach((t) => {
        if (t.submission?.submission_text) {
          drafts[t.id] = t.submission.submission_text;
        }
      });
      setTaskDrafts(drafts);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible d'ouvrir cette séance.");
    } finally {
      setSessionLoading(false);
    }
  };

  const refreshActiveSession = async () => {
    if (!sessionData?.session?.id) return;
    try {
      const res = await academyApi.studentSession(sessionData.session.id);
      setSessionData(res.data);
      if (res.data?.level_stats) {
        setOverview((prev) => (prev ? { ...prev, level_stats: res.data.level_stats } : prev));
      }
    } catch {}
  };

  const handleRiddleSubmit = async (e) => {
    e.preventDefault();
    if (!riddleAnswer.trim() || !sessionData?.session?.id) return;

    setSubmittingRiddle(true);
    setRiddleFeedback(null);
    try {
      const res = await academyApi.studentSubmitRiddle(sessionData.session.id, riddleAnswer.trim());
      const result = res.data?.data;
      setRiddleFeedback({
        ok: Boolean(result?.is_correct),
        message: res.data?.message,
        rank: result?.rank,
        explanation: result?.explanation,
      });

      if (result?.is_correct) {
        toast.success(res.data?.message || "Bravo !");
        await refreshActiveSession();
      } else {
        toast.error(res.data?.message || "Mauvaise réponse, réessaie !");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors de l'envoi de ta réponse.");
    } finally {
      setSubmittingRiddle(false);
    }
  };

  const handleTaskSubmit = async (task) => {
    setSubmittingTaskId(task.id);
    try {
      const text = taskDrafts[task.id] ?? "";
      const res = await academyApi.studentSubmitTask(task.id, text);
      toast.success(res.data?.message || "Quête envoyée au professeur !");
      await refreshActiveSession();
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible d'envoyer cette quête.");
    } finally {
      setSubmittingTaskId(null);
    }
  };

  const levelStats = sessionData?.level_stats || overview?.level_stats || {
    xp_points: 0,
    level: 1,
    level_title: "Apprenti Codeur",
    next_level_xp: 150,
    progress_percent: 0,
  };

  const tracks = overview?.tracks || [];
  const activeTrack = useMemo(
    () => tracks.find((t) => String(t.id) === String(activeTrackId)) || tracks[0] || null,
    [tracks, activeTrackId]
  );

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        Chargement de ton Espace Pratique...
      </div>
    );
  }

  if (notEligibleMsg) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <Card className="rounded-2xl border-amber-300 dark:border-amber-800">
          <CardContent className="p-8 text-center space-y-3">
            <ShieldAlert className="mx-auto h-10 w-10 text-amber-500" />
            <h2 className="text-lg font-bold">Accès réservé à l’Espace Informatique</h2>
            <p className="text-sm text-muted-foreground">{notEligibleMsg}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ==================== ACTIVE SESSION PRACTICE VIEW ==================== */
  if (sessionData?.session) {
    const s = sessionData.session;
    const progress = sessionData.progress || { total_tasks: 0, validated_tasks: 0, earned_session_xp: 0, total_session_xp: 0 };
    const riddle = s.logic_riddle;
    const tasks = s.tasks || [];
    const sessionPct =
      progress.total_tasks > 0 ? Math.round((progress.validated_tasks / progress.total_tasks) * 100) : 0;

    return (
      <div className="p-4 sm:p-6 space-y-5 max-w-[1400px] mx-auto">
        {/* Top sticky session bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setSessionData(null);
                loadOverview();
              }}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Parcours
            </Button>
            <div>
              <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                {s.track?.title}
              </div>
              <h1 className="text-base sm:text-lg font-bold">
                #{s.order_index} — {s.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
              <Trophy className="h-4 w-4 text-amber-500" />
              <span>Niv. {levelStats.level}</span>
              <span>·</span>
              <span>{levelStats.xp_points} XP</span>
            </div>

            {s.student_memo && (
              <Button
                type="button"
                size="sm"
                variant={memoOpen ? "default" : "outline"}
                onClick={() => setMemoOpen((v) => !v)}
                className="rounded-xl"
              >
                <BookOpen className="mr-1.5 h-4 w-4" />
                {memoOpen ? "Masquer Fiche Mémo" : "Fiche Mémo"}
              </Button>
            )}
          </div>
        </div>

        {/* Session Progress Bar */}
        <div className="rounded-2xl border border-border bg-card p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span>
              Progression de la séance : {progress.validated_tasks} / {progress.total_tasks} quête(s) validée(s)
            </span>
            <span className="text-amber-600 dark:text-amber-400">
              {progress.earned_session_xp} / {progress.total_session_xp} XP gagnés
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
              style={{ width: `${sessionPct}%` }}
            />
          </div>
        </div>

        <div className={`grid grid-cols-1 gap-6 items-start ${memoOpen ? "lg:grid-cols-12" : ""}`}>
          {/* Main Column: Riddle + Tiered Quests */}
          <div className={memoOpen ? "lg:col-span-8 space-y-6" : "space-y-6"}>
            {/* 1. LOGIC RIDDLE CARD */}
            {riddle && (
              <Card
                className={`rounded-2xl border-2 ${
                  riddle.solved
                    ? "border-emerald-300 bg-emerald-50/40 dark:border-emerald-800 dark:bg-emerald-950/20"
                    : "border-indigo-300 bg-indigo-50/30 dark:border-indigo-900 dark:bg-indigo-950/20"
                }`}
              >
                <CardHeader className="pb-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Brain className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
                      Énigme Logique du jour : {riddle.title}
                    </CardTitle>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                        riddle.solved
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300"
                      }`}
                    >
                      <Trophy className="h-3.5 w-3.5" />
                      {riddle.solved ? `Résolue (+${riddle.xp_awarded} XP)` : `+${riddle.xp_reward} XP`}
                    </span>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3">
                  <p className="text-sm sm:text-base leading-relaxed text-foreground">
                    {riddle.question}
                  </p>

                  {riddle.solved ? (
                    <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 p-3.5 text-xs sm:text-sm text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200 space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        Bravo ! Tu as résolu cette énigme
                        {riddleFeedback?.rank ? ` (Place #${riddleFeedback.rank} du podium !)` : " !"}
                      </div>
                      {(riddle.explanation || riddleFeedback?.explanation) && (
                        <p className="opacity-90">{riddle.explanation || riddleFeedback?.explanation}</p>
                      )}
                    </div>
                  ) : (
                    <>
                      <form onSubmit={handleRiddleSubmit} className="flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={riddleAnswer}
                          onChange={(e) => setRiddleAnswer(e.target.value)}
                          placeholder="Tape ta réponse ici..."
                          className="flex-1 min-w-[200px] rounded-xl border border-input bg-background px-3.5 py-2 text-sm"
                        />
                        <Button type="submit" disabled={submittingRiddle || !riddleAnswer.trim()} className="rounded-xl">
                          {submittingRiddle ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <>
                              <Send className="mr-1.5 h-3.5 w-3.5" />
                              Valider
                            </>
                          )}
                        </Button>
                        {(riddle.hint || (riddle.hints || []).length > 0) && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => setShowRiddleHint((v) => !v)}
                            className="rounded-xl"
                          >
                            <Lightbulb className="mr-1.5 h-3.5 w-3.5 text-amber-500" />
                            Indice
                          </Button>
                        )}
                      </form>

                      {showRiddleHint && (
                        <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                          <strong>Indice :</strong> {riddle.hint || riddle.hints?.[0]}
                        </div>
                      )}

                      {riddleFeedback && !riddleFeedback.ok && (
                        <div className="text-xs font-medium text-red-600 dark:text-red-400">
                          {riddleFeedback.message}
                        </div>
                      )}
                    </>
                  )}
                </CardContent>
              </Card>
            )}

            {/* 2. TIERED QUESTS (ESSENTIEL -> AVANCÉ -> BOSS) */}
            <div className="space-y-5">
              {TIERS.map((tier) => {
                const tierTasks = tasks.filter((t) => t.tier === tier.id);
                if (tierTasks.length === 0) return null;
                const TierIcon = tier.Icon;

                return (
                  <div key={tier.id} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <TierIcon className="h-4 w-4 text-indigo-500" />
                      <h2 className="text-sm sm:text-base font-bold">{tier.title}</h2>
                      <span className="text-xs text-muted-foreground hidden sm:inline">
                        — {tier.subtitle}
                      </span>
                    </div>

                    <div className="space-y-3">
                      {tierTasks.map((task) => {
                        const sub = task.submission;
                        const st = sub?.status || "todo";
                        const isValidated = st === "validated";
                        const isPending = st === "pending_review";
                        const needsRevision = st === "needs_revision";

                        return (
                          <Card
                            key={task.id}
                            className={`rounded-2xl transition ${
                              isValidated
                                ? "border-emerald-300 bg-emerald-50/30 dark:border-emerald-800 dark:bg-emerald-950/15"
                                : needsRevision
                                ? "border-amber-400 bg-amber-50/30 dark:border-amber-800 dark:bg-amber-950/15"
                                : ""
                            }`}
                          >
                            <CardContent className="p-4 space-y-3">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={`rounded-md border px-2 py-0.5 text-[10px] font-bold ${tier.badge}`}>
                                      {tier.id === "boss" ? "Défi Boss" : tier.id === "avance" ? "Avancé" : "Essentiel"}
                                    </span>
                                    <h3 className="text-sm font-bold">{task.title}</h3>
                                    <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-amber-600 dark:text-amber-400">
                                      <Trophy className="h-3.5 w-3.5" /> +{task.xp_reward} XP
                                    </span>
                                  </div>
                                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                                    {task.description}
                                  </p>
                                </div>

                                <span
                                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                    isValidated
                                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                      : isPending
                                      ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                                      : needsRevision
                                      ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                      : "bg-muted text-muted-foreground"
                                  }`}
                                >
                                  {isValidated ? (
                                    <>
                                      <CheckCircle2 className="h-3.5 w-3.5" /> Validée (+{sub.xp_awarded} XP)
                                    </>
                                  ) : isPending ? (
                                    <>
                                      <Clock className="h-3.5 w-3.5" /> En attente prof
                                    </>
                                  ) : needsRevision ? (
                                    <>
                                      <AlertTriangle className="h-3.5 w-3.5" /> À corriger
                                    </>
                                  ) : (
                                    "À faire"
                                  )}
                                </span>
                              </div>

                              {task.starter_hint && (
                                <div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenHints((prev) => ({ ...prev, [task.id]: !prev[task.id] }))
                                    }
                                    className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 hover:underline"
                                  >
                                    <Lightbulb className="h-3.5 w-3.5" />
                                    {openHints[task.id] ? "Masquer l'indice" : "Besoin d'un indice ?"}
                                  </button>
                                  {openHints[task.id] && (
                                    <p className="mt-1 rounded-lg bg-amber-50/70 p-2.5 text-xs text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                                      {task.starter_hint}
                                    </p>
                                  )}
                                </div>
                              )}

                              {sub?.teacher_feedback && (
                                <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                                  <strong>Retour du professeur :</strong> {sub.teacher_feedback}
                                </div>
                              )}

                              {!isValidated && (
                                <div className="space-y-2 pt-1">
                                  <textarea
                                    rows={2}
                                    value={taskDrafts[task.id] ?? ""}
                                    onChange={(e) =>
                                      setTaskDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))
                                    }
                                    placeholder="Colle ton code, un lien ou écris « Fait sur VS Code — prêt pour vérification »..."
                                    className="w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs"
                                  />
                                  <div className="flex justify-end">
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={submittingTaskId === task.id}
                                      onClick={() => handleTaskSubmit(task)}
                                      className="rounded-xl"
                                    >
                                      {submittingTaskId === task.id ? (
                                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                      ) : (
                                        <Send className="mr-1.5 h-3.5 w-3.5" />
                                      )}
                                      {isPending
                                        ? "Mettre à jour ma soumission"
                                        : needsRevision
                                        ? "Renvoyer ma correction"
                                        : "Soumettre au professeur"}
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </CardContent>
                          </Card>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Side Panel: Synthetic Student Memo (1-click always accessible) */}
          {memoOpen && s.student_memo && (
            <div className="lg:col-span-4 lg:sticky lg:top-4">
              <Card className="rounded-2xl border-sky-300 dark:border-sky-800">
                <CardHeader className="flex flex-row items-center justify-between pb-2 border-b border-border">
                  <div className="flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                    <CardTitle className="text-sm">Fiche Mémo — #{s.order_index}</CardTitle>
                  </div>
                  <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={() => setMemoOpen(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent className="p-4 max-h-[75vh] overflow-y-auto">
                  <SimpleMarkdownBlock content={s.student_memo} />
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    );
  }

  /* ==================== TRACKS & SESSIONS OVERVIEW ==================== */
  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl mx-auto">
      {/* Gamified Hero Banner */}
      <div className="rounded-3xl border border-indigo-200 bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Gamepad2 className="h-3.5 w-3.5" />
              Académie Pratique & Gamifiée · Espace Informatique
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              Niveau {levelStats.level} — {levelStats.level_title}
            </h1>
            <p className="text-xs sm:text-sm text-indigo-100/90">
              Résous l’énigme du jour, consulte ta fiche mémo et enchaîne les quêtes Essentiel, Avancé et Défis Boss !
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-white/10 px-4 py-2.5 text-center backdrop-blur-xs">
              <div className="text-xl font-black text-amber-300">{levelStats.xp_points}</div>
              <div className="text-[10px] uppercase tracking-wider text-indigo-100">XP Total</div>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-2.5 text-center backdrop-blur-xs">
              <div className="text-xl font-black text-emerald-300">{overview?.validated_quests ?? 0}</div>
              <div className="text-[10px] uppercase tracking-wider text-indigo-100">Quêtes</div>
            </div>
            <div className="rounded-2xl bg-white/10 px-4 py-2.5 text-center backdrop-blur-xs">
              <div className="text-xl font-black text-purple-200">{overview?.solved_riddles ?? 0}</div>
              <div className="text-[10px] uppercase tracking-wider text-indigo-100">Énigmes</div>
            </div>
          </div>
        </div>

        {/* XP progress bar to next level */}
        <div className="mt-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs text-indigo-100">
            <span>Progression vers le niveau suivant</span>
            <span className="font-bold">
              {levelStats.next_level_xp
                ? `${levelStats.xp_points} / ${levelStats.next_level_xp} XP (${levelStats.progress_percent}%)`
                : "Niveau maximum atteint !"}
            </span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className="h-full rounded-full bg-amber-400 transition-all duration-500"
              style={{ width: `${levelStats.progress_percent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Restriction Alert if student space is restricted */}
      {overview?.restricted && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <span>
            Ton accès à l’Académie Pratique est temporairement restreint par ton professeur. Toutes les séances sont verrouillées pour le moment.
          </span>
        </div>
      )}

      {/* Track Tabs */}
      {tracks.length === 0 ? (
        <Card className="rounded-2xl border-dashed">
          <CardContent className="p-10 text-center text-sm text-muted-foreground">
            Aucun parcours disponible pour le moment.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {tracks.map((t) => {
              const active = activeTrack && t.id === activeTrack.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTrackId(String(t.id))}
                  className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-bold transition ${
                    active
                      ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                      : "border-border bg-card hover:bg-muted"
                  }`}
                >
                  <Sparkles className="h-4 w-4" />
                  <span>{t.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {t.unlocked_count}/{t.total_sessions}
                  </span>
                </button>
              );
            })}
          </div>

          {activeTrack && (
            <div className="space-y-3">
              {activeTrack.description && (
                <p className="text-sm text-muted-foreground">{activeTrack.description}</p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(activeTrack.sessions || []).map((s) => {
                  const unlocked = Boolean(s.unlocked);
                  const allDone = unlocked && s.total_tasks > 0 && s.validated_tasks >= s.total_tasks;

                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={!unlocked || sessionLoading}
                      onClick={() => unlocked && openSession(s.id)}
                      className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                        unlocked
                          ? allDone
                            ? "border-emerald-300 bg-emerald-50/40 hover:shadow-md dark:border-emerald-800 dark:bg-emerald-950/20"
                            : "border-border bg-card hover:border-indigo-400 hover:shadow-md"
                          : "border-border/60 bg-muted/40 opacity-65 cursor-not-allowed"
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ${
                              unlocked
                                ? "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {s.order_index}
                          </span>

                          {unlocked ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <Unlock className="h-3 w-3" /> Ouverte
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              <Lock className="h-3 w-3" /> Verrouillée
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm font-bold leading-snug">{s.title}</h3>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs">
                        {unlocked ? (
                          <>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <span>
                                {s.validated_tasks}/{s.total_tasks} quêtes
                              </span>
                              {s.riddle_solved && (
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  · Énigme ✓
                                </span>
                              )}
                            </div>
                            <span className="inline-flex items-center font-semibold text-indigo-600 dark:text-indigo-400 group-hover:translate-x-0.5 transition-transform">
                              Ouvrir <ChevronRight className="h-4 w-4" />
                            </span>
                          </>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            Déverrouillée par le professeur en séance
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
