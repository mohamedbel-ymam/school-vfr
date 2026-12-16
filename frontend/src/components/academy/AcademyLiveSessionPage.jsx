import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  Brain,
  CheckSquare,
  Loader2,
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
              <SessionLockSwitch
                unlocked={session.scope_status === "unlocked"}
                loading={togglingLock}
                onToggle={handleToggleLock}
              />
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
        />
      )}
    </div>
  );
}
