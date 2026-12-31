import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import {
  BookOpen,
  Brain,
  CheckCircle2,
  Crown,
  Flame,
  Gamepad2,
  Layers,
  ListTodo,
  Loader2,
  Pencil,
  Play,
  Plus,
  Presentation,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  Unlock,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import AcademyTaskEditorModal from "./AcademyTaskEditorModal";
import AcademySessionEditorModal from "./AcademySessionEditorModal";
import AcademyStudentDrawer from "./AcademyStudentDrawer";
import AcademyLeaderboardSection from "./AcademyLeaderboardSection";
import AcademyFraudsSection from "./AcademyFraudsSection";
import SessionLockSwitch from "./teacher/SessionLockSwitch";
import StudentQuickPanel from "./teacher/StudentQuickPanel";
import InformatiqueAccessManagerModal from "../informatique/InformatiqueAccessManagerModal";

export default function AcademyControlPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const basePath = location.pathname.startsWith("/enseignant")
    ? "/enseignant/academie"
    : "/admin/academie";

  const [pageSection, setPageSection] = useState(() => {
    const t = searchParams.get("tab");
    if (t === "classements") return "classements";
    if (t === "fraudes") return "fraudes";
    return "control";
  });

  const switchSection = (next) => {
    setPageSection(next);
    const params = new URLSearchParams(searchParams);
    if (next === "classements" || next === "fraudes") params.set("tab", next);
    else params.delete("tab");
    setSearchParams(params, { replace: true });
  };

  const [loadingCtx, setLoadingCtx] = useState(true);
  const [loadingMatrix, setLoadingMatrix] = useState(false);

  const [tracks, setTracks] = useState([]);
  const [degrees, setDegrees] = useState([]);
  const [groups, setGroups] = useState([]);
  const [totalEligible, setTotalEligible] = useState(0);

  const [selectedTrackId, setSelectedTrackId] = useState("");
  const [selectedDegreeId, setSelectedDegreeId] = useState("");
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");

  const [matrix, setMatrix] = useState(null);
  const [togglingSessionIds, setTogglingSessionIds] = useState({});

  // Modals & Drawers
  const [newTrackOpen, setNewTrackOpen] = useState(false);
  const [newTrackForm, setNewTrackForm] = useState({
    title: "",
    language: "python",
    description: "",
  });
  const [savingTrack, setSavingTrack] = useState(false);

  const [sessionModalOpen, setSessionModalOpen] = useState(false);
  const [editingSession, setEditingSession] = useState(null);

  const [taskModalSessionId, setTaskModalSessionId] = useState(null);
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [accessModalOpen, setAccessModalOpen] = useState(false);

  const loadContext = useCallback(async (preserveSelection = false) => {
    try {
      const res = await academyApi.getContext();
      const d = res.data || {};
      const nextTracks = d.tracks || [];
      const nextDegrees = d.degrees || [];
      const nextGroups = d.groups || [];

      setTracks(nextTracks);
      setDegrees(nextDegrees);
      setGroups(nextGroups);
      setTotalEligible(d.total_eligible_students || 0);

      if (!preserveSelection) {
        if (nextTracks.length > 0) setSelectedTrackId(String(nextTracks[0].id));
        if (nextDegrees.length > 0) setSelectedDegreeId(String(nextDegrees[0].id));
      }
    } catch (err) {
      console.error(err);
      toast.error("Impossible de charger le cockpit Académie.");
    } finally {
      setLoadingCtx(false);
    }
  }, []);

  useEffect(() => {
    loadContext(false);
  }, [loadContext]);

  const loadMatrix = useCallback(async (silent = false) => {
    if (!selectedTrackId) {
      setMatrix(null);
      return;
    }
    if (!silent) setLoadingMatrix(true);
    try {
      const res = await academyApi.getMatrix(selectedTrackId, {
        degree_id: selectedDegreeId || undefined,
        group_id: selectedGroupId || undefined,
      });
      setMatrix(res.data);
    } catch (err) {
      console.error(err);
      if (!silent) toast.error("Erreur lors du chargement des séances et élèves.");
    } finally {
      if (!silent) setLoadingMatrix(false);
    }
  }, [selectedTrackId, selectedDegreeId, selectedGroupId]);

  useEffect(() => {
    loadMatrix(false);
  }, [loadMatrix]);

  const filteredGroups = useMemo(() => {
    if (!selectedDegreeId) return groups;
    return groups.filter((g) => String(g.degree_id) === String(selectedDegreeId));
  }, [groups, selectedDegreeId]);

  const sessions = matrix?.sessions || [];
  const students = matrix?.students || [];

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        (s.full_name || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.group_name || "").toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const taskModalSession = useMemo(
    () => sessions.find((s) => s.id === taskModalSessionId) || null,
    [sessions, taskModalSessionId]
  );

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const unlockedInScopeCount = useMemo(
    () => sessions.filter((s) => s.scope_status === "unlocked").length,
    [sessions]
  );

  const handleCreateTrack = async (e) => {
    e.preventDefault();
    if (!newTrackForm.title.trim()) {
      toast.error("Saisissez le titre du parcours.");
      return;
    }
    setSavingTrack(true);
    try {
      const res = await academyApi.createTrack(newTrackForm);
      const created = res.data?.data;
      toast.success("Parcours créé !");
      setNewTrackForm({ title: "", language: "python", description: "" });
      setNewTrackOpen(false);
      await loadContext(true);
      if (created?.id) setSelectedTrackId(String(created.id));
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors de la création du parcours.");
    } finally {
      setSavingTrack(false);
    }
  };

  const handleDeleteTrack = async (track) => {
    if (!window.confirm(`Supprimer le parcours « ${track.title} » et toutes ses séances ?`)) return;
    try {
      await academyApi.deleteTrack(track.id);
      toast.success("Parcours supprimé.");
      setSelectedTrackId("");
      await loadContext(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de supprimer le parcours.");
    }
  };

  /**
   * Instant Optimistic Toggle Switch (zero page reload!)
   */
  const handleToggleSessionAccess = async (session) => {
    const scopeType = selectedGroupId ? "group" : "degree";
    const targetId = selectedGroupId ? Number(selectedGroupId) : Number(selectedDegreeId);

    if (!targetId) {
      toast.error("Sélectionnez une classe ou un groupe avant de verrouiller/déverrouiller.");
      return;
    }

    const prevStatus = session.scope_status;
    const nextStatus = prevStatus === "unlocked" ? "locked" : "unlocked";

    // Optimistic UI update immediately
    setMatrix((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        sessions: (prev.sessions || []).map((s) =>
          s.id === session.id ? { ...s, scope_status: nextStatus } : s
        ),
      };
    });
    setTogglingSessionIds((prev) => ({ ...prev, [session.id]: true }));

    try {
      const res = await academyApi.setSessionAccess(session.id, {
        scope_type: scopeType,
        target_id: targetId,
        status: nextStatus,
      });
      toast.success(res.data?.message || (nextStatus === "unlocked" ? "Séance ouverte !" : "Séance verrouillée."));
      await loadMatrix(true); // silent sync of student effective states
    } catch (err) {
      // Rollback optimistic change on failure
      setMatrix((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          sessions: (prev.sessions || []).map((s) =>
            s.id === session.id ? { ...s, scope_status: prevStatus } : s
          ),
        };
      });
      toast.error(err.response?.data?.message || "Erreur lors de la mise à jour du verrou.");
    } finally {
      setTogglingSessionIds((prev) => {
        const next = { ...prev };
        delete next[session.id];
        return next;
      });
    }
  };

  const handleDeleteSession = async (session) => {
    if (!window.confirm(`Supprimer la séance « ${session.title} » et toutes ses tâches ?`)) return;
    try {
      await academyApi.deleteSession(session.id);
      toast.success("Séance supprimée.");
      await loadMatrix(true);
      await loadContext(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de supprimer la séance.");
    }
  };

  const activeTrack = tracks.find((t) => String(t.id) === String(selectedTrackId)) || null;
  const activeScopeLabel = selectedGroupId
    ? filteredGroups.find((g) => String(g.id) === String(selectedGroupId))?.name || "Groupe"
    : selectedDegreeId
    ? `Classe entière · ${degrees.find((d) => String(d.id) === String(selectedDegreeId))?.name || ""}`
    : "Sélectionnez une classe";

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Cockpit Hero Bar */}
      <div className="relative overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-5 sm:p-6 text-white shadow-xl">
        <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-indigo-500/20 blur-3xl" />

        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-indigo-400/30 bg-indigo-500/20 shadow-inner">
              <Gamepad2 className="h-6 w-6 text-indigo-200" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
                <Sparkles className="h-3 w-3 text-amber-300" />
                Cockpit de Classe · Académie Pratique & Gamifiée
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Pilotage des Séances, Verrous & Défis
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200">
              <Unlock className="h-4 w-4 text-emerald-300" />
              <span>
                {unlockedInScopeCount}/{sessions.length} ouverte(s)
              </span>
            </div>
            <button
              type="button"
              onClick={() => setAccessModalOpen(true)}
              title="Gérer les accès Informatique & Académie par groupe, élève ou enseignant"
              className="flex items-center gap-2 rounded-2xl border border-sky-400/40 bg-sky-500/20 hover:bg-sky-500/30 px-3.5 py-2 text-xs font-bold text-sky-100 transition cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4 text-sky-300" />
              <span>Accès Info ({totalEligible})</span>
            </button>
            <Button
              type="button"
              size="sm"
              onClick={() => setNewTrackOpen((v) => !v)}
              className="rounded-xl bg-white text-slate-900 hover:bg-indigo-50 font-bold"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Nouveau parcours
            </Button>
          </div>
        </div>

        {/* Top-Level Section Switcher: Pilotage & Séances | Classements */}
        <div className="relative mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => switchSection("control")}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer ${
              pageSection === "control"
                ? "bg-white text-slate-950 shadow-sm"
                : "bg-white/10 text-indigo-100 hover:bg-white/15"
            }`}
          >
            <Layers className="h-4 w-4" />
            Pilotage & Séances
          </button>
          <button
            type="button"
            onClick={() => switchSection("classements")}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer ${
              pageSection === "classements"
                ? "bg-amber-400 text-slate-950 shadow-sm"
                : "bg-white/10 text-amber-200 hover:bg-white/15"
            }`}
          >
            <Trophy className="h-4 w-4" />
            Classements (Groupes · Classes · Étudiants)
          </button>
          <button
            type="button"
            onClick={() => switchSection("fraudes")}
            className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-xs font-extrabold transition-all cursor-pointer ${
              pageSection === "fraudes"
                ? "bg-red-500 text-white shadow-sm"
                : "bg-white/10 text-red-200 hover:bg-white/15"
            }`}
          >
            <ShieldAlert className="h-4 w-4" />
            Fraudes & Pénalités (Lever / Solde XP)
          </button>
        </div>
      </div>

      {/* SECTION CLASSEMENTS (ADMIN & PROF INFORMATIQUE) */}
      {pageSection === "classements" && (
        <AcademyLeaderboardSection
          defaultDegreeId={selectedDegreeId}
          defaultGroupId={selectedGroupId}
        />
      )}

      {/* SECTION FRAUDES & PÉNALITÉS (ESPACE DÉDIÉ POUR LEVER LES FRAUDES & RESTAURER L'XP) */}
      {pageSection === "fraudes" && (
        <AcademyFraudsSection
          degrees={degrees}
          groups={groups}
          defaultDegreeId={selectedDegreeId}
          defaultGroupId={selectedGroupId}
          onChanged={() => loadMatrix(true)}
        />
      )}

      {pageSection === "control" && (
      <>

      {/* Inline New Track Form */}
      {newTrackOpen && (
        <Card className="rounded-3xl border-indigo-300 shadow-md dark:border-indigo-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-bold">Créer un nouveau parcours évolutif</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateTrack} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium mb-1">Titre du parcours *</label>
                <input
                  type="text"
                  required
                  value={newTrackForm.title}
                  onChange={(e) => setNewTrackForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Ex: JavaScript Interactif"
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium mb-1">Langage</label>
                <select
                  value={newTrackForm.language}
                  onChange={(e) => setNewTrackForm((p) => ({ ...p, language: e.target.value }))}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                >
                  <option value="python">Python</option>
                  <option value="html_css">HTML / CSS</option>
                  <option value="javascript">JavaScript</option>
                  <option value="general">Général</option>
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-xs font-medium mb-1">Description (optionnel)</label>
                <input
                  type="text"
                  value={newTrackForm.description}
                  onChange={(e) => setNewTrackForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Objectif pédagogique du parcours..."
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2 flex gap-1.5">
                <Button type="submit" size="sm" disabled={savingTrack} className="flex-1 rounded-xl">
                  {savingTrack ? "..." : "Créer"}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setNewTrackOpen(false)}>
                  Annuler
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Fast Cockpit Filter Bar: Tracks + Class + Group */}
      <div className="rounded-3xl border border-border/80 bg-card p-4 shadow-xs">
        {loadingCtx ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
            Chargement des parcours, classes et groupes...
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            {/* Track Switcher Pills */}
            <div className="lg:col-span-6">
              <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-2">
                <Layers className="h-3.5 w-3.5 text-indigo-500" />
                Parcours
              </label>
              {tracks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                  Aucun parcours. Cliquez sur « Nouveau parcours ».
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {tracks.map((t) => {
                    const active = String(t.id) === String(selectedTrackId);
                    const isWeb = t.language === "html_css";
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedTrackId(String(t.id))}
                        className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all ${
                          active
                            ? isWeb
                              ? "border-sky-600 bg-sky-600 text-white shadow-sm"
                              : "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                            : "border-border bg-background text-foreground hover:border-indigo-300 hover:bg-muted/60"
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>{t.title}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                            active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {t.sessions_count ?? 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Class Selector */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Classe / Niveau
              </label>
              <select
                value={selectedDegreeId}
                onChange={(e) => {
                  setSelectedDegreeId(e.target.value);
                  setSelectedGroupId("");
                }}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
              >
                <option value="">-- Toutes les classes --</option>
                {degrees.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.name} ({d.eligible_students_count} Info)
                  </option>
                ))}
              </select>
            </div>

            {/* Group Selector */}
            <div className="lg:col-span-3">
              <label className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground mb-1.5">
                Groupe ciblé (max 12)
              </label>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
              >
                <option value="">Toute la classe sélectionnée</option>
                {filteredGroups.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.name} ({g.eligible_students_count}/{g.max_capacity})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Main Split Workspace: Left Sessions List | Right Gestion Individuelle */}
      {activeTrack && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Ordered Sessions with Instant Toggle Switches */}
          <div className="xl:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold flex flex-wrap items-center gap-2">
                  <span>{activeTrack.title}</span>
                  <span className="rounded-lg bg-indigo-500/10 px-2.5 py-0.5 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                    Cible : {activeScopeLabel}
                  </span>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Basculez l’interrupteur pour ouvrir ou verrouiller instantanément une séance, ou cliquez sur « Mode Séance » pour animer le cours.
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  className="rounded-xl"
                  onClick={() => {
                    setEditingSession(null);
                    setSessionModalOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 h-3.5 w-3.5" />
                  Ajouter une séance
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-red-600 hover:text-red-700"
                  title="Supprimer ce parcours"
                  onClick={() => handleDeleteTrack(activeTrack)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {loadingMatrix ? (
              <Card className="rounded-3xl">
                <CardContent className="p-10 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                  Chargement des séances...
                </CardContent>
              </Card>
            ) : sessions.length === 0 ? (
              <Card className="rounded-3xl border-dashed">
                <CardContent className="p-10 text-center space-y-3">
                  <p className="text-sm font-bold">Aucune séance dans « {activeTrack.title} »</p>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setEditingSession(null);
                      setSessionModalOpen(true);
                    }}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Créer la séance #1
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {sessions.map((s) => {
                  const isUnlocked = s.scope_status === "unlocked";
                  const tiers = s.tasks_count_by_tier || { essentiel: 0, avance: 0, boss: 0 };

                  return (
                    <motion.div
                      key={s.id}
                      layout
                      className={`rounded-2xl border p-4 transition-all duration-200 ${
                        isUnlocked
                          ? "border-emerald-400/70 bg-gradient-to-r from-emerald-50/50 via-card to-card shadow-sm dark:border-emerald-700/70 dark:from-emerald-950/20"
                          : "border-border/80 bg-card hover:border-indigo-300/60 hover:shadow-xs"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl text-xs font-black ${
                                isUnlocked
                                  ? "bg-emerald-600 text-white shadow-xs"
                                  : "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300"
                              }`}
                            >
                              {s.order_index}
                            </span>
                            <h3 className="text-sm sm:text-base font-extrabold tracking-tight">
                              {s.title}
                            </h3>
                            <span className="text-[11px] text-muted-foreground">
                              {s.duration_minutes} min
                            </span>
                          </div>

                          {/* Pedagogical readiness chips */}
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-medium ${
                                s.logic_riddle?.question || s.logic_riddle?.prompt
                                  ? "bg-purple-500/10 text-purple-700 dark:text-purple-300"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <Brain className="h-3 w-3" />
                              {s.logic_riddle?.question || s.logic_riddle?.prompt ? "Énigme 5m" : "Sans énigme"}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-medium ${
                                s.teacher_guide?.markdown || (s.teacher_guide?.steps || []).length > 0
                                  ? "bg-amber-500/10 text-amber-800 dark:text-amber-300"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <Presentation className="h-3 w-3" />
                              {s.teacher_guide?.markdown || (s.teacher_guide?.steps || []).length > 0
                                ? "Guide 15m"
                                : "Sans guide"}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-medium ${
                                s.student_memo
                                  ? "bg-sky-500/10 text-sky-700 dark:text-sky-300"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              <BookOpen className="h-3 w-3" />
                              {s.student_memo ? "Mémo" : "Sans mémo"}
                            </span>
                            {s.student_overrides_count > 0 && (
                              <span className="rounded-lg bg-indigo-500/15 px-2 py-0.5 font-bold text-indigo-700 dark:text-indigo-300">
                                {s.student_overrides_count} à la carte
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Instant Optimistic Lock/Unlock Switch */}
                        <SessionLockSwitch
                          unlocked={isUnlocked}
                          loading={Boolean(togglingSessionIds[s.id])}
                          disabled={!selectedDegreeId && !selectedGroupId}
                          onToggle={() => handleToggleSessionAccess(s)}
                        />
                      </div>

                      {/* Bottom strip: Tier counts + Fast Actions */}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-0.5 font-bold text-emerald-700 dark:text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> {tiers.essentiel} Essentiel
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-violet-500/10 px-2 py-0.5 font-bold text-violet-700 dark:text-violet-300">
                            <Zap className="h-3 w-3" /> {tiers.avance} Avancé
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 font-bold text-amber-800 dark:text-amber-300">
                            <Crown className="h-3 w-3" /> {tiers.boss} Boss
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            className="h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
                            onClick={() => {
                              const qs = new URLSearchParams();
                              if (selectedDegreeId) qs.set("degree_id", selectedDegreeId);
                              if (selectedGroupId) qs.set("group_id", selectedGroupId);
                              navigate(`${basePath}/seance/${s.id}${qs.toString() ? `?${qs.toString()}` : ""}`);
                            }}
                          >
                            <Play className="mr-1.5 h-3.5 w-3.5" />
                            Mode Séance
                          </Button>

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-xl text-xs"
                            onClick={() => setTaskModalSessionId(s.id)}
                          >
                            <ListTodo className="mr-1.5 h-3.5 w-3.5" />
                            Tâches ({s.tasks_count})
                          </Button>

                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 rounded-xl"
                            title="Modifier la séance"
                            onClick={() => {
                              setEditingSession(s);
                              setSessionModalOpen(true);
                            }}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>

                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 rounded-xl text-red-600 hover:text-red-700"
                            title="Supprimer la séance"
                            onClick={() => handleDeleteSession(s)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Clean Gestion Individuelle Panel */}
          <div className="xl:col-span-4 xl:sticky xl:top-4">
            <StudentQuickPanel
              students={filteredStudents}
              sessionsCount={sessions.length}
              search={studentSearch}
              onSearchChange={setStudentSearch}
              onSelectStudent={setSelectedStudentId}
            />
          </div>
        </div>
      )}
      </>
      )}

      {/* Modals & Animated Student Control Drawer */}
      <AcademySessionEditorModal
        trackId={selectedTrackId}
        session={editingSession}
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        onSaved={async () => {
          await loadMatrix(true);
          await loadContext(true);
        }}
      />

      <AcademyTaskEditorModal
        session={taskModalSession}
        open={Boolean(taskModalSession)}
        onClose={() => setTaskModalSessionId(null)}
        onChanged={() => loadMatrix(true)}
      />

      <AcademyStudentDrawer
        student={selectedStudent}
        sessions={sessions}
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudentId(null)}
        onChanged={() => loadMatrix(true)}
      />

      <InformatiqueAccessManagerModal
        open={accessModalOpen}
        onClose={() => setAccessModalOpen(false)}
        onUpdated={async () => {
          await loadContext(true);
          await loadMatrix(true);
        }}
      />
    </div>
  );
}
