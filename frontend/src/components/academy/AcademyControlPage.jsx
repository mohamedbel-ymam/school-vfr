import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Gamepad2,
  Lock,
  Unlock,
  Plus,
  Pencil,
  Trash2,
  Users,
  ShieldAlert,
  ShieldCheck,
  Flame,
  Zap,
  CheckCircle2,
  ListTodo,
  Brain,
  Presentation,
  BookOpen,
  Trophy,
  Loader2,
  Search,
  Sparkles,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import AcademyTaskEditorModal from "./AcademyTaskEditorModal";
import AcademySessionEditorModal from "./AcademySessionEditorModal";
import AcademyStudentDrawer from "./AcademyStudentDrawer";

export default function AcademyControlPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith("/enseignant")
    ? "/enseignant/academie"
    : "/admin/academie";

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
  const [togglingSessionId, setTogglingSessionId] = useState(null);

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
      toast.error("Impossible de charger le tableau de bord Académie.");
    } finally {
      setLoadingCtx(false);
    }
  }, []);

  useEffect(() => {
    loadContext(false);
  }, [loadContext]);

  const loadMatrix = useCallback(async () => {
    if (!selectedTrackId) {
      setMatrix(null);
      return;
    }
    setLoadingMatrix(true);
    try {
      const res = await academyApi.getMatrix(selectedTrackId, {
        degree_id: selectedDegreeId || undefined,
        group_id: selectedGroupId || undefined,
      });
      setMatrix(res.data);
    } catch (err) {
      console.error(err);
      toast.error("Erreur lors du chargement des séances et élèves.");
    } finally {
      setLoadingMatrix(false);
    }
  }, [selectedTrackId, selectedDegreeId, selectedGroupId]);

  useEffect(() => {
    loadMatrix();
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
      if (created?.id) {
        setSelectedTrackId(String(created.id));
      }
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

  const handleToggleSessionAccess = async (session) => {
    const scopeType = selectedGroupId ? "group" : "degree";
    const targetId = selectedGroupId ? Number(selectedGroupId) : Number(selectedDegreeId);

    if (!targetId) {
      toast.error("Sélectionnez une classe ou un groupe avant de verrouiller/déverrouiller.");
      return;
    }

    const nextStatus = session.scope_status === "unlocked" ? "locked" : "unlocked";
    setTogglingSessionId(session.id);

    try {
      const res = await academyApi.setSessionAccess(session.id, {
        scope_type: scopeType,
        target_id: targetId,
        status: nextStatus,
      });
      toast.success(res.data?.message || "Accès mis à jour.");
      await loadMatrix();
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors de la mise à jour du verrou.");
    } finally {
      setTogglingSessionId(null);
    }
  };

  const handleDeleteSession = async (session) => {
    if (!window.confirm(`Supprimer la séance « ${session.title} » et toutes ses tâches ?`)) return;
    try {
      await academyApi.deleteSession(session.id);
      toast.success("Séance supprimée.");
      await loadMatrix();
      await loadContext(true);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de supprimer la séance.");
    }
  };

  const activeTrack = tracks.find((t) => String(t.id) === String(selectedTrackId)) || null;
  const activeScopeLabel = selectedGroupId
    ? `Groupe : ${filteredGroups.find((g) => String(g.id) === String(selectedGroupId))?.name || ""}`
    : selectedDegreeId
    ? `Classe entière : ${degrees.find((d) => String(d.id) === String(selectedDegreeId))?.name || ""}`
    : "Aucune cible sélectionnée";

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Gamepad2 className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Académie Pratique & Gamifiée — Contrôle Professeur
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Verrouillez/déverrouillez vos séances par groupe ou par élève, et gérez les tâches Essentiel / Avancé / Défis Boss.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-300 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            {totalEligible} élève(s) Informatique validé(s)
          </span>
          <Button type="button" size="sm" onClick={() => setNewTrackOpen((v) => !v)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Nouveau parcours
          </Button>
        </div>
      </div>

      {/* Inline New Track Form */}
      {newTrackOpen && (
        <Card className="rounded-2xl border-indigo-300 dark:border-indigo-800">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Créer un parcours (ex. Python vers Web, HTML/CSS)</CardTitle>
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
                  placeholder="Ex: Python vers Web"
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
                <Button type="submit" size="sm" disabled={savingTrack} className="flex-1">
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

      {/* Control Filters: Track + Class + Group */}
      <Card className="rounded-2xl">
        <CardContent className="p-4">
          {loadingCtx ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Chargement des parcours, classes et groupes...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              {/* Track selector pills / dropdown */}
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Parcours actif
                </label>
                {tracks.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
                    Aucun parcours créé. Cliquez sur « Nouveau parcours » pour commencer.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {tracks.map((t) => {
                      const active = String(t.id) === String(selectedTrackId);
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSelectedTrackId(String(t.id))}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                            active
                              ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                              : "border-border bg-background hover:bg-muted"
                          }`}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{t.title}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] ${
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

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Classe / Niveau
                </label>
                <select
                  value={selectedDegreeId}
                  onChange={(e) => {
                    setSelectedDegreeId(e.target.value);
                    setSelectedGroupId("");
                  }}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">-- Toutes les classes --</option>
                  {degrees.map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {d.name} ({d.eligible_students_count} inscrits Info)
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Groupe (max 12)
                </label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">Toute la classe sélectionnée</option>
                  {filteredGroups.map((g) => (
                    <option key={g.id} value={String(g.id)}>
                      {g.name} ({g.eligible_students_count}/{g.max_capacity} validés)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main Split Workspace: Left Sessions Lock/Unlock + Tasks | Right Eligible Informatique Students */}
      {activeTrack && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left: Ordered Sessions & Quick Lock/Unlock */}
          <div className="xl:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <span>Séances — {activeTrack.title}</span>
                  <span className="rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {activeScopeLabel}
                  </span>
                </h2>
                <p className="text-xs text-muted-foreground">
                  Cliquez sur 🔒 / 🔓 pour ouvrir ou verrouiller instantanément une séance pour cette cible.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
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
              <Card className="rounded-2xl">
                <CardContent className="p-8 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Chargement des séances...
                </CardContent>
              </Card>
            ) : sessions.length === 0 ? (
              <Card className="rounded-2xl border-dashed">
                <CardContent className="p-10 text-center space-y-3">
                  <p className="text-sm font-medium">Aucune séance dans « {activeTrack.title} »</p>
                  <p className="text-xs text-muted-foreground">
                    Créez votre première séance d'1h30 (Énigme 5 min + Support Prof 15 min + Tâches pratiques 1h10).
                  </p>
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
                    <Card
                      key={s.id}
                      className={`rounded-2xl transition ${
                        isUnlocked
                          ? "border-emerald-300/80 dark:border-emerald-800/80"
                          : "border-border"
                      }`}
                    >
                      <CardContent className="p-4 space-y-3">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-100 text-xs font-bold text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300">
                                {s.order_index}
                              </span>
                              <h3 className="text-sm font-bold">{s.title}</h3>
                              <span className="text-[11px] text-muted-foreground">
                                ({s.duration_minutes} min)
                              </span>
                            </div>

                            {/* Content readiness indicators */}
                            <div className="flex flex-wrap items-center gap-2 text-[11px]">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
                                  s.logic_riddle?.question || s.logic_riddle?.prompt
                                    ? "bg-purple-100 text-purple-800 dark:bg-purple-950/50 dark:text-purple-300"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                <Brain className="h-3 w-3" />
                                {s.logic_riddle?.question || s.logic_riddle?.prompt ? "Énigme prête" : "Sans énigme"}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
                                  s.teacher_guide?.markdown || (s.teacher_guide?.steps || []).length > 0
                                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                <Presentation className="h-3 w-3" />
                                {s.teacher_guide?.markdown || (s.teacher_guide?.steps || []).length > 0 ? "Support 15m prêt" : "Sans support prof"}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 ${
                                  s.student_memo
                                    ? "bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300"
                                    : "bg-muted text-muted-foreground"
                                }`}
                              >
                                <BookOpen className="h-3 w-3" />
                                {s.student_memo ? "Mémo prêt" : "Sans mémo"}
                              </span>
                            </div>
                          </div>

                          {/* Fast Lock / Unlock Button */}
                          <Button
                            type="button"
                            size="sm"
                            variant={isUnlocked ? "default" : "outline"}
                            disabled={togglingSessionId === s.id || (!selectedDegreeId && !selectedGroupId)}
                            onClick={() => handleToggleSessionAccess(s)}
                            className={`rounded-xl shrink-0 ${
                              isUnlocked
                                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                : "border-slate-300 hover:bg-muted"
                            }`}
                          >
                            {togglingSessionId === s.id ? (
                              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                            ) : isUnlocked ? (
                              <Unlock className="mr-1.5 h-3.5 w-3.5" />
                            ) : (
                              <Lock className="mr-1.5 h-3.5 w-3.5" />
                            )}
                            {isUnlocked ? "Déverrouillée" : "Verrouillée"}
                          </Button>
                        </div>

                        {/* Tasks breakdown + Action buttons */}
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                              <CheckCircle2 className="h-3 w-3" /> {tiers.essentiel} Essentiel
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-sky-50 px-2 py-0.5 font-semibold text-sky-700 dark:bg-sky-950/50 dark:text-sky-300">
                              <Zap className="h-3 w-3" /> {tiers.avance} Avancé
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                              <Flame className="h-3 w-3" /> {tiers.boss} Boss
                            </span>
                            {s.student_overrides_count > 0 && (
                              <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
                                {s.student_overrides_count} override(s) élève
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              className="h-7 text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
                              onClick={() => {
                                const qs = new URLSearchParams();
                                if (selectedDegreeId) qs.set("degree_id", selectedDegreeId);
                                if (selectedGroupId) qs.set("group_id", selectedGroupId);
                                navigate(`${basePath}/seance/${s.id}${qs.toString() ? `?${qs.toString()}` : ""}`);
                              }}
                            >
                              <Play className="mr-1 h-3 w-3" />
                              Mode Séance
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="h-7 text-xs"
                              onClick={() => setTaskModalSessionId(s.id)}
                            >
                              <ListTodo className="mr-1.5 h-3.5 w-3.5" />
                              Tâches ({s.tasks_count})
                            </Button>
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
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
                              className="h-7 w-7 text-red-600 hover:text-red-700"
                              title="Supprimer la séance"
                              onClick={() => handleDeleteSession(s)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Eligible Informatique Students List (Click for individual override/restriction) */}
          <div className="xl:col-span-5">
            <Card className="rounded-2xl">
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Users className="h-4 w-4 text-indigo-500" />
                      Élèves Informatique validés ({filteredStudents.length})
                    </CardTitle>
                    <CardDescription className="text-xs mt-0.5">
                      Seuls les élèves inscrits et approuvés dans l’espace informatique apparaissent ici. Cliquez sur un élève pour personnaliser son accès.
                    </CardDescription>
                  </div>
                </div>

                <div className="relative mt-2">
                  <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Rechercher un élève..."
                    className="w-full rounded-xl border border-input bg-background pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
              </CardHeader>

              <CardContent className="space-y-2 max-h-[600px] overflow-y-auto">
                {filteredStudents.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                    Aucun élève inscrit et validé dans l’espace informatique pour cette sélection.
                  </div>
                ) : (
                  filteredStudents.map((st) => {
                    const unlockedCount = Object.values(st.session_states || {}).filter(
                      (x) => x.unlocked
                    ).length;
                    const overridesCount = Object.values(st.session_states || {}).filter(
                      (x) => x.override !== null
                    ).length;

                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setSelectedStudentId(st.id)}
                        className={`w-full rounded-xl border p-3 text-left transition hover:border-indigo-400 hover:bg-muted/40 ${
                          st.academy_restricted
                            ? "border-red-300 bg-red-50/40 dark:border-red-900 dark:bg-red-950/20"
                            : "border-border bg-background"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-bold">{st.full_name}</span>
                              {st.academy_restricted && (
                                <span className="inline-flex items-center gap-0.5 rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:bg-red-950/70 dark:text-red-300">
                                  <ShieldAlert className="h-2.5 w-2.5" /> Restreint
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {st.group_name || st.degree_name || "Sans groupe"} · {unlockedCount}/{sessions.length} ouverte(s)
                              {overridesCount > 0 ? ` · ${overridesCount} à la carte` : ""}
                            </div>
                          </div>

                          <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                            <Trophy className="h-3 w-3" /> {st.academy_xp_points} XP
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Modals & Student Control Drawer */}
      <AcademySessionEditorModal
        trackId={selectedTrackId}
        session={editingSession}
        open={sessionModalOpen}
        onClose={() => setSessionModalOpen(false)}
        onSaved={async () => {
          await loadMatrix();
          await loadContext(true);
        }}
      />

      <AcademyTaskEditorModal
        session={taskModalSession}
        open={Boolean(taskModalSession)}
        onClose={() => setTaskModalSessionId(null)}
        onChanged={loadMatrix}
      />

      <AcademyStudentDrawer
        student={selectedStudent}
        sessions={sessions}
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudentId(null)}
        onChanged={loadMatrix}
      />
    </div>
  );
}
