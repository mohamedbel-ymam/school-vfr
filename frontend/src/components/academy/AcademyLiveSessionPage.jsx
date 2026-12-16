import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Brain,
  Presentation,
  CheckSquare,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  RotateCcw,
  Trophy,
  Eye,
  EyeOff,
  Lightbulb,
  Copy,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  Lock,
  Unlock,
  RefreshCw,
  Loader2,
  Flame,
  Zap,
  Clock,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import SimpleMarkdownBlock from "./SimpleMarkdownBlock";

function formatClock(totalSeconds) {
  const s = Math.max(0, Number(totalSeconds) || 0);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function parseStepRangeMinutes(timeStr) {
  // Parses "0:00-0:03" or "0-5" into [startSec, endSec]
  if (!timeStr) return null;
  const parts = String(timeStr).split("-").map((x) => x.trim());
  if (parts.length !== 2) return null;
  const toSec = (val) => {
    if (val.includes(":")) {
      const [hOrM, mOrS] = val.split(":").map(Number);
      // In our JSON, "0:03" means 3 minutes ("0:00-0:03" = 0 to 3 min, "0:10-0:15" = 10 to 15 min)
      if (!Number.isNaN(hOrM) && !Number.isNaN(mOrS)) {
        return (hOrM * 60 + mOrS) * 60;
      }
    }
    const n = Number(val);
    return Number.isNaN(n) ? null : n * 60;
  };
  const start = toSec(parts[0]);
  const end = toSec(parts[1]);
  if (start === null || end === null) return null;
  return [start, end];
}

const TIER_STYLES = {
  essentiel: {
    label: "Essentiel",
    cls: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    Icon: CheckCircle2,
  },
  avance: {
    label: "Avancé",
    cls: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    Icon: Zap,
  },
  boss: {
    label: "Défi Boss",
    cls: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    Icon: Flame,
  },
};

export default function AcademyLiveSessionPage() {
  const { sessionId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();

  const basePath = location.pathname.startsWith("/enseignant")
    ? "/enseignant/academie"
    : "/admin/academie";

  const [degreeId, setDegreeId] = useState(searchParams.get("degree_id") || "");
  const [groupId, setGroupId] = useState(searchParams.get("group_id") || "");

  const [activeTab, setActiveTab] = useState("riddle"); // riddle | guide | queue
  const [loading, setLoading] = useState(true);
  const [liveData, setLiveData] = useState(null);
  const [togglingLock, setTogglingLock] = useState(false);

  // Projector fullscreen mode for 5-min Riddle
  const [projectorMode, setProjectorMode] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showAnswer, setShowAnswer] = useState(false);

  // 5-min Riddle countdown timer (300s)
  const [riddleSeconds, setRiddleSeconds] = useState(300);
  const [riddleRunning, setRiddleRunning] = useState(false);

  // 15-min Teacher Guide countdown timer (900s)
  const [guideTotalSec, setGuideTotalSec] = useState(900);
  const [guideSeconds, setGuideSeconds] = useState(900);
  const [guideRunning, setGuideRunning] = useState(false);

  // Validation Queue state
  const [reviewingId, setReviewingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectFeedback, setRejectFeedback] = useState("");

  const fetchLive = useCallback(
    async (silent = false) => {
      if (!sessionId) return;
      if (!silent) setLoading(true);
      try {
        const res = await academyApi.getLiveSession(sessionId, {
          degree_id: degreeId || undefined,
          group_id: groupId || undefined,
        });
        setLiveData(res.data);
        const guideMin = Number(res.data?.session?.teacher_guide?.duration_minutes || 15);
        setGuideTotalSec(guideMin * 60);
      } catch (err) {
        if (!silent) {
          toast.error(err.response?.data?.message || "Impossible de charger le Mode Séance.");
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [sessionId, degreeId, groupId]
  );

  useEffect(() => {
    fetchLive(false);
  }, [fetchLive]);

  // Live polling every 4 seconds for Podium & Validation Queue
  useEffect(() => {
    const id = setInterval(() => {
      fetchLive(true);
    }, 4000);
    return () => clearInterval(id);
  }, [fetchLive]);

  // 5-min timer tick
  useEffect(() => {
    if (!riddleRunning) return undefined;
    const id = setInterval(() => {
      setRiddleSeconds((prev) => {
        if (prev <= 1) {
          setRiddleRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [riddleRunning]);

  // 15-min timer tick
  useEffect(() => {
    if (!guideRunning) return undefined;
    const id = setInterval(() => {
      setGuideSeconds((prev) => {
        if (prev <= 1) {
          setGuideRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [guideRunning]);

  const filteredGroups = useMemo(() => {
    const all = liveData?.groups || [];
    if (!degreeId) return all;
    return all.filter((g) => String(g.degree_id) === String(degreeId));
  }, [liveData, degreeId]);

  const session = liveData?.session;
  const riddle = session?.logic_riddle || null;
  const guide = session?.teacher_guide || null;
  const podium = liveData?.podium || { top3: [], all_solvers: [], solved_count: 0 };
  const queue = liveData?.queue || { pending_count: 0, pending: [], recent_reviewed: [] };

  const handleToggleLock = async () => {
    const scopeType = groupId ? "group" : "degree";
    const targetId = groupId ? Number(groupId) : Number(degreeId);
    if (!targetId || !session) {
      toast.error("Sélectionnez une classe ou un groupe pour verrouiller/déverrouiller.");
      return;
    }

    const nextStatus = session.scope_status === "unlocked" ? "locked" : "unlocked";
    setTogglingLock(true);
    try {
      const res = await academyApi.setSessionAccess(session.id, {
        scope_type: scopeType,
        target_id: targetId,
        status: nextStatus,
      });
      toast.success(res.data?.message || "Statut de la séance mis à jour.");
      await fetchLive(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors de la mise à jour.");
    } finally {
      setTogglingLock(false);
    }
  };

  const handleValidateSubmission = async (sub) => {
    setReviewingId(sub.id);
    try {
      const res = await academyApi.reviewSubmission(sub.id, { decision: "validate" });
      toast.success(res.data?.message || "Tâche validée !");
      await fetchLive(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de valider cette soumission.");
    } finally {
      setReviewingId(null);
    }
  };

  const handleRejectSubmission = async (sub) => {
    if (!rejectFeedback.trim()) {
      toast.error("Écrivez un petit commentaire pour aider l'élève à corriger.");
      return;
    }
    setReviewingId(sub.id);
    try {
      const res = await academyApi.reviewSubmission(sub.id, {
        decision: "reject",
        feedback: rejectFeedback.trim(),
      });
      toast.success(res.data?.message || "Renvoyée à l'élève.");
      setRejectingId(null);
      setRejectFeedback("");
      await fetchLive(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors du renvoi.");
    } finally {
      setReviewingId(null);
    }
  };

  const elapsedGuideSec = Math.max(0, guideTotalSec - guideSeconds);
  const riddleProgress = Math.round(((300 - riddleSeconds) / 300) * 100);
  const guideProgress = Math.round(((guideTotalSec - guideSeconds) / Math.max(1, guideTotalSec)) * 100);

  if (loading && !liveData) {
    return (
      <div className="p-8 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        Chargement du Mode Séance...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="p-6 space-y-3">
        <Button variant="outline" size="sm" onClick={() => navigate(basePath)}>
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Retour au contrôle Académie
        </Button>
        <p className="text-sm text-muted-foreground">Séance introuvable.</p>
      </div>
    );
  }

  /* ==================== PROJECTOR FULLSCREEN OVERLAY (5-MIN RIDDLE) ==================== */
  if (projectorMode) {
    const medals = ["🥇", "🥈", "🥉"];
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white p-6 sm:p-10 overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600">
              <Brain className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-widest text-indigo-300 font-semibold">
                Échauffement Logique — {session.title}
              </div>
              <h1 className="text-xl sm:text-3xl font-extrabold">
                {riddle?.title || "Énigme logique du jour"}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div
              className={`rounded-2xl border px-5 py-2.5 font-mono text-3xl sm:text-4xl font-black tracking-wider ${
                riddleSeconds === 0
                  ? "border-red-500 bg-red-950/70 text-red-300 animate-pulse"
                  : riddleSeconds <= 60
                  ? "border-amber-500 bg-amber-950/60 text-amber-300"
                  : "border-indigo-500/60 bg-indigo-950/50 text-indigo-200"
              }`}
            >
              {formatClock(riddleSeconds)}
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setRiddleRunning((r) => !r)}
            >
              {riddleRunning ? <Pause className="h-4 w-4 mr-1" /> : <Play className="h-4 w-4 mr-1" />}
              {riddleRunning ? "Pause" : "Lancer"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setRiddleRunning(false);
                setRiddleSeconds(300);
              }}
            >
              <RotateCcw className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-slate-700 bg-slate-900 text-white hover:bg-slate-800"
              onClick={() => setProjectorMode(false)}
            >
              <Minimize2 className="mr-1.5 h-4 w-4" /> Quitter projecteur
            </Button>
          </div>
        </div>

        {/* Progress bar */}
        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className={`h-full transition-all duration-500 ${
              riddleSeconds <= 60 ? "bg-amber-400" : "bg-indigo-500"
            }`}
            style={{ width: `${riddleProgress}%` }}
          />
        </div>

        <div className="mt-8 grid flex-1 grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Giant Riddle Prompt */}
          <div className="lg:col-span-8 space-y-6">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/90 p-7 sm:p-10 shadow-2xl space-y-5">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/20 px-4 py-1.5 text-sm font-bold text-amber-300">
                <Trophy className="h-4 w-4" /> +{riddle?.xp_reward || 30} XP pour la bonne réponse !
              </div>

              <p className="text-xl sm:text-3xl leading-relaxed font-medium text-slate-100">
                {riddle?.question || riddle?.prompt || "Aucune énigme configurée pour cette séance."}
              </p>

              <div className="flex flex-wrap gap-3 pt-4">
                {(riddle?.hint || (riddle?.hints || []).length > 0) && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowHint((v) => !v)}
                  >
                    <Lightbulb className="mr-1.5 h-4 w-4 text-amber-500" />
                    {showHint ? "Masquer l'indice" : "Afficher l'indice"}
                  </Button>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowAnswer((v) => !v)}
                >
                  {showAnswer ? <EyeOff className="mr-1.5 h-4 w-4" /> : <Eye className="mr-1.5 h-4 w-4" />}
                  {showAnswer ? "Masquer la solution" : "Révéler la solution"}
                </Button>
              </div>

              {showHint && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-950/40 p-4 text-lg text-amber-200">
                  <strong>Indice :</strong> {riddle?.hint || riddle?.hints?.[0]}
                </div>
              )}

              {showAnswer && (
                <div className="rounded-2xl border border-emerald-500/40 bg-emerald-950/40 p-5 space-y-2">
                  <div className="text-xl font-bold text-emerald-300">
                    Réponse : {(riddle?.accepted_answers || [])[0] || "—"}
                  </div>
                  {riddle?.explanation && (
                    <p className="text-base text-emerald-100/90 leading-relaxed">
                      {riddle.explanation}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Top 3 Podium */}
          <div className="lg:col-span-4 rounded-3xl border border-slate-800 bg-slate-900/90 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold flex items-center gap-2">
                <Trophy className="h-6 w-6 text-amber-400" />
                Podium en direct
              </h2>
              <span className="rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-bold text-indigo-300">
                {podium.solved_count} trouvé(s)
              </span>
            </div>

            {podium.top3.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-700 p-8 text-center text-slate-400 text-base">
                En attente du premier élève qui résout l’énigme...
              </div>
            ) : (
              <div className="space-y-3">
                {podium.top3.map((entry, idx) => (
                  <div
                    key={entry.student_id}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-4 ${
                      idx === 0
                        ? "border-amber-400/60 bg-amber-500/15"
                        : idx === 1
                        ? "border-slate-400/50 bg-slate-500/15"
                        : "border-orange-500/50 bg-orange-500/15"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-3xl">{medals[idx] || `#${entry.rank}`}</span>
                      <div className="min-w-0">
                        <div className="truncate text-lg font-bold">{entry.student_name}</div>
                        <div className="text-xs text-slate-400">
                          {entry.group_name || "Informatique"} · {entry.solved_time}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-xl bg-emerald-500/20 px-3 py-1 text-sm font-black text-emerald-300">
                      +{entry.xp_awarded} XP
                    </span>
                  </div>
                ))}
              </div>
            )}

            <p className="text-xs text-slate-500 text-center">
              Mise à jour automatique toutes les 4 secondes · Les élèves répondent depuis leur Espace Pratique
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ==================== NORMAL TEACHER LIVE WORKSPACE ==================== */
  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1500px] mx-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="sm" onClick={() => navigate(basePath)}>
            <ArrowLeft className="mr-1.5 h-4 w-4" />
            Contrôle
          </Button>
          <div>
            <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
              {session.track?.title} · Mode Séance en classe
            </div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              #{session.order_index} — {session.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={degreeId}
            onChange={(e) => {
              const v = e.target.value;
              setDegreeId(v);
              setGroupId("");
              const next = new URLSearchParams(searchParams);
              if (v) next.set("degree_id", v);
              else next.delete("degree_id");
              next.delete("group_id");
              setSearchParams(next, { replace: true });
            }}
            className="rounded-xl border border-input bg-background px-2.5 py-1.5 text-xs"
          >
            <option value="">Toutes les classes</option>
            {(liveData?.degrees || []).map((d) => (
              <option key={d.id} value={String(d.id)}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={groupId}
            onChange={(e) => {
              const v = e.target.value;
              setGroupId(v);
              const next = new URLSearchParams(searchParams);
              if (v) next.set("group_id", v);
              else next.delete("group_id");
              setSearchParams(next, { replace: true });
            }}
            className="rounded-xl border border-input bg-background px-2.5 py-1.5 text-xs"
          >
            <option value="">Tous les groupes</option>
            {filteredGroups.map((g) => (
              <option key={g.id} value={String(g.id)}>
                {g.name}
              </option>
            ))}
          </select>

          {(degreeId || groupId) && (
            <Button
              type="button"
              size="sm"
              disabled={togglingLock}
              onClick={handleToggleLock}
              className={
                session.scope_status === "unlocked"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : ""
              }
              variant={session.scope_status === "unlocked" ? "default" : "outline"}
            >
              {session.scope_status === "unlocked" ? (
                <Unlock className="mr-1.5 h-3.5 w-3.5" />
              ) : (
                <Lock className="mr-1.5 h-3.5 w-3.5" />
              )}
              {session.scope_status === "unlocked" ? "Ouverte" : "Verrouillée"}
            </Button>
          )}

          <Button type="button" variant="ghost" size="icon" onClick={() => fetchLive(true)} title="Actualiser">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* 3 Classroom Phase Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("riddle")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
            activeTab === "riddle"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-muted/60 text-muted-foreground hover:bg-muted"
          }`}
        >
          <Brain className="h-4 w-4" />
          1. Échauffement Logique (5 min)
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px]">
            {podium.solved_count}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("guide")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
            activeTab === "guide"
              ? "bg-amber-600 text-white shadow-sm"
              : "bg-muted/60 text-muted-foreground hover:bg-muted"
          }`}
        >
          <Presentation className="h-4 w-4" />
          2. Support Prof Privé (15 min)
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("queue")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
            activeTab === "queue"
              ? "bg-emerald-600 text-white shadow-sm"
              : "bg-muted/60 text-muted-foreground hover:bg-muted"
          }`}
        >
          <CheckSquare className="h-4 w-4" />
          3. File de validation (Temps réel)
          {queue.pending_count > 0 && (
            <span className="rounded-full bg-red-500 px-2 py-0.5 text-[11px] font-bold text-white">
              {queue.pending_count}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: 5-MIN LOGIC RIDDLE + PROJECTOR + LIVE PODIUM */}
      {activeTab === "riddle" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-7 rounded-2xl">
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <Brain className="h-5 w-5 text-indigo-500" />
                  {riddle?.title || "Énigme logique du jour"}
                </CardTitle>
                <CardDescription>
                  Cassez la fatigue en 5 min sans code · +{riddle?.xp_reward || 30} XP immédiats pour chaque élève qui trouve.
                </CardDescription>
              </div>
              <Button type="button" size="sm" onClick={() => setProjectorMode(true)}>
                <Maximize2 className="mr-1.5 h-4 w-4" />
                Mode Projecteur
              </Button>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Timer bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-muted/40 p-3">
                <div className="flex items-center gap-2.5">
                  <Clock className="h-5 w-5 text-indigo-500" />
                  <span className="font-mono text-2xl font-black">{formatClock(riddleSeconds)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={riddleRunning ? "secondary" : "default"}
                    onClick={() => setRiddleRunning((v) => !v)}
                  >
                    {riddleRunning ? <Pause className="mr-1 h-3.5 w-3.5" /> : <Play className="mr-1 h-3.5 w-3.5" />}
                    {riddleRunning ? "Pause" : "Démarrer 5:00"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setRiddleRunning(false);
                      setRiddleSeconds(300);
                    }}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-background p-4 text-sm sm:text-base leading-relaxed">
                {riddle?.question || riddle?.prompt || "Aucune énigme renseignée pour cette séance."}
              </div>

              {(riddle?.hint || (riddle?.hints || []).length > 0) && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  <strong>Indice :</strong> {riddle?.hint || riddle?.hints?.[0]}
                </div>
              )}

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200 space-y-1">
                <div>
                  <strong>Réponses acceptées (privé prof) :</strong>{" "}
                  {(riddle?.accepted_answers || []).join(" · ") || "—"}
                </div>
                {riddle?.explanation && (
                  <div>
                    <strong>Explication :</strong> {riddle.explanation}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5 rounded-2xl">
            <CardHeader>
              <CardTitle className="text-base flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  Podium en direct (Top 3)
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                  {podium.solved_count} / {liveData?.scope?.eligible_students_count ?? 0}
                </span>
              </CardTitle>
              <CardDescription>Actualisation automatique toutes les 4 secondes.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {podium.all_solvers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                  Aucun élève n’a encore trouvé la réponse. Déverrouillez la séance et lancez le chronomètre !
                </div>
              ) : (
                podium.all_solvers.map((entry, idx) => (
                  <div
                    key={entry.student_id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                      idx < 3
                        ? "border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20"
                        : "border-border bg-background"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-lg font-bold w-7 text-center">
                        {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : `#${entry.rank}`}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold">{entry.student_name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {entry.group_name || "Informatique"} · {entry.solved_time}
                        </div>
                      </div>
                    </div>
                    <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                      +{entry.xp_awarded} XP
                    </span>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: PRIVATE 15-MIN TEACHER GUIDE */}
      {activeTab === "guide" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/70 p-4 dark:border-amber-800 dark:bg-amber-950/30">
            <div className="flex items-center gap-2.5 text-amber-900 dark:text-amber-200">
              <ShieldAlert className="h-5 w-5 shrink-0" />
              <div>
                <div className="text-sm font-bold">Support Professeur Privé ({guide?.duration_minutes || 15} min chrono)</div>
                <div className="text-xs opacity-80">
                  Strictement réservé à l’enseignant — jamais exposé dans l’espace élève.
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-background px-3.5 py-1.5 font-mono text-xl font-black border border-border">
                {formatClock(guideSeconds)}
              </span>
              <Button
                type="button"
                size="sm"
                onClick={() => setGuideRunning((v) => !v)}
              >
                {guideRunning ? <Pause className="mr-1 h-3.5 w-3.5" /> : <Play className="mr-1 h-3.5 w-3.5" />}
                {guideRunning ? "Pause" : "Lancer 15:00"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  setGuideRunning(false);
                  setGuideSeconds(guideTotalSec);
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full transition-all duration-500 ${
                guideSeconds <= 180 ? "bg-red-500" : "bg-amber-500"
              }`}
              style={{ width: `${guideProgress}%` }}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Timed Steps & Notes */}
            <div className="lg:col-span-7 space-y-3">
              {Array.isArray(guide?.steps) && guide.steps.length > 0 ? (
                guide.steps.map((step, idx) => {
                  const range = parseStepRangeMinutes(step.time || step.minute);
                  const isActiveStep =
                    guideRunning &&
                    range &&
                    elapsedGuideSec >= range[0] &&
                    elapsedGuideSec < range[1];

                  return (
                    <Card
                      key={idx}
                      className={`rounded-2xl transition ${
                        isActiveStep
                          ? "border-amber-500 bg-amber-50/60 ring-2 ring-amber-400/40 dark:bg-amber-950/30"
                          : ""
                      }`}
                    >
                      <CardContent className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold">{step.phase || step.title}</span>
                          <span className="rounded-lg bg-muted px-2 py-0.5 font-mono text-xs font-semibold">
                            {step.time || step.minute}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">{step.notes}</p>
                      </CardContent>
                    </Card>
                  );
                })
              ) : guide?.markdown ? (
                <Card className="rounded-2xl">
                  <CardContent className="p-5">
                    <SimpleMarkdownBlock content={guide.markdown} />
                  </CardContent>
                </Card>
              ) : (
                <Card className="rounded-2xl border-dashed">
                  <CardContent className="p-8 text-center text-xs text-muted-foreground">
                    Aucun support prof renseigné pour cette séance.
                  </CardContent>
                </Card>
              )}

              {/* Common pitfalls */}
              {Array.isArray(guide?.common_pitfalls) && guide.common_pitfalls.length > 0 && (
                <Card className="rounded-2xl border-red-200 dark:border-red-900">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm flex items-center gap-2 text-red-700 dark:text-red-300">
                      <AlertTriangle className="h-4 w-4" />
                      Pièges classiques à anticiper
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="list-disc pl-5 space-y-1 text-xs sm:text-sm text-muted-foreground">
                      {guide.common_pitfalls.map((p, idx) => (
                        <li key={idx}>{p}</li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* Live Coding Demo */}
            <div className="lg:col-span-5">
              <Card className="rounded-2xl overflow-hidden">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <div>
                    <CardTitle className="text-sm">Exemple à coder en direct</CardTitle>
                    <CardDescription className="text-xs">Démo live VS Code pendant les 15 min</CardDescription>
                  </div>
                  {(guide?.live_demo_code || guide?.live_code_example) && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        navigator.clipboard?.writeText(guide.live_demo_code || guide.live_code_example);
                        toast.success("Code de démo copié !");
                      }}
                    >
                      <Copy className="mr-1.5 h-3.5 w-3.5" /> Copier
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  {guide?.live_demo_code || guide?.live_code_example ? (
                    <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 font-mono text-xs text-slate-100 leading-relaxed">
                      <code>{guide.live_demo_code || guide.live_code_example}</code>
                    </pre>
                  ) : (
                    <p className="text-xs text-muted-foreground">Aucun exemple de code enregistré.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: REAL-TIME VALIDATION QUEUE */}
      {activeTab === "queue" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">
                En attente de validation ({queue.pending_count})
              </h2>
              <span className="text-[11px] text-muted-foreground">
                Ordre d'arrivée (FIFO) · Auto-actualisé toutes les 4s
              </span>
            </div>

            {queue.pending.length === 0 ? (
              <Card className="rounded-2xl border-dashed">
                <CardContent className="p-10 text-center text-xs text-muted-foreground">
                  Aucune tâche en attente de validation pour le moment. Dès qu’un élève clique sur « Soumettre », sa carte apparaît ici !
                </CardContent>
              </Card>
            ) : (
              queue.pending.map((sub) => {
                const tier = TIER_STYLES[sub.task_tier] || TIER_STYLES.essentiel;
                const TierIcon = tier.Icon;
                const isRejecting = rejectingId === sub.id;

                return (
                  <Card key={sub.id} className="rounded-2xl border-indigo-200 dark:border-indigo-900">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold">{sub.student_name}</span>
                            {sub.group_name && (
                              <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                                {sub.group_name}
                              </span>
                            )}
                            <span className="text-[11px] text-muted-foreground">
                              soumis à {sub.submitted_time}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${tier.cls}`}>
                              <TierIcon className="h-3 w-3" /> {tier.label}
                            </span>
                            <span className="text-xs font-semibold">{sub.task_title}</span>
                            <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                              +{sub.task_xp} XP
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            disabled={reviewingId === sub.id}
                            onClick={() => handleValidateSubmission(sub)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl"
                          >
                            <CheckCircle2 className="mr-1.5 h-4 w-4" />
                            Valider (+{sub.task_xp} XP)
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={reviewingId === sub.id}
                            onClick={() => {
                              setRejectingId(isRejecting ? null : sub.id);
                              setRejectFeedback("");
                            }}
                            className="rounded-xl"
                          >
                            <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
                            Renvoyer
                          </Button>
                        </div>
                      </div>

                      {sub.submission_text && (
                        <pre className="max-h-48 overflow-auto rounded-xl bg-slate-950/95 p-3 font-mono text-xs text-slate-100 whitespace-pre-wrap">
                          {sub.submission_text}
                        </pre>
                      )}

                      {isRejecting && (
                        <div className="flex flex-wrap gap-2 pt-1">
                          <input
                            type="text"
                            value={rejectFeedback}
                            onChange={(e) => setRejectFeedback(e.target.value)}
                            placeholder="Commentaire de correction pour l'élève (ex: Pense à fermer ta balise </table>)..."
                            className="flex-1 min-w-[240px] rounded-xl border border-input bg-background px-3 py-1.5 text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={reviewingId === sub.id}
                            onClick={() => handleRejectSubmission(sub)}
                          >
                            Envoyer le retour
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>

          {/* Recent reviewed sidebar */}
          <Card className="lg:col-span-4 rounded-2xl">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Dernières validations</CardTitle>
              <CardDescription className="text-xs">Historique récent de cette séance</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 max-h-[520px] overflow-y-auto">
              {queue.recent_reviewed.length === 0 ? (
                <p className="text-xs text-muted-foreground py-4 text-center">
                  Aucune tâche évaluée pour l'instant.
                </p>
              ) : (
                queue.recent_reviewed.map((sub) => (
                  <div key={sub.id} className="rounded-xl border border-border p-2.5 text-xs space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{sub.student_name}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          sub.status === "validated"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                        }`}
                      >
                        {sub.status === "validated" ? `+${sub.xp_awarded} XP` : "À corriger"}
                      </span>
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">{sub.task_title}</div>
                    {sub.teacher_feedback && (
                      <div className="text-[11px] italic text-muted-foreground">« {sub.teacher_feedback} »</div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
