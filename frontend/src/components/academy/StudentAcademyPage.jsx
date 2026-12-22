import React, { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  BookMarked,
  BookOpen,
  Brain,
  Bug,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Code2,
  Crown,
  Flame,
  Lightbulb,
  Loader2,
  Lock,
  Play,
  Send,
  ShieldAlert,
  Sparkles,
  Trophy,
  Unlock,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";
import StudentXpHeader from "./StudentXpHeader";
import StudentMemoDrawer from "./StudentMemoDrawer";
import StudentDebugCenterDrawer from "./StudentDebugCenterDrawer";
import StudentSessionDocsDrawer from "./StudentSessionDocsDrawer";
import StudentTaskHintsAccordion from "./StudentTaskHintsAccordion";
import XpCelebrationOverlay from "./XpCelebrationOverlay";

function formatMmSs(totalSeconds) {
  const s = Math.max(0, Math.ceil(Number(totalSeconds) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

const TIER_CONFIG = [
  {
    id: "essentiel",
    label: "Essentiel",
    sectionTitle: "Palier 1 — Quêtes Essentielles",
    subtitle: "Les bases incontournables de la séance",
    badgeCls:
      "border-emerald-300/80 bg-emerald-500/10 text-emerald-700 dark:border-emerald-700/70 dark:bg-emerald-500/15 dark:text-emerald-300",
    sectionAccent: "text-emerald-600 dark:text-emerald-400",
    cardCls:
      "border-border/80 bg-card hover:border-emerald-400/60 hover:shadow-md",
    Icon: CheckCircle2,
  },
  {
    id: "avance",
    label: "Avancé",
    sectionTitle: "Palier 2 — Quêtes Avancées",
    subtitle: "Combiner les notions et monter en puissance",
    badgeCls:
      "border-violet-300/80 bg-violet-500/10 text-violet-700 dark:border-violet-700/70 dark:bg-violet-500/15 dark:text-violet-300",
    sectionAccent: "text-violet-600 dark:text-violet-400",
    cardCls:
      "border-violet-200/80 bg-card hover:border-violet-400/70 hover:shadow-md dark:border-violet-900/60",
    Icon: Zap,
  },
  {
    id: "boss",
    label: "Défi Boss",
    sectionTitle: "Palier 3 — Défis Boss",
    subtitle: "Challenges bonus pour les plus rapides · Gros gains d'XP !",
    badgeCls:
      "border-amber-400/90 bg-gradient-to-r from-amber-500/20 to-orange-500/20 text-amber-800 dark:border-amber-500/70 dark:text-amber-200",
    sectionAccent: "text-amber-600 dark:text-amber-400",
    cardCls:
      "border-2 border-amber-400/80 bg-gradient-to-br from-amber-50/70 via-card to-orange-50/50 shadow-sm shadow-amber-500/10 hover:border-amber-500 hover:shadow-lg hover:shadow-amber-500/15 dark:border-amber-500/60 dark:from-amber-950/35 dark:via-card dark:to-orange-950/25",
    Icon: Crown,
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
  const [debugOpen, setDebugOpen] = useState(false);
  const [docsOpen, setDocsOpen] = useState(false);

  // Live 1-second clock + server-synced cooldown deadlines (skew-safe)
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [riddleUnlockAtMs, setRiddleUnlockAtMs] = useState(0);
  const [riddleAttemptsRemaining, setRiddleAttemptsRemaining] = useState(5);
  const [taskUnlockAtMs, setTaskUnlockAtMs] = useState({});

  // Riddle interaction
  const [riddleAnswer, setRiddleAnswer] = useState("");
  const [showRiddleHint, setShowRiddleHint] = useState(false);
  const [submittingRiddle, setSubmittingRiddle] = useState(false);
  const [riddleFeedback, setRiddleFeedback] = useState(null);
  const [riddleShake, setRiddleShake] = useState(false);

  // Celebration overlay (confetti + +XP pop)
  const [celebration, setCelebration] = useState(null);

  // Task submission state
  const [taskDrafts, setTaskDrafts] = useState({});
  const [expandedTaskIds, setExpandedTaskIds] = useState({});
  const [submittingTaskId, setSubmittingTaskId] = useState(null);
  const [openHints, setOpenHints] = useState({});

  const hydrateCooldownsFromPayload = useCallback((payload) => {
    const now = Date.now();
    setNowMs(now);

    const riddle = payload?.session?.logic_riddle;
    if (riddle) {
      const remSec = Number(riddle.cooldown_remaining_seconds || 0);
      setRiddleUnlockAtMs(remSec > 0 ? now + remSec * 1000 : 0);
      setRiddleAttemptsRemaining(
        riddle.attempts_remaining !== undefined ? Number(riddle.attempts_remaining) : 5
      );
    } else {
      setRiddleUnlockAtMs(0);
      setRiddleAttemptsRemaining(5);
    }

    const nextTaskMap = {};
    (payload?.session?.tasks || []).forEach((t) => {
      const rem = Number(t.submission?.cooldown_remaining_seconds || 0);
      if (rem > 0) {
        nextTaskMap[t.id] = now + rem * 1000;
      }
    });
    setTaskUnlockAtMs(nextTaskMap);
  }, []);

  useEffect(() => {
    if (!sessionData) return undefined;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [sessionData]);

  const triggerCelebration = useCallback((title, subtitle) => {
    const key = Date.now();
    setCelebration({ key, title, subtitle });
    setTimeout(() => {
      setCelebration((curr) => (curr?.key === key ? null : curr));
    }, 2200);
  }, []);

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
    setDebugOpen(false);
    setDocsOpen(false);
    try {
      const res = await academyApi.studentSession(sessionId);
      setSessionData(res.data);
      hydrateCooldownsFromPayload(res.data);

      const drafts = {};
      const expanded = {};
      (res.data?.session?.tasks || []).forEach((t) => {
        if (t.submission?.submission_text) {
          drafts[t.id] = t.submission.submission_text;
        }
        // Automatically open submission box if teacher requested revision
        if (t.submission?.status === "needs_revision") {
          expanded[t.id] = true;
        }
      });
      setTaskDrafts(drafts);
      setExpandedTaskIds(expanded);
      window.scrollTo({ top: 0, behavior: "smooth" });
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
      hydrateCooldownsFromPayload(res.data);
      if (res.data?.level_stats) {
        setOverview((prev) => (prev ? { ...prev, level_stats: res.data.level_stats } : prev));
      }
    } catch {}
  };

  const handleRiddleSubmit = async (e) => {
    e.preventDefault();
    if (!riddleAnswer.trim() || !sessionData?.session?.id) return;
    if (riddleUnlockAtMs > Date.now()) return;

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
        setRiddleUnlockAtMs(0);
        toast.success(res.data?.message || "Énigme résolue !");
        if (result?.xp_awarded > 0) {
          triggerCelebration(
            `+${result.xp_awarded} XP !`,
            result?.rank ? `Énigme résolue · Place #${result.rank} du podium` : "Énigme logique résolue !"
          );
        }
        await refreshActiveSession();
      } else {
        setRiddleShake(true);
        setTimeout(() => setRiddleShake(false), 450);
        const remCooldown = Number(result?.cooldown_remaining_seconds || 0);
        if (remCooldown > 0) {
          setRiddleUnlockAtMs(Date.now() + remCooldown * 1000);
          setRiddleAttemptsRemaining(0);
        } else if (result?.attempts_remaining !== undefined) {
          setRiddleAttemptsRemaining(Number(result.attempts_remaining));
        }
        toast.error(res.data?.message || "Pas encore ! Réessaie.");
      }
    } catch (err) {
      const remCooldown = Number(
        err.response?.data?.cooldown_remaining_seconds || err.response?.data?.retry_after_seconds || 0
      );
      if (err.response?.status === 429 && remCooldown > 0) {
        setRiddleUnlockAtMs(Date.now() + remCooldown * 1000);
        setRiddleAttemptsRemaining(0);
      }
      const msg = err.response?.data?.message || "Erreur lors de l'envoi de ta réponse.";
      setRiddleFeedback({ ok: false, message: msg });
      toast.error(msg);
    } finally {
      setSubmittingRiddle(false);
    }
  };

  const handleTaskSubmit = async (task) => {
    if ((taskUnlockAtMs[task.id] || 0) > Date.now()) return;
    setSubmittingTaskId(task.id);
    try {
      const text = taskDrafts[task.id] ?? "";
      const res = await academyApi.studentSubmitTask(task.id, text);
      toast.success(res.data?.message || "Quête envoyée au professeur !");
      setExpandedTaskIds((prev) => ({ ...prev, [task.id]: false }));
      await refreshActiveSession();
    } catch (err) {
      const remCooldown = Number(
        err.response?.data?.cooldown_remaining_seconds || err.response?.data?.retry_after_seconds || 0
      );
      if (err.response?.status === 429 && remCooldown > 0) {
        setTaskUnlockAtMs((prev) => ({ ...prev, [task.id]: Date.now() + remCooldown * 1000 }));
      }
      toast.error(err.response?.data?.message || "Impossible d'envoyer cette quête.");
    } finally {
      setSubmittingTaskId(null);
    }
  };

  const handleHelpUnlocked = useCallback((unlockData) => {
    const unlockedRes = unlockData?.resource;
    const nextStats = unlockData?.level_stats;

    if (nextStats) {
      setOverview((prev) => (prev ? { ...prev, level_stats: nextStats } : prev));
    }

    setSessionData((prev) => {
      if (!prev) return prev;
      const nextSession = { ...prev.session };

      if (unlockedRes?.type === "debug_guide") {
        nextSession.debug_guides = (nextSession.debug_guides || []).map((g) =>
          g.id === unlockedRes.id ? unlockedRes : g
        );
      } else if (unlockedRes?.type === "session_doc") {
        nextSession.session_docs = (nextSession.session_docs || []).map((d) =>
          d.id === unlockedRes.id ? unlockedRes : d
        );
      } else if (unlockedRes?.type === "task_hint") {
        nextSession.tasks = (nextSession.tasks || []).map((t) =>
          t.id === unlockedRes.academy_session_task_id
            ? {
                ...t,
                hints: (t.hints || []).map((h) => (h.id === unlockedRes.id ? unlockedRes : h)),
              }
            : t
        );
      }

      return {
        ...prev,
        level_stats: nextStats || prev.level_stats,
        session: nextSession,
      };
    });
  }, []);

  const levelStats = sessionData?.level_stats || overview?.level_stats;
  const tracks = overview?.tracks || [];
  const activeTrack = useMemo(
    () => tracks.find((t) => String(t.id) === String(activeTrackId)) || tracks[0] || null,
    [tracks, activeTrackId]
  );

  if (loading) {
    return (
      <div className="p-10 flex flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
        <span>Chargement de ton Espace Pratique...</span>
      </div>
    );
  }

  if (notEligibleMsg) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <Card className="rounded-3xl border-amber-300/80 shadow-md dark:border-amber-800">
          <CardContent className="p-8 text-center space-y-3">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60">
              <ShieldAlert className="h-7 w-7" />
            </div>
            <h2 className="text-lg font-bold">Accès réservé à l’Espace Informatique</h2>
            <p className="text-sm text-muted-foreground leading-relaxed">{notEligibleMsg}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  /* ==================== VIEW 2: INSIDE AN UNLOCKED SESSION ==================== */
  if (sessionData?.session) {
    const s = sessionData.session;
    const progress = sessionData.progress || {
      total_tasks: 0,
      validated_tasks: 0,
      earned_session_xp: 0,
      total_session_xp: 0,
    };
    const riddle = s.logic_riddle;
    const tasks = s.tasks || [];
    const sessionDocs = s.session_docs || [];
    const sessionPct =
      progress.total_tasks > 0 ? Math.round((progress.validated_tasks / progress.total_tasks) * 100) : 0;
    const riddleCooldownSec = Math.max(0, Math.ceil((riddleUnlockAtMs - nowMs) / 1000));
    const riddleLocked = riddleCooldownSec > 0;

    return (
      <div className="p-4 sm:p-6 pb-24 space-y-6 max-w-5xl mx-auto">
        <XpCelebrationOverlay celebration={celebration} />

        {/* Persistent Compact Gamified Header */}
        <StudentXpHeader levelStats={levelStats} compact />

        {/* Clean Session Navigation & Progress Card */}
        <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-xl shrink-0"
                onClick={() => {
                  setSessionData(null);
                  setMemoOpen(false);
                  setDocsOpen(false);
                  loadOverview();
                }}
              >
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Parcours
              </Button>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {s.track?.title} · Séance #{s.order_index}
                </div>
                <h2 className="truncate text-base sm:text-lg font-extrabold tracking-tight">
                  {s.title}
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {s.student_memo && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setMemoOpen(true)}
                  className="rounded-xl border-sky-300 bg-sky-50/70 text-sky-800 hover:bg-sky-100 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300"
                >
                  <BookOpen className="mr-1.5 h-4 w-4" />
                  Fiche Mémo (Gratuit)
                </Button>
              )}

              {sessionDocs.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDocsOpen(true)}
                  className="rounded-xl border-indigo-400 bg-indigo-50/80 text-indigo-900 hover:bg-indigo-100 font-bold dark:border-indigo-700 dark:bg-indigo-950/45 dark:text-indigo-200"
                >
                  <BookMarked className="mr-1.5 h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  Documentation (XP) ({sessionDocs.length})
                </Button>
              )}

              {s.debug_center_open ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setDebugOpen(true)}
                  className="rounded-xl border-amber-400 bg-amber-50/80 text-amber-900 hover:bg-amber-100 font-bold dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <Bug className="mr-1.5 h-4 w-4 text-amber-600 dark:text-amber-400" />
                  Centre de Débogage ({(s.debug_guides || []).length})
                </Button>
              ) : s.has_debug_guides ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled
                  title="Le professeur ouvrira le Centre de Débogage si besoin en classe"
                  className="rounded-xl opacity-60 cursor-not-allowed"
                >
                  <Lock className="mr-1.5 h-3.5 w-3.5" />
                  Débogage (Verrouillé par le prof)
                </Button>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-medium">
              <span className="text-muted-foreground">
                Quêtes validées : <strong className="text-foreground">{progress.validated_tasks}/{progress.total_tasks}</strong>
              </span>
              <span className="font-bold text-amber-600 dark:text-amber-400">
                {progress.earned_session_xp} / {progress.total_session_xp} XP dans cette séance
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${sessionPct}%` }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* 1. HIGHLIGHTED TOP CARD: ÉCHAUFFEMENT LOGIQUE (5 MIN) */}
        {riddle && (
          <motion.div
            animate={riddleShake ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }}
            transition={{ duration: 0.4 }}
            className={`relative overflow-hidden rounded-3xl border-2 p-5 sm:p-6 shadow-md transition-colors ${
              riddle.solved
                ? "border-emerald-400/70 bg-gradient-to-br from-emerald-50/90 via-card to-teal-50/60 dark:border-emerald-700/70 dark:from-emerald-950/40 dark:via-card dark:to-teal-950/25"
                : "border-indigo-400/60 bg-gradient-to-br from-indigo-50/90 via-card to-violet-50/70 dark:border-indigo-700/70 dark:from-indigo-950/45 dark:via-card dark:to-violet-950/30"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
                    riddle.solved
                      ? "bg-emerald-600 text-white"
                      : "bg-gradient-to-br from-indigo-600 to-violet-600 text-white"
                  }`}
                >
                  <Brain className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                    Échauffement Logique (5 min · sans code)
                  </div>
                  <h3 className="text-base sm:text-lg font-extrabold">{riddle.title}</h3>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-extrabold shadow-2xs ${
                  riddle.solved
                    ? "border-emerald-300 bg-emerald-500/15 text-emerald-700 dark:border-emerald-700 dark:text-emerald-300"
                    : "border-amber-300 bg-amber-500/15 text-amber-800 dark:border-amber-700 dark:text-amber-300"
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                {riddle.solved ? `Réussie · +${riddle.xp_awarded} XP` : `+${riddle.xp_reward} XP`}
              </span>
            </div>

            <p className="mt-4 text-sm sm:text-base leading-relaxed text-foreground/95">
              {riddle.question}
            </p>

            {riddle.solved ? (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 rounded-2xl border border-emerald-300/80 bg-emerald-500/10 p-4 space-y-1.5 dark:border-emerald-800"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    Bravo ! Énigme résolue
                    {riddleFeedback?.rank ? ` — Place #${riddleFeedback.rank} du podium !` : " !"}
                  </span>
                </div>
                {(riddle.explanation || riddleFeedback?.explanation) && (
                  <p className="text-xs sm:text-sm text-emerald-900/90 dark:text-emerald-100/85 leading-relaxed">
                    {riddle.explanation || riddleFeedback?.explanation}
                  </p>
                )}
              </motion.div>
            ) : (
              <div className="mt-4 space-y-3">
                {riddleLocked && (
                  <div className="flex items-center gap-2.5 rounded-xl border border-amber-400/80 bg-amber-100/80 px-3.5 py-2.5 text-xs sm:text-sm font-bold text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200">
                    <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 animate-pulse" />
                    <span>
                      Pause obligatoire après 5 tentatives — réessaie dans{" "}
                      <span className="font-mono text-sm">{formatMmSs(riddleCooldownSec)}</span>
                    </span>
                  </div>
                )}

                <form onSubmit={handleRiddleSubmit} className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={riddleAnswer}
                    disabled={riddleLocked || submittingRiddle}
                    onChange={(e) => setRiddleAnswer(e.target.value)}
                    placeholder={
                      riddleLocked
                        ? `Attends ${formatMmSs(riddleCooldownSec)} avant un nouvel essai...`
                        : "Ta réponse rapide..."
                    }
                    className="flex-1 min-w-[200px] rounded-xl border border-indigo-200 bg-background px-4 py-2.5 text-sm shadow-2xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 disabled:opacity-60 dark:border-indigo-800"
                  />
                  <Button
                    type="submit"
                    disabled={riddleLocked || submittingRiddle || !riddleAnswer.trim()}
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5"
                  >
                    {submittingRiddle ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : riddleLocked ? (
                      <>
                        <Clock className="mr-1.5 h-3.5 w-3.5" />
                        {formatMmSs(riddleCooldownSec)}
                      </>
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
                      {showRiddleHint ? "Masquer l'indice" : "Indice"}
                      <ChevronDown
                        className={`ml-1 h-3.5 w-3.5 transition-transform ${showRiddleHint ? "rotate-180" : ""}`}
                      />
                    </Button>
                  )}
                </form>

                {!riddleLocked && (
                  <div className="text-[11px] text-muted-foreground">
                    Essais restants avant une pause d&apos;1 minute :{" "}
                    <strong className="text-foreground">
                      {riddleAttemptsRemaining}/{riddle.max_attempts_per_block || 5}
                    </strong>
                  </div>
                )}

                {/* Collapsible Hint */}
                <AnimatePresence>
                  {showRiddleHint && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      className="overflow-hidden"
                    >
                      <div className="rounded-xl border border-amber-300/80 bg-amber-50/90 p-3 text-xs sm:text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                        <strong>Indice :</strong> {riddle.hint || riddle.hints?.[0]}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {riddleFeedback && !riddleFeedback.ok && !riddleLocked && (
                  <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                    {riddleFeedback.message}
                  </p>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* 2. VISUALLY DISTINCT TIERED QUESTS */}
        <div className="space-y-7">
          {TIER_CONFIG.map((tier) => {
            const tierTasks = tasks.filter((t) => t.tier === tier.id);
            if (tierTasks.length === 0) return null;
            const TierIcon = tier.Icon;
            const isBoss = tier.id === "boss";

            return (
              <section key={tier.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-xl border ${tier.badgeCls}`}
                    >
                      <TierIcon className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold tracking-tight flex items-center gap-2">
                        <span>{tier.sectionTitle}</span>
                        {isBoss && <Flame className="h-4 w-4 text-orange-500" />}
                      </h3>
                      <p className="text-xs text-muted-foreground">{tier.subtitle}</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {tierTasks.map((task) => {
                    const sub = task.submission;
                    const st = sub?.status || "todo";
                    const isValidated = st === "validated";
                    const isPending = st === "pending_review";
                    const needsRevision = st === "needs_revision";
                    const isFraud = Boolean(sub?.is_fraud);
                    const isExpanded = Boolean(expandedTaskIds[task.id]);
                    const taskCooldownSec = Math.max(
                      0,
                      Math.ceil(((taskUnlockAtMs[task.id] || 0) - nowMs) / 1000)
                    );
                    const taskCooldownActive = needsRevision && taskCooldownSec > 0;

                    return (
                      <motion.div
                        key={task.id}
                        layout
                        className={`rounded-2xl border p-4 sm:p-5 transition-all duration-200 ${
                          isValidated
                            ? "border-emerald-300/80 bg-emerald-50/40 dark:border-emerald-800/80 dark:bg-emerald-950/20"
                            : isFraud
                            ? "border-red-400 bg-red-50/40 shadow-sm dark:border-red-800 dark:bg-red-950/20"
                            : needsRevision
                            ? "border-amber-400 bg-amber-50/40 shadow-sm dark:border-amber-700 dark:bg-amber-950/20"
                            : tier.cardCls
                        }`}
                      >
                        {/* Header row */}
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${tier.badgeCls}`}
                              >
                                {isBoss && <Crown className="h-3 w-3" />}
                                {tier.label}
                              </span>

                              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 text-xs font-black text-amber-700 dark:text-amber-300">
                                <Trophy className="h-3 w-3" /> +{task.xp_reward} XP
                              </span>

                              <h4 className="text-sm sm:text-base font-bold text-foreground">
                                {task.title}
                              </h4>
                            </div>

                            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
                              {task.description}
                            </p>
                          </div>

                          {/* Status Pill */}
                          <span
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                              isValidated
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                : isPending
                                ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                : isFraud
                                ? "bg-red-600 text-white"
                                : needsRevision
                                ? "bg-amber-500/20 text-amber-800 dark:text-amber-200"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {isValidated ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" /> Validé ✅
                              </>
                            ) : isPending ? (
                              <>
                                <Clock className="h-3.5 w-3.5" /> En attente de validation
                              </>
                            ) : isFraud ? (
                              <>
                                <ShieldAlert className="h-3.5 w-3.5" /> Fraude (-{sub.fraud_penalty_xp} XP)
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

                        {/* Optional Starter Hint */}
                        {task.starter_hint && (
                          <div className="mt-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenHints((prev) => ({ ...prev, [task.id]: !prev[task.id] }))
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 hover:underline dark:text-amber-400"
                            >
                              <Lightbulb className="h-3.5 w-3.5" />
                              {openHints[task.id] ? "Masquer l'indice" : "Coup de pouce"}
                            </button>
                            {openHints[task.id] && (
                              <div className="mt-1.5 rounded-xl border border-amber-300/60 bg-amber-50/70 p-2.5 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                                {task.starter_hint}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Progressive XP Hints Accordion ("Besoin d'aide ?") */}
                        <StudentTaskHintsAccordion
                          task={task}
                          studentXp={Number(levelStats?.xp_points || 0)}
                          onUnlocked={handleHelpUnlocked}
                        />

                        {/* Highlighted Teacher Feedback (Red if Fraud, Amber if Revision) */}
                        {sub?.teacher_feedback && (
                          <div
                            className={`mt-3 flex items-start gap-2.5 rounded-xl border p-3 text-xs sm:text-sm ${
                              isFraud
                                ? "border-red-400/80 bg-red-100/80 text-red-950 dark:border-red-800 dark:bg-red-950/50 dark:text-red-200"
                                : "border-amber-400/70 bg-amber-100/70 text-amber-950 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200"
                            }`}
                          >
                            {isFraud ? (
                              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                            ) : (
                              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                            )}
                            <div>
                              <span className="font-bold">
                                {isFraud
                                  ? `Fraude signalée (-${sub.fraud_penalty_xp} XP retranchés) : `
                                  : "Commentaire du professeur : "}
                              </span>
                              <span>{sub.teacher_feedback}</span>
                            </div>
                          </div>
                        )}

                        {/* Mandatory 5-min revision cooldown banner */}
                        {taskCooldownActive && (
                          <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-amber-400/80 bg-amber-50/90 px-3.5 py-2.5 text-xs font-bold text-amber-950 dark:border-amber-700 dark:bg-amber-950/45 dark:text-amber-200">
                            <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400 animate-pulse" />
                            <span>
                              Délai de relecture obligatoire (5 min) : prends le temps de corriger ton code. Nouvel envoi possible dans{" "}
                              <span className="font-mono text-sm">{formatMmSs(taskCooldownSec)}</span>.
                            </span>
                          </div>
                        )}

                        {/* Action Footer / Expandable Clean Submission Area */}
                        {!isValidated && (
                          <div className="mt-3.5 border-t border-border/60 pt-3">
                            {!isExpanded ? (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] text-muted-foreground">
                                  {isPending
                                    ? "Ton prof va vérifier ta quête en classe pour débloquer les XP."
                                    : "Termine la quête sur VS Code puis soumets-la pour gagner tes XP."}
                                </span>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant={isBoss ? "default" : isPending ? "outline" : "default"}
                                  onClick={() =>
                                    setExpandedTaskIds((prev) => ({ ...prev, [task.id]: true }))
                                  }
                                  className={`rounded-xl ${
                                    isBoss && !isPending
                                      ? "bg-gradient-to-r from-amber-500 to-orange-600 text-white hover:brightness-105"
                                      : ""
                                  }`}
                                >
                                  <Code2 className="mr-1.5 h-3.5 w-3.5" />
                                  {isPending
                                    ? "Modifier ma soumission"
                                    : isBoss
                                    ? "Relever le Défi Boss"
                                    : "Soumettre ma quête"}
                                </Button>
                              </div>
                            ) : (
                              <motion.div
                                initial={{ opacity: 0, y: -4 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="space-y-2.5"
                              >
                                <label className="block text-xs font-semibold text-muted-foreground">
                                  Ton code, lien ou message pour le professeur :
                                </label>
                                <textarea
                                  rows={3}
                                  value={taskDrafts[task.id] ?? ""}
                                  onChange={(e) =>
                                    setTaskDrafts((prev) => ({ ...prev, [task.id]: e.target.value }))
                                  }
                                  placeholder="Colle ton extrait de code ici (ou écris « Terminé sur VS Code — prêt pour vérification »)..."
                                  className="w-full rounded-xl border border-slate-700/60 bg-[#1E1E1E] p-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                                />
                                <div className="flex flex-wrap items-center justify-end gap-2">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() =>
                                      setExpandedTaskIds((prev) => ({ ...prev, [task.id]: false }))
                                    }
                                  >
                                    Réduire
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    disabled={submittingTaskId === task.id || taskCooldownActive}
                                    onClick={() => handleTaskSubmit(task)}
                                    className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60"
                                  >
                                    {submittingTaskId === task.id ? (
                                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                                    ) : taskCooldownActive ? (
                                      <Clock className="mr-1.5 h-3.5 w-3.5" />
                                    ) : (
                                      <Send className="mr-1.5 h-3.5 w-3.5" />
                                    )}
                                    {taskCooldownActive
                                      ? `Disponible dans ${formatMmSs(taskCooldownSec)}`
                                      : needsRevision
                                      ? "Renvoyer la correction"
                                      : "Envoyer au professeur"}
                                  </Button>
                                </div>
                              </motion.div>
                            )}
                          </div>
                        )}
                      </motion.div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* Floating Quick-Access Button + Slide-Over Memo Drawer */}
        <StudentMemoDrawer
          open={memoOpen}
          onOpen={() => setMemoOpen(true)}
          onClose={() => setMemoOpen(false)}
          sessionTitle={s.title}
          orderIndex={s.order_index}
          content={s.student_memo}
        />

        {/* Slide-Over Paid Session Documentation Drawer (XP-unlocked syntax & tag reference) */}
        <StudentSessionDocsDrawer
          open={docsOpen}
          onClose={() => setDocsOpen(false)}
          sessionTitle={s.title}
          orderIndex={s.order_index}
          docs={sessionDocs}
          studentXp={Number(levelStats?.xp_points || 0)}
          onUnlocked={handleHelpUnlocked}
        />

        {/* Slide-Over Debug Center Drawer (XP-unlocked guides, gated by teacher) */}
        <StudentDebugCenterDrawer
          open={debugOpen}
          onClose={() => setDebugOpen(false)}
          sessionTitle={s.title}
          orderIndex={s.order_index}
          guides={s.debug_guides || []}
          studentXp={Number(levelStats?.xp_points || 0)}
          onUnlocked={handleHelpUnlocked}
        />
      </div>
    );
  }

  /* ==================== VIEW 1: TRACKS & VISUAL TIMELINE ROADMAP ==================== */
  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-6xl mx-auto">
      <XpCelebrationOverlay celebration={celebration} />

      {/* Persistent Gamified XP Header */}
      <StudentXpHeader
        levelStats={levelStats}
        validatedQuests={overview?.validated_quests ?? 0}
        solvedRiddles={overview?.solved_riddles ?? 0}
      />

      {/* Restriction Alert */}
      {overview?.restricted && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-300 bg-red-50/90 p-4 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/40 dark:text-red-200">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <span>
            Ton accès à l’Académie Pratique est temporairement restreint par ton professeur. Toutes les séances sont verrouillées pour le moment.
          </span>
        </div>
      )}

      {/* Fraud Penalties / Negative XP Alert */}
      {(overview?.recent_penalties?.length > 0 || Number(levelStats?.xp_points || 0) < 0) && (
        <div className="rounded-2xl border border-red-300/90 bg-red-50/85 p-4 space-y-2 text-red-950 dark:border-red-900 dark:bg-red-950/35 dark:text-red-200">
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <ShieldAlert className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
            <span>
              {Number(levelStats?.xp_points || 0) < 0
                ? `Attention : ton solde XP est négatif (${levelStats.xp_points} XP) suite à une sanction de fraude.`
                : "Historique récent de sanctions XP (fraude)"}
            </span>
          </div>
          {overview?.recent_penalties?.length > 0 && (
            <div className="space-y-1">
              {overview.recent_penalties.slice(0, 3).map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-background/70 px-3 py-1.5 text-xs"
                >
                  <span className="font-medium">
                    {p.reason} {p.task_title ? `(${p.task_title})` : ""}
                  </span>
                  <span className="font-black text-red-600 dark:text-red-400">
                    -{p.penalty_xp} XP · {p.created_at}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Track Switcher Cards */}
      {tracks.length === 0 ? (
        <Card className="rounded-3xl border-dashed">
          <CardContent className="p-12 text-center text-sm text-muted-foreground">
            Aucun parcours disponible pour le moment.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {tracks.map((t) => {
              const active = activeTrack && t.id === activeTrack.id;
              const isWeb = t.language === "html_css";
              const completedSessions = (t.sessions || []).filter(
                (s) => s.unlocked && s.total_tasks > 0 && s.validated_tasks >= s.total_tasks
              ).length;

              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTrackId(String(t.id))}
                  className={`group relative overflow-hidden rounded-3xl border-2 p-5 text-left transition-all duration-200 ${
                    active
                      ? isWeb
                        ? "border-sky-500 bg-gradient-to-br from-sky-50 via-card to-cyan-50/60 shadow-md dark:from-sky-950/40 dark:via-card dark:to-cyan-950/25"
                        : "border-indigo-500 bg-gradient-to-br from-indigo-50 via-card to-violet-50/60 shadow-md dark:from-indigo-950/40 dark:via-card dark:to-violet-950/25"
                      : "border-border bg-card hover:border-indigo-300 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          isWeb
                            ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                            : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                        }`}
                      >
                        <Sparkles className="h-3 w-3" />
                        {isWeb ? "HTML5 & CSS3" : "Python & Flask"}
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                        {t.title}
                      </h2>
                      {t.description && (
                        <p className="text-xs text-muted-foreground line-clamp-2">{t.description}</p>
                      )}
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-sm font-black text-foreground">
                        {t.unlocked_count}/{t.total_sessions}
                      </div>
                      <div className="text-[10px] text-muted-foreground">ouvertes</div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-[11px] font-medium text-muted-foreground">
                    <span>{completedSessions} séance(s) terminée(s)</span>
                    <span className={active ? "font-bold text-indigo-600 dark:text-indigo-400" : ""}>
                      {active ? "Parcours sélectionné" : "Afficher le parcours →"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Visual Roadmap / Timeline of Sessions */}
          {activeTrack && (
            <div className="relative pl-6 sm:pl-9 space-y-4">
              {/* Vertical timeline connector line */}
              <div className="pointer-events-none absolute left-2.5 sm:left-4 top-3 bottom-3 w-0.5 rounded-full bg-gradient-to-b from-indigo-500/60 via-border to-border/40" />

              {(activeTrack.sessions || []).map((s, idx) => {
                const unlocked = Boolean(s.unlocked);
                const completed = unlocked && s.total_tasks > 0 && s.validated_tasks >= s.total_tasks;
                const taskPct =
                  s.total_tasks > 0 ? Math.round((s.validated_tasks / s.total_tasks) * 100) : 0;

                return (
                  <motion.div
                    key={s.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: Math.min(idx * 0.03, 0.3), duration: 0.25 }}
                    className="relative"
                  >
                    {/* Timeline Node Dot */}
                    <div
                      className={`absolute -left-6 sm:-left-9 top-5 flex h-6 w-6 sm:h-8 sm:w-8 items-center justify-center rounded-full border-2 shadow-xs transition ${
                        completed
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : unlocked
                          ? "border-indigo-500 bg-indigo-600 text-white ring-4 ring-indigo-500/15"
                          : "border-border bg-muted text-muted-foreground"
                      }`}
                    >
                      {completed ? (
                        <CheckCircle2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      ) : unlocked ? (
                        <Unlock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      ) : (
                        <Lock className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                      )}
                    </div>

                    {/* Session Card */}
                    <div
                      onClick={() => unlocked && !sessionLoading && openSession(s.id)}
                      role={unlocked ? "button" : undefined}
                      tabIndex={unlocked ? 0 : -1}
                      onKeyDown={(e) => {
                        if (unlocked && (e.key === "Enter" || e.key === " ")) {
                          e.preventDefault();
                          openSession(s.id);
                        }
                      }}
                      className={`group rounded-2xl border p-4 sm:p-5 transition-all duration-200 ${
                        completed
                          ? "cursor-pointer border-emerald-300/80 bg-emerald-50/35 hover:border-emerald-400 hover:shadow-md dark:border-emerald-800/70 dark:bg-emerald-950/15"
                          : unlocked
                          ? "cursor-pointer border-indigo-300/80 bg-card shadow-sm hover:-translate-y-0.5 hover:border-indigo-500 hover:shadow-lg dark:border-indigo-800/80"
                          : "cursor-not-allowed select-none border-border/60 bg-muted/45 opacity-60 backdrop-blur-[1px]"
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                              Séance {s.order_index}
                            </span>

                            {completed ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" /> Terminée
                              </span>
                            ) : unlocked ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                                <Unlock className="h-3 w-3" /> Ouverte
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                                <Lock className="h-3 w-3" /> Verrouillée
                              </span>
                            )}

                            {unlocked && s.riddle_solved && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-700 dark:text-purple-300">
                                <Brain className="h-3 w-3" /> Énigme ✓
                              </span>
                            )}
                          </div>

                          <h3
                            className={`text-sm sm:text-base font-extrabold tracking-tight ${
                              !unlocked ? "text-muted-foreground blur-[0.3px]" : "text-foreground"
                            }`}
                          >
                            {s.title}
                          </h3>
                        </div>

                        {unlocked ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={sessionLoading}
                            className={`rounded-xl shrink-0 ${
                              completed
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                : "bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                            }`}
                          >
                            <Play className="mr-1.5 h-3.5 w-3.5" />
                            {completed ? "Revoir la séance" : "Lancer la séance"}
                            <ChevronRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                          </Button>
                        ) : (
                          <span className="text-[11px] font-medium text-muted-foreground">
                            Ouverte en classe par ton prof
                          </span>
                        )}
                      </div>

                      {unlocked && (
                        <div className="mt-3.5 flex items-center gap-3">
                          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                completed ? "bg-emerald-500" : "bg-indigo-500"
                              }`}
                              style={{ width: `${taskPct}%` }}
                            />
                          </div>
                          <span className="text-[11px] font-semibold text-muted-foreground shrink-0">
                            {s.validated_tasks}/{s.total_tasks} quêtes
                            {s.pending_tasks > 0 ? ` · ${s.pending_tasks} en attente` : ""}
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
