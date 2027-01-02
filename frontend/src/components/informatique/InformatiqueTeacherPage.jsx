import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Terminal,
  Plus,
  Trash2,
  Save,
  Play,
  CheckCircle2,
  XCircle,
  ClipboardCheck,
  BookOpen,
  ShieldAlert,
  ArrowLeft,
  Eye,
  Loader2,
  Award,
  Settings2,
} from "lucide-react";

import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Card, CardContent } from "../ui/card";
import { Input } from "../ui/input";
import InformatiqueApi from "../../services/api/InformatiqueApi";
import CodeEditor from "./CodeEditor";
import HtmlCssSandbox from "./sandbox/HtmlCssSandbox";
import { runPythonInSandbox } from "./sandbox/pyodideRunner";
import { DashboardSkeleton, EmptyState } from "../dashboard/DashboardPrimitives";
import InformatiqueLanguagesModal from "./InformatiqueLanguagesModal";

const LANG_OPTIONS = [
  { value: "python", label: "Python 3" },
  { value: "html", label: "HTML5" },
  { value: "css", label: "CSS3" },
  { value: "html_css", label: "HTML + CSS" },
];

export default function InformatiqueTeacherPage() {
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState({ allowed: false, role: null, read_only: false });
  const [lessons, setLessons] = useState([]);
  const [classes, setClasses] = useState([]);
  const [activeTab, setActiveTab] = useState("lessons"); // 'lessons' | 'review'
  const [languagesModalOpen, setLanguagesModalOpen] = useState(false);

  // Lesson creation form
  const [showLessonForm, setShowLessonForm] = useState(false);
  const [lessonForm, setLessonForm] = useState({
    title: "",
    language: "python",
    class_id: "",
    documentation_md: "# Titre du cours\n\nExpliquez les notions clés ici...\n",
    step_title: "Étape 1 : Exemple guidé",
    step_explanation: "Observez cet exemple et cliquez sur Exécuter.",
    step_code: "print('Bonjour Informatique !')\n",
    is_published: true,
  });
  const [savingLesson, setSavingLesson] = useState(false);

  // Exercise creation form
  const [exLessonId, setExLessonId] = useState(null);
  const [exForm, setExForm] = useState({
    title: "",
    instructions_md: "Écrivez votre programme pour résoudre le problème demandé.",
    starter_python: "# Votre code ici\n",
    starter_html: "<section>\n  <h1>Titre</h1>\n</section>\n",
    starter_css: "body { font-family: system-ui, sans-serif; }\n",
    test_label: "La sortie ou la structure est conforme",
    test_type: "stdout_contains",
    test_value: "",
    test_selector: "h1",
    points: 20,
  });
  const [savingEx, setSavingEx] = useState(false);

  // Submission review & sandbox execution state
  const [selectedExId, setSelectedExId] = useState("");
  const [reviewExercise, setReviewExercise] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [selectedSubId, setSelectedSubId] = useState(null);
  const [gradeScore, setGradeScore] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [grading, setGrading] = useState(false);
  const [runningCode, setRunningCode] = useState(false);
  const [pyRunRes, setPyRunRes] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const accRes = await InformatiqueApi.checkAccess();
      const acc = accRes?.data || { allowed: false, role: null, read_only: false };
      setAccess(acc);
      if (!acc.allowed || !["teacher", "admin_readonly"].includes(acc.role)) {
        setLoading(false);
        return;
      }

      const [lessonsRes, classesRes] = await Promise.all([
        InformatiqueApi.listLessons(),
        InformatiqueApi.listClasses(),
      ]);
      const list = Array.isArray(lessonsRes?.data?.data) ? lessonsRes.data.data : [];
      setLessons(list);
      setClasses(Array.isArray(classesRes?.data?.data) ? classesRes.data.data : []);

      // Auto-select first exercise for Review tab
      const firstEx = list.flatMap((l) => l.exercises || [])[0];
      if (firstEx && !selectedExId) {
        setSelectedExId(String(firstEx.id));
      }
    } catch {
      toast.error("Impossible de charger l'espace enseignant Informatique.");
    } finally {
      setLoading(false);
    }
  }, [selectedExId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const loadSubmissions = useCallback(async (exId) => {
    if (!exId) return;
    try {
      const res = await InformatiqueApi.listSubmissions(exId);
      setReviewExercise(res?.data?.exercise || null);
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setSubmissions(list);
      setSelectedSubId(list[0]?.id ?? null);
      setPyRunRes(null);
    } catch {
      toast.error("Impossible de charger les soumissions.");
    }
  }, []);

  useEffect(() => {
    if (activeTab === "review" && selectedExId) {
      loadSubmissions(selectedExId);
    }
  }, [activeTab, selectedExId, loadSubmissions]);

  const activeSub = submissions.find((s) => s.id === selectedSubId) || submissions[0] || null;
  const activeSubId = activeSub?.id ?? null;
  const activeSubScore = activeSub?.score;
  const activeSubFeedback = activeSub?.teacher_feedback;

  useEffect(() => {
    if (!activeSubId) {
      setGradeScore("");
      setGradeFeedback("");
      return;
    }
    setGradeScore(activeSubScore != null ? String(activeSubScore) : "");
    setGradeFeedback(activeSubFeedback || "");
    setPyRunRes(null);
  }, [activeSubId, activeSubScore, activeSubFeedback]);

  async function handleCreateLesson(e) {
    e.preventDefault();
    if (access.read_only) return;
    setSavingLesson(true);
    try {
      const starterCode =
        lessonForm.language === "python"
          ? { python: lessonForm.step_code }
          : { html: lessonForm.step_code, css: "body { font-family: system-ui, sans-serif; padding: 16px; }\n" };

      await InformatiqueApi.createLesson({
        title: lessonForm.title,
        language: lessonForm.language,
        class_id: lessonForm.class_id ? Number(lessonForm.class_id) : null,
        documentation_md: lessonForm.documentation_md,
        tutorial_steps: [
          {
            title: lessonForm.step_title || "Étape 1",
            explanation: lessonForm.step_explanation || "Testez cet exemple.",
            starter_code: starterCode,
          },
        ],
        is_published: lessonForm.is_published,
      });

      toast.success("Cours d'Informatique créé !");
      setShowLessonForm(false);
      setLessonForm((f) => ({ ...f, title: "" }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la création du cours.");
    } finally {
      setSavingLesson(false);
    }
  }

  async function handleDeleteLesson(id) {
    if (access.read_only) return;
    try {
      await InformatiqueApi.deleteLesson(id);
      setLessons((prev) => prev.filter((l) => l.id !== id));
      toast.success("Cours supprimé.");
    } catch {
      toast.error("Impossible de supprimer ce cours.");
    }
  }

  async function handleCreateExercise(e) {
    e.preventDefault();
    if (!exLessonId || access.read_only) return;
    const lesson = lessons.find((l) => l.id === exLessonId);
    const isPy = lesson?.language === "python";
    setSavingEx(true);
    try {
      const testObj = isPy
        ? { label: exForm.test_label, type: exForm.test_type, value: exForm.test_value }
        : { label: exForm.test_label, type: "dom_exists", selector: exForm.test_selector || "h1" };

      await InformatiqueApi.createExercise(exLessonId, {
        title: exForm.title,
        instructions_md: exForm.instructions_md,
        starter_code: isPy
          ? { python: exForm.starter_python }
          : { html: exForm.starter_html, css: exForm.starter_css },
        expected_output_or_tests: [testObj],
        points: Number(exForm.points || 20),
      });

      toast.success("Exercice ajouté au cours !");
      setExLessonId(null);
      setExForm((f) => ({ ...f, title: "" }));
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'ajout de l'exercice.");
    } finally {
      setSavingEx(false);
    }
  }

  async function handleRunStudentPython() {
    if (!activeSub?.submitted_code?.python) return;
    setRunningCode(true);
    try {
      const res = await runPythonInSandbox(
        activeSub.submitted_code.python,
        reviewExercise?.expected_output_or_tests || [],
        { ephemeral: true }
      );
      setPyRunRes(res);
    } finally {
      setRunningCode(false);
    }
  }

  async function handleGradeSubmit(e) {
    e.preventDefault();
    if (!activeSub || access.read_only) return;
    setGrading(true);
    try {
      const res = await InformatiqueApi.gradeSubmission(activeSub.id, {
        score: Number(gradeScore),
        teacher_feedback: gradeFeedback,
      });
      const updated = res?.data?.data;
      if (updated) {
        setSubmissions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      }
      toast.success("Note enregistrée avec succès !");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la notation.");
    } finally {
      setGrading(false);
    }
  }

  if (loading) return <DashboardSkeleton kpiCount={3} />;

  if (!access.allowed || !["teacher", "admin_readonly"].includes(access.role)) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4">
        <Card className="rounded-3xl border-destructive/30">
          <CardContent className="p-8 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold">Accès refusé — Enseignant Informatique requis</h1>
            <p className="text-sm text-muted-foreground">
              Seuls les enseignants rattachés à la matière Informatique (et l&apos;administration en lecture seule) peuvent accéder à cette interface.
            </p>
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Retour
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const allExercises = lessons.flatMap((l) =>
    (l.exercises || []).map((ex) => ({ ...ex, lessonTitle: l.title, language: l.language }))
  );
  const reviewIsPython = reviewExercise?.lesson?.language === "python";

  return (
    <div className="min-h-screen bg-background text-foreground p-4 sm:p-6 space-y-5 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="rounded-3xl border border-border/70 bg-gradient-to-r from-slate-900 via-indigo-950 to-violet-950 text-white p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-indigo-200 border border-white/15">
              <Terminal className="h-3.5 w-3.5" />
              Espace Informatique — Gestion & Correction
            </span>
            {access.read_only && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 border border-amber-400/30">
                <Eye className="h-3 w-3" />
                Supervision Admin (Lecture seule)
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Cours, Tutoriels & Bac à sable Code</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="rounded-xl font-bold"
            onClick={() => setLanguagesModalOpen(true)}
          >
            <Settings2 className="h-3.5 w-3.5 mr-1.5" />
            Gérer les langages
          </Button>
          <Button asChild variant="secondary" size="sm" className="rounded-xl">
            <Link to="/informatique/eleve">
              <Play className="h-3.5 w-3.5 mr-1.5" />
              Ouvrir l&apos;IDE Élève
            </Link>
          </Button>
          {!access.read_only && (
            <Button
              type="button"
              size="sm"
              className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
              onClick={() => setShowLessonForm((v) => !v)}
            >
              <Plus className="h-4 w-4 mr-1.5" />
              Nouveau cours
            </Button>
          )}
        </div>
      </div>

      {/* MODE TABS */}
      <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("lessons")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-semibold transition-all ${
            activeTab === "lessons" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"
          }`}
        >
          <BookOpen className="h-3.5 w-3.5" />
          Cours & Exercices ({lessons.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("review")}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-semibold transition-all ${
            activeTab === "review" ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"
          }`}
        >
          <ClipboardCheck className="h-3.5 w-3.5" />
          Correction des soumissions
        </button>
      </div>

      {/* NEW LESSON FORM */}
      {showLessonForm && !access.read_only && (
        <Card className="rounded-2xl border-indigo-500/40">
          <CardContent className="p-5">
            <form onSubmit={handleCreateLesson} className="space-y-4">
              <h2 className="text-base font-bold">Créer un nouveau cours d&apos;Informatique</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Titre du cours *</label>
                  <Input
                    required
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                    placeholder="Ex: Fonctions & Listes en Python"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Langage *</label>
                  <select
                    value={lessonForm.language}
                    onChange={(e) => setLessonForm({ ...lessonForm, language: e.target.value })}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                  >
                    {LANG_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Classe cible</label>
                  <select
                    value={lessonForm.class_id}
                    onChange={(e) => setLessonForm({ ...lessonForm, class_id: e.target.value })}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                  >
                    <option value="">Toutes les classes d&apos;Informatique</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Documentation du cours (Markdown) *</label>
                <textarea
                  rows={5}
                  required
                  value={lessonForm.documentation_md}
                  onChange={(e) => setLessonForm({ ...lessonForm, documentation_md: e.target.value })}
                  className="w-full rounded-xl border border-input bg-background p-3 font-mono text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl border border-border/70 bg-muted/20 p-3">
                <div className="space-y-2">
                  <label className="text-xs font-semibold">Étape 1 du tutoriel guidé</label>
                  <Input
                    value={lessonForm.step_title}
                    onChange={(e) => setLessonForm({ ...lessonForm, step_title: e.target.value })}
                    placeholder="Titre de l'étape"
                  />
                  <textarea
                    rows={2}
                    value={lessonForm.step_explanation}
                    onChange={(e) => setLessonForm({ ...lessonForm, step_explanation: e.target.value })}
                    className="w-full rounded-lg border border-input bg-background p-2 text-xs"
                    placeholder="Consigne de l'étape"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Code d&apos;exemple de l&apos;étape</label>
                  <textarea
                    rows={4}
                    value={lessonForm.step_code}
                    onChange={(e) => setLessonForm({ ...lessonForm, step_code: e.target.value })}
                    className="w-full rounded-lg border border-input bg-slate-950 text-slate-100 p-2 font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setShowLessonForm(false)}>
                  Annuler
                </Button>
                <Button type="submit" size="sm" disabled={savingLesson}>
                  <Save className="h-3.5 w-3.5 mr-1.5" />
                  {savingLesson ? "Enregistrement…" : "Publier le cours"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 1: LESSONS LIST */}
      {activeTab === "lessons" ? (
        <div className="space-y-4">
          {lessons.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="Aucun cours d'Informatique"
              description="Créez votre premier cours Python ou HTML/CSS pour vos classes."
            />
          ) : (
            lessons.map((lesson) => (
              <Card key={lesson.id} className="rounded-2xl border-border/70">
                <CardContent className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="text-[10px] uppercase">
                          {lesson.language}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {lesson.school_class?.name || "Toutes classes Informatique"}
                        </Badge>
                        <Badge variant="outline" className="text-[10px]">
                          {(lesson.tutorial_steps || []).length} étape(s) tutoriel
                        </Badge>
                      </div>
                      <h3 className="text-base font-bold">{lesson.title}</h3>
                    </div>

                    {!access.read_only && (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="rounded-xl text-xs"
                          onClick={() => setExLessonId(exLessonId === lesson.id ? null : lesson.id)}
                        >
                          <Plus className="h-3.5 w-3.5 mr-1" />
                          Ajouter exercice
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="text-destructive hover:bg-destructive/10 h-8 w-8 rounded-xl"
                          onClick={() => handleDeleteLesson(lesson.id)}
                          title="Supprimer le cours"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Inline Exercise Creator */}
                  {exLessonId === lesson.id && !access.read_only && (
                    <form
                      onSubmit={handleCreateExercise}
                      className="rounded-xl border border-indigo-500/30 bg-muted/20 p-4 space-y-3"
                    >
                      <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        Nouvel exercice pour « {lesson.title} »
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <Input
                          required
                          placeholder="Titre de l'exercice *"
                          value={exForm.title}
                          onChange={(e) => setExForm({ ...exForm, title: e.target.value })}
                          className="sm:col-span-2"
                        />
                        <Input
                          type="number"
                          min={1}
                          max={100}
                          value={exForm.points}
                          onChange={(e) => setExForm({ ...exForm, points: e.target.value })}
                          placeholder="Barème (pts)"
                        />
                      </div>
                      <textarea
                        rows={3}
                        required
                        value={exForm.instructions_md}
                        onChange={(e) => setExForm({ ...exForm, instructions_md: e.target.value })}
                        className="w-full rounded-lg border border-input bg-background p-2 text-xs"
                        placeholder="Énoncé Markdown"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Input
                          placeholder="Libellé du test automatique"
                          value={exForm.test_label}
                          onChange={(e) => setExForm({ ...exForm, test_label: e.target.value })}
                        />
                        {lesson.language === "python" ? (
                          <Input
                            placeholder="Sortie attendue (ex: 110)"
                            value={exForm.test_value}
                            onChange={(e) => setExForm({ ...exForm, test_value: e.target.value })}
                          />
                        ) : (
                          <Input
                            placeholder="Sélecteur CSS requis (ex: main section)"
                            value={exForm.test_selector}
                            onChange={(e) => setExForm({ ...exForm, test_selector: e.target.value })}
                          />
                        )}
                      </div>
                      <div className="flex justify-end gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => setExLessonId(null)}>
                          Annuler
                        </Button>
                        <Button type="submit" size="sm" disabled={savingEx}>
                          {savingEx ? "Enregistrement…" : "Ajouter l'exercice"}
                        </Button>
                      </div>
                    </form>
                  )}

                  {/* Exercises list */}
                  {(lesson.exercises || []).length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-1">
                      {lesson.exercises.map((ex) => (
                        <div
                          key={ex.id}
                          className="rounded-xl border border-border/70 bg-muted/20 p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold truncate">{ex.title}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {ex.points} pts • {ex.submissions_count ?? 0} soumission(s)
                            </p>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="rounded-lg text-xs shrink-0"
                            onClick={() => {
                              setSelectedExId(String(ex.id));
                              setActiveTab("review");
                            }}
                          >
                            Corriger
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      ) : (
        /* TAB 2: SUBMISSIONS REVIEW & LIVE SANDBOX VERIFICATION */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold text-muted-foreground">Exercice à corriger :</label>
            <select
              value={selectedExId}
              onChange={(e) => setSelectedExId(e.target.value)}
              className="rounded-xl border border-input bg-background px-3 py-2 text-xs min-w-[280px]"
            >
              {allExercises.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  [{ex.language}] {ex.lessonTitle} — {ex.title}
                </option>
              ))}
            </select>
          </div>

          {submissions.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Aucune soumission pour cet exercice"
              description="Les programmes soumis par vos élèves d'Informatique apparaîtront ici."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Student list */}
              <Card className="lg:col-span-4 rounded-2xl border-border/70">
                <CardContent className="p-3 space-y-1.5">
                  {submissions.map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setSelectedSubId(sub.id)}
                      className={`w-full text-left rounded-xl border p-3 transition-all ${
                        activeSub?.id === sub.id
                          ? "border-primary bg-primary/8"
                          : "border-border/70 hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold truncate">
                          {sub.student?.firstname} {sub.student?.lastname}
                        </span>
                        {sub.score != null ? (
                          <Badge className="bg-emerald-600 text-white text-[10px]">
                            {sub.score}/{reviewExercise?.points ?? 20}
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">À noter</Badge>
                        )}
                      </div>
                      <div className="flex items-center justify-between mt-1 text-[11px] text-muted-foreground">
                        <span>{sub.student?.degree?.name || "Classe Info"}</span>
                        <span className={sub.passed_tests ? "text-emerald-500 font-semibold" : "text-amber-500"}>
                          {sub.passed_tests ? "Tests auto OK" : "Tests partiels"}
                        </span>
                      </div>
                    </button>
                  ))}
                </CardContent>
              </Card>

              {/* Active submission inspector + sandbox runner + grading form */}
              {activeSub && (
                <div className="lg:col-span-8 space-y-4">
                  <Card className="rounded-2xl border-border/70 overflow-hidden">
                    <div className="px-4 py-2.5 bg-slate-900 text-slate-100 flex items-center justify-between">
                      <span className="text-xs font-bold">
                        Code soumis par {activeSub.student?.firstname} {activeSub.student?.lastname}
                      </span>
                      {reviewIsPython && (
                        <Button
                          type="button"
                          size="sm"
                          className="h-7 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs"
                          onClick={handleRunStudentPython}
                          disabled={runningCode}
                        >
                          {runningCode ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Play className="h-3 w-3 mr-1" />}
                          Tester dans le bac à sable
                        </Button>
                      )}
                    </div>

                    {reviewIsPython ? (
                      <>
                        <CodeEditor
                          language="python"
                          value={activeSub.submitted_code?.python || ""}
                          readOnly
                          minHeight="240px"
                        />
                        {pyRunRes && (
                          <div className="p-3 bg-slate-950 border-t border-slate-800 font-mono text-xs space-y-2">
                            {pyRunRes.stdout && <pre className="text-emerald-300 whitespace-pre-wrap">{pyRunRes.stdout}</pre>}
                            {pyRunRes.error && <pre className="text-rose-400 whitespace-pre-wrap">{pyRunRes.error}</pre>}
                            {(pyRunRes.testResults || []).map((r, i) => (
                              <div key={i} className={`flex items-center gap-1.5 ${r.passed ? "text-emerald-400" : "text-rose-400"}`}>
                                {r.passed ? <CheckCircle2 className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                                <span>{r.label} — {r.detail}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2">
                        <div className="border-r border-border/70">
                          <CodeEditor
                            language="html"
                            value={`<!-- HTML -->\n${activeSub.submitted_code?.html || ""}\n\n/* CSS */\n${activeSub.submitted_code?.css || ""}`}
                            readOnly
                            minHeight="280px"
                          />
                        </div>
                        <HtmlCssSandbox
                          html={activeSub.submitted_code?.html || ""}
                          css={activeSub.submitted_code?.css || ""}
                        />
                      </div>
                    )}
                  </Card>

                  {/* Grading Form (Teacher ONLY; Admin read-only sees note without edit) */}
                  <Card className="rounded-2xl border-border/70">
                    <CardContent className="p-4">
                      {access.read_only ? (
                        <div className="text-xs text-muted-foreground flex items-center gap-2">
                          <Eye className="h-4 w-4 text-amber-500" />
                          Supervision en lecture seule — Note actuelle :{" "}
                          <strong className="text-foreground">
                            {activeSub.score != null ? `${activeSub.score} / ${reviewExercise?.points ?? 20}` : "Non notée"}
                          </strong>
                        </div>
                      ) : (
                        <form onSubmit={handleGradeSubmit} className="space-y-3">
                          <div className="flex items-center gap-2 text-sm font-bold">
                            <Award className="h-4 w-4 text-emerald-500" />
                            Notation & Appréciation
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="space-y-1">
                              <label className="text-xs font-semibold">
                                Note (sur {reviewExercise?.points ?? 20}) *
                              </label>
                              <Input
                                type="number"
                                step="0.5"
                                min={0}
                                max={reviewExercise?.points ?? 20}
                                required
                                value={gradeScore}
                                onChange={(e) => setGradeScore(e.target.value)}
                              />
                            </div>
                            <div className="sm:col-span-2 space-y-1">
                              <label className="text-xs font-semibold">Commentaire pédagogique</label>
                              <Input
                                value={gradeFeedback}
                                onChange={(e) => setGradeFeedback(e.target.value)}
                                placeholder="Ex: Très bonne logique de boucle et code propre."
                              />
                            </div>
                          </div>
                          <div className="flex justify-end">
                            <Button type="submit" size="sm" className="rounded-xl" disabled={grading}>
                              <Save className="h-3.5 w-3.5 mr-1.5" />
                              {grading ? "Enregistrement…" : "Enregistrer la note"}
                            </Button>
                          </div>
                        </form>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <InformatiqueLanguagesModal
        open={languagesModalOpen}
        onClose={() => setLanguagesModalOpen(false)}
      />
    </div>
  );
}
