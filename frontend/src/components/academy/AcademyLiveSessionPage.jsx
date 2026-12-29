import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Brain,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  LifeBuoy,
  Lightbulb,
  Loader2,
  Lock,
  LockOpen,
  Presentation,
  Radio,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import SessionLockSwitch from "./teacher/SessionLockSwitch";
import RiddleProjectorTab from "./teacher/live/RiddleProjectorTab";
import TeacherGuide15mTab from "./teacher/live/TeacherGuide15mTab";
import ValidationQueueTab from "./teacher/live/ValidationQueueTab";

/**
 * Modular Teacher Classroom Cockpit ("Mode Séance") orchestrating 3 independent phase tabs:
 * 1. RiddleProjectorTab  (5-min logic warmup + fullscreen projector + live Top 3 podium)
 * 2. TeacherGuide15mTab  (15-min private course checklist + chrono + VS Code live demo + pitfalls)
 * 3. ValidationQueueTab  (Real-time FIFO submission queue + 1-click Validate +XP / Reject)
 */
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
  const [togglingDebugCenter, setTogglingDebugCenter] = useState(false);
  const [togglingTaskHintId, setTogglingTaskHintId] = useState(null);
  const [showTaskHintsBar, setShowTaskHintsBar] = useState(false);

  // Timers kept at shell level so switching tabs never resets running classroom timers!
  const [riddleTotalSec, setRiddleTotalSec] = useState(300);
  const [riddleSeconds, setRiddleSeconds] = useState(300);
  const [riddleRunning, setRiddleRunning] = useState(false);

  const [guideTotalSec, setGuideTotalSec] = useState(900);
  const [guideSeconds, setGuideSeconds] = useState(900);
  const [guideRunning, setGuideRunning] = useState(false);

  const [reviewingId, setReviewingId] = useState(null);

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

        if (!silent) {
          const rSec = Number(res.data?.session?.logic_riddle?.duration_seconds || 300);
          setRiddleTotalSec(rSec);
          setRiddleSeconds(rSec);

          const gSec = Number(res.data?.session?.teacher_guide?.duration_minutes || 15) * 60;
          setGuideTotalSec(gSec);
          setGuideSeconds(gSec);
        }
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
    const id = setInterval(() => fetchLive(true), 4000);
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
  const podium = liveData?.podium || { top3: [], all_solvers: [], solved_count: 0 };
  const queue = liveData?.queue || { pending_count: 0, pending: [], recent_reviewed: [] };
  const helpAccess = liveData?.help_access || {
    debug_center_open: false,
    debug_guides_count: 0,
    task_hints_open: {},
    task_hints_count: {},
  };

  // Optimistic instant lock switch
  const handleToggleLock = async () => {
    const scopeType = groupId ? "group" : "degree";
    const targetId = groupId ? Number(groupId) : Number(degreeId);
    if (!targetId || !session) {
      toast.error("Sélectionnez une classe ou un groupe pour verrouiller/déverrouiller.");
      return;
    }

    const prevStatus = session.scope_status;
    const nextStatus = prevStatus === "unlocked" ? "locked" : "unlocked";

    setLiveData((prev) =>
      prev ? { ...prev, session: { ...prev.session, scope_status: nextStatus } } : prev
    );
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
      setLiveData((prev) =>
        prev ? { ...prev, session: { ...prev.session, scope_status: prevStatus } } : prev
      );
      toast.error(err.response?.data?.message || "Erreur lors de la mise à jour.");
    } finally {
      setTogglingLock(false);
    }
  };

  // Optimistic 1-click toggle: Open/Close Session Debug Center for selected Group or Class
  const handleToggleDebugCenter = async () => {
    const scopeType = groupId ? "group" : "degree";
    const targetId = groupId ? Number(groupId) : Number(degreeId);
    if (!targetId || !session) {
      toast.error("Sélectionnez d'abord une classe ou un groupe pour ouvrir le Centre de Débogage.");
      return;
    }

    const prevOpen = Boolean(helpAccess.debug_center_open);
    const nextOpen = !prevOpen;

    setLiveData((prev) =>
      prev
        ? {
            ...prev,
            help_access: {
              ...(prev.help_access || {}),
              debug_center_open: nextOpen,
            },
          }
        : prev
    );
    setTogglingDebugCenter(true);

    try {
      const res = await academyApi.toggleHelpAccess({
        scope_type: scopeType,
        target_id: targetId,
        academy_session_id: session.id,
        is_open: nextOpen,
      });
      toast.success(res.data?.message || (nextOpen ? "Centre de Débogage ouvert." : "Centre de Débogage verrouillé."));
      await fetchLive(true);
    } catch (err) {
      setLiveData((prev) =>
        prev
          ? {
              ...prev,
              help_access: {
                ...(prev.help_access || {}),
                debug_center_open: prevOpen,
              },
            }
          : prev
      );
      toast.error(err.response?.data?.message || "Impossible de modifier l'accès au Centre de Débogage.");
    } finally {
      setTogglingDebugCenter(false);
    }
  };

  // Optimistic 1-click toggle: Open/Close Progressive Hints for a specific Task
  const handleToggleTaskHints = async (task) => {
    const scopeType = groupId ? "group" : "degree";
    const targetId = groupId ? Number(groupId) : Number(degreeId);
    if (!targetId || !task) {
      toast.error("Sélectionnez d'abord une classe ou un groupe pour ouvrir les indices de cette tâche.");
      return;
    }

    const key = String(task.id);
    const prevOpen = Boolean(helpAccess.task_hints_open?.[key]);
    const nextOpen = !prevOpen;

    setLiveData((prev) =>
      prev
        ? {
            ...prev,
            help_access: {
              ...(prev.help_access || {}),
              task_hints_open: {
                ...(prev.help_access?.task_hints_open || {}),
                [key]: nextOpen,
              },
            },
          }
        : prev
    );
    setTogglingTaskHintId(task.id);

    try {
      const res = await academyApi.toggleHelpAccess({
        scope_type: scopeType,
        target_id: targetId,
        academy_session_task_id: task.id,
        is_open: nextOpen,
      });
      toast.success(
        res.data?.message ||
          (nextOpen
            ? `Indices ouverts pour « ${task.title} ».`
            : `Indices verrouillés pour « ${task.title} ».`)
      );
      await fetchLive(true);
    } catch (err) {
      setLiveData((prev) =>
        prev
          ? {
              ...prev,
              help_access: {
                ...(prev.help_access || {}),
                task_hints_open: {
                  ...(prev.help_access?.task_hints_open || {}),
                  [key]: prevOpen,
                },
              },
            }
          : prev
      );
      toast.error(err.response?.data?.message || "Impossible de modifier l'accès aux indices.");
    } finally {
      setTogglingTaskHintId(null);
    }
  };

  // Optimistic 1-click validation (+XP)
  const handleValidateSubmission = async (sub) => {
    setReviewingId(sub.id);
    try {
      const res = await academyApi.reviewSubmission(sub.id, { decision: "validate" });
      toast.success(res.data?.message || `Validée ! +${sub.task_xp} XP`);
      await fetchLive(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de valider cette soumission.");
    } finally {
      setReviewingId(null);
    }
  };

  const handleRejectSubmission = async (sub, feedback) => {
    setReviewingId(sub.id);
    try {
      const res = await academyApi.reviewSubmission(sub.id, {
        decision: "reject",
        feedback,
      });
      toast.success(res.data?.message || "Renvoyée à l'élève.");
      await fetchLive(true);
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors du renvoi.");
      return false;
    } finally {
      setReviewingId(null);
    }
  };

  const handleFraudSubmission = async (sub, feedback, baseXp) => {
    setReviewingId(sub.id);
    try {
      const res = await academyApi.reviewSubmission(sub.id, {
        decision: "fraud",
        feedback,
        base_xp: Number(baseXp) > 0 ? Number(baseXp) : undefined,
      });
      toast.error(res.data?.message || `Fraude enregistrée (-${(Number(baseXp) || sub.task_xp) * 2} XP).`);
      await fetchLive(true);
      return true;
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible d'enregistrer la fraude.");
      return false;
    } finally {
      setReviewingId(null);
    }
  };

  const handleLiftFraudSubmission = async (sub) => {
    if (!window.confirm(`Lever la fraude sur « ${sub.task_title} » et restituer +${sub.fraud_penalty_xp || 0} XP à ${sub.student_name} ?`)) {
      return;
    }
    setReviewingId(sub.id);
    try {
      const res = await academyApi.liftSubmissionFraud(sub.id);
      toast.success(res.data?.message || `Fraude levée (+${sub.fraud_penalty_xp || 0} XP restitués).`);
      await fetchLive(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de lever la fraude.");
    } finally {
      setReviewingId(null);
    }
  };

  if (loading && !liveData) {
    return (
      <div className="p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
        Chargement du Cockpit de Séance...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="p-6 space-y-3">
        <Button variant="outline" size="sm" onClick={() => navigate(basePath)}>
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Retour au Cockpit
        </Button>
        <p className="text-sm text-muted-foreground">Séance introuvable.</p>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1550px] mx-auto">
      {/* Cockpit Header Bar */}
      <div className="rounded-3xl border border-border/80 bg-card p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl shrink-0"
              onClick={() => navigate(basePath)}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Cockpit
            </Button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <Radio className="h-3 w-3 animate-pulse" /> LIVE
                </span>
                <span>·</span>
                <span className="truncate">{session.track?.title}</span>
              </div>
              <h1 className="truncate text-base sm:text-xl font-extrabold tracking-tight">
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
              className="rounded-xl border border-input bg-background px-2.5 py-1.5 text-xs font-medium"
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
              className="rounded-xl border border-input bg-background px-2.5 py-1.5 text-xs font-medium"
            >
              <option value="">Tous les groupes</option>
              {filteredGroups.map((g) => (
                <option key={g.id} value={String(g.id)}>
                  {g.name}
                </option>
              ))}
            </select>

            {(degreeId || groupId) && (
              <>
                <SessionLockSwitch
                  unlocked={session.scope_status === "unlocked"}
                  loading={togglingLock}
                  onToggle={handleToggleLock}
                />

                {/* 1-click Teacher Toggle: Open/Close Session Debug Center */}
                <button
                  type="button"
                  disabled={togglingDebugCenter}
                  onClick={handleToggleDebugCenter}
                  title={
                    helpAccess.debug_center_open
                      ? "Cliquer pour refermer le Centre de Débogage pour ce groupe"
                      : "Cliquer pour ouvrir le Centre de Débogage (guides à XP) pour ce groupe"
                  }
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all ${
                    helpAccess.debug_center_open
                      ? "border-emerald-400 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/20 dark:border-emerald-700 dark:text-emerald-300"
                      : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                  } ${togglingDebugCenter ? "opacity-60 cursor-wait" : ""}`}
                >
                  <LifeBuoy className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Centre de Débogage ({groupId ? "Groupe" : "Classe"})
                  </span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      helpAccess.debug_center_open
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {helpAccess.debug_center_open ? "Ouvert" : "Fermé"}
                  </span>
                </button>
              </>
            )}

            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-xl"
              onClick={() => fetchLive(true)}
              title="Actualiser maintenant"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Per-Task Progressive Hints Teacher Control Strip */}
        {Array.isArray(session.tasks) && session.tasks.length > 0 && (() => {
          const openTasksCount = session.tasks.filter(
            (t) => Boolean(helpAccess.task_hints_open?.[String(t.id)])
          ).length;
          const totalHintsCount = session.tasks.reduce(
            (acc, t) => acc + Number(helpAccess.task_hints_count?.[String(t.id)] || 0),
            0
          );
          const hasScope = Boolean(degreeId || groupId);

          return (
            <div className="rounded-2xl border border-border/70 bg-muted/25 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => setShowTaskHintsBar((v) => !v)}
                className="flex w-full items-center justify-between gap-2 text-left"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                  <Lightbulb className="h-4 w-4 text-amber-500 shrink-0" />
                  <span>Contrôle des indices par tâche ({groupId ? "Groupe" : degreeId ? "Classe" : "Sélectionnez un groupe"})</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      openTasksCount > 0
                        ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {openTasksCount}/{session.tasks.length} ouvert(s)
                  </span>
                  <span className="text-[11px] font-normal text-muted-foreground">
                    · {totalHintsCount} indice(s) configuré(s) · {helpAccess.debug_guides_count || 0} guide(s) débogage
                  </span>
                </div>
                {showTaskHintsBar ? (
                  <ChevronUp className="h-4 w-4 text-muted-foreground shrink-0" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                )}
              </button>

              {showTaskHintsBar && (
                <div className="mt-3 pt-2.5 border-t border-border/60 space-y-2">
                  {!hasScope && (
                    <p className="text-[11px] text-amber-700 dark:text-amber-300">
                      Sélectionnez une classe ou un groupe en haut à droite pour ouvrir/fermer les indices d'une tâche précise.
                    </p>
                  )}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                    {session.tasks.map((task) => {
                      const key = String(task.id);
                      const isOpen = Boolean(helpAccess.task_hints_open?.[key]);
                      const hintCount = Number(helpAccess.task_hints_count?.[key] || 0);
                      const isBusy = togglingTaskHintId === task.id;

                      return (
                        <div
                          key={task.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 bg-background transition ${
                            isOpen
                              ? "border-amber-400/80 dark:border-amber-600/70"
                              : "border-border/80"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-foreground">
                              {task.title}
                            </div>
                            <div className="text-[10px] text-muted-foreground">
                              Palier {task.tier} · {hintCount} indice{hintCount > 1 ? "s" : ""}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={!hasScope || isBusy}
                            onClick={() => handleToggleTaskHints(task)}
                            className={`shrink-0 inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-extrabold transition ${
                              !hasScope
                                ? "border-border bg-muted/40 text-muted-foreground opacity-50 cursor-not-allowed"
                                : isOpen
                                ? "border-emerald-400 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:border-emerald-700 dark:text-emerald-300"
                                : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            {isBusy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : isOpen ? (
                              <LockOpen className="h-3 w-3" />
                            ) : (
                              <Lock className="h-3 w-3" />
                            )}
                            <span>💡 Indices : {isOpen ? "Ouverts" : "Fermés"}</span>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* 3 Ultra-Efficient Classroom Phase Tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-border/60">
          <button
            type="button"
            onClick={() => setActiveTab("riddle")}
            className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-left transition-all ${
              activeTab === "riddle"
                ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                : "border-border/70 bg-muted/40 text-muted-foreground hover:bg-muted"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Brain className="h-4 w-4 shrink-0" />
              <div>
                <div className="text-xs sm:text-sm font-extrabold">1. Projecteur Énigme</div>
                <div className={`text-[10px] ${activeTab === "riddle" ? "text-indigo-100" : "text-muted-foreground"}`}>
                  Échauffement 5 min + Podium
                </div>
              </div>
            </div>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-black ${
                activeTab === "riddle" ? "bg-white/20 text-white" : "bg-background text-foreground"
              }`}
            >
              {podium.solved_count}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("guide")}
            className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-left transition-all ${
              activeTab === "guide"
                ? "border-amber-500 bg-amber-600 text-white shadow-sm"
                : "border-border/70 bg-muted/40 text-muted-foreground hover:bg-muted"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Presentation className="h-4 w-4 shrink-0" />
              <div>
                <div className="text-xs sm:text-sm font-extrabold">2. Support Prof Privé</div>
                <div className={`text-[10px] ${activeTab === "guide" ? "text-amber-100" : "text-muted-foreground"}`}>
                  Checklist 15 min + Démo live
                </div>
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("queue")}
            className={`flex items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-left transition-all ${
              activeTab === "queue"
                ? "border-emerald-500 bg-emerald-600 text-white shadow-sm"
                : "border-border/70 bg-muted/40 text-muted-foreground hover:bg-muted"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <CheckSquare className="h-4 w-4 shrink-0" />
              <div>
                <div className="text-xs sm:text-sm font-extrabold">3. File de Validation</div>
                <div className={`text-[10px] ${activeTab === "queue" ? "text-emerald-100" : "text-muted-foreground"}`}>
                  Valider (+XP) ou renvoyer
                </div>
              </div>
            </div>
            {queue.pending_count > 0 && (
              <span className="rounded-full bg-red-500 px-2.5 py-0.5 text-xs font-black text-white shadow-xs">
                {queue.pending_count}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Active Phase Content */}
      {activeTab === "riddle" && (
        <RiddleProjectorTab
          session={session}
          podium={podium}
          eligibleCount={liveData?.scope?.eligible_students_count ?? 0}
          riddleSeconds={riddleSeconds}
          riddleRunning={riddleRunning}
          onToggleRun={() => setRiddleRunning((r) => !r)}
          onResetTimer={() => {
            setRiddleRunning(false);
            setRiddleSeconds(riddleTotalSec);
          }}
        />
      )}

      {activeTab === "guide" && (
        <TeacherGuide15mTab
          session={session}
          guideTotalSec={guideTotalSec}
          guideSeconds={guideSeconds}
          guideRunning={guideRunning}
          onToggleRun={() => setGuideRunning((r) => !r)}
          onResetTimer={() => {
            setGuideRunning(false);
            setGuideSeconds(guideTotalSec);
          }}
        />
      )}

      {activeTab === "queue" && (
        <ValidationQueueTab
          queue={queue}
          reviewingId={reviewingId}
          onValidate={handleValidateSubmission}
          onReject={handleRejectSubmission}
          onFraud={handleFraudSubmission}
          onLiftFraud={handleLiftFraudSubmission}
        />
      )}
    </div>
  );
}
