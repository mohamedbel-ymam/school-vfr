import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Terminal,
  BookOpen,
  ListChecks,
  FileCode2,
  Play,
  CheckCircle2,
  XCircle,
  Send,
  RotateCcw,
  ShieldAlert,
  Loader2,
  Download,
  Award,
  ArrowLeft,
  Eye,
} from "lucide-react";

import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Card, CardContent } from "../ui/card";
import InformatiqueApi from "../../services/api/InformatiqueApi";
import CodeEditor from "./CodeEditor";
import MarkdownViewer from "./MarkdownViewer";
import HtmlCssSandbox from "./sandbox/HtmlCssSandbox";
import { runPythonInSandbox } from "./sandbox/pyodideRunner";
import { DashboardSkeleton, EmptyState } from "../dashboard/DashboardPrimitives";

const LANG_META = {
  python: { label: "Python 3 (WASM)", badge: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  html: { label: "HTML5", badge: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30" },
  css: { label: "CSS3", badge: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30" },
  html_css: { label: "HTML + CSS", badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
};

export default function InformatiqueStudentPage() {
  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState({ allowed: false, role: null, read_only: false });
  const [lessons, setLessons] = useState([]);
  const [langFilter, setLangFilter] = useState("all");
  const [activeLessonId, setActiveLessonId] = useState(null);
  const [activeExerciseId, setActiveExerciseId] = useState(null);

  // Left pane tabs: 'doc' | 'tutorial' | 'exercise'
  const [leftTab, setLeftTab] = useState("doc");
  // Center editor tab for HTML/CSS lessons: 'html' | 'css'
  const [codeTab, setCodeTab] = useState("html");

  // Code state
  const [code, setCode] = useState({ python: "", html: "", css: "" });

  // Sandbox execution state
  const [running, setRunning] = useState(false);
  const [pyOutput, setPyOutput] = useState({ stdout: "", stderr: "", error: null });
  const [previewCode, setPreviewCode] = useState({ html: "", css: "" });
  const [htmlTestTrigger, setHtmlTestTrigger] = useState(0);
  const [testResults, setTestResults] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const accRes = await InformatiqueApi.checkAccess();
      const acc = accRes?.data || { allowed: false, role: null, read_only: false };
      setAccess(acc);
      if (!acc.allowed) {
        setLoading(false);
        return;
      }

      const res = await InformatiqueApi.listLessons(
        langFilter !== "all" ? { language: langFilter } : {}
      );
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setLessons(list);
      if (list.length > 0) {
        setActiveLessonId((prev) =>
          list.some((l) => l.id === prev) ? prev : list[0].id
        );
      } else {
        setActiveLessonId(null);
      }
    } catch {
      toast.error("Impossible de charger l'Espace Informatique.");
    } finally {
      setLoading(false);
    }
  }, [langFilter]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const activeLesson = lessons.find((l) => l.id === activeLessonId) || lessons[0] || null;
  const exercises = activeLesson?.exercises || [];
  const activeExercise =
    exercises.find((e) => e.id === activeExerciseId) || exercises[0] || null;
  const mySubmission = activeExercise?.submissions?.[0] || null;

  // Initialize editor code when lesson / exercise changes
  useEffect(() => {
    if (!activeLesson) return;
    const ex = exercises.find((e) => e.id === activeExerciseId) || exercises[0] || null;
    if (ex && ex.id !== activeExerciseId) {
      setActiveExerciseId(ex.id);
    }

    const subCode = ex?.submissions?.[0]?.submitted_code;
    const starter = ex?.starter_code || activeLesson.tutorial_steps?.[0]?.starter_code || {};
    const initial = {
      python: subCode?.python ?? starter?.python ?? "# Écrivez votre code Python ici\nprint('Bonjour !')\n",
      html: subCode?.html ?? starter?.html ?? "<h1>Bonjour !</h1>\n",
      css: subCode?.css ?? starter?.css ?? "body { font-family: system-ui, sans-serif; padding: 16px; }\n",
    };

    setCode(initial);
    setPreviewCode({ html: initial.html, css: initial.css });
    setPyOutput({ stdout: "", stderr: "", error: null });
    setTestResults([]);
    setCodeTab(activeLesson.language === "css" ? "css" : "html");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeLesson?.id, activeExercise?.id]);

  const isPython = activeLesson?.language === "python";
  const isGraded = mySubmission?.score !== null && mySubmission?.score !== undefined;

  function loadTutorialExample(step) {
    const sc = step?.starter_code || {};
    const next = {
      python: sc.python ?? code.python,
      html: sc.html ?? code.html,
      css: sc.css ?? code.css,
    };
    setCode(next);
    if (!isPython) {
      setPreviewCode({ html: next.html, css: next.css });
    }
    setTestResults([]);
    toast.success(`Exemple « ${step.title} » chargé dans l'éditeur !`);
  }

  function resetToStarter() {
    const starter = activeExercise?.starter_code || {};
    const next = {
      python: starter.python ?? "",
      html: starter.html ?? "",
      css: starter.css ?? "",
    };
    setCode(next);
    if (!isPython) setPreviewCode({ html: next.html, css: next.css });
    setPyOutput({ stdout: "", stderr: "", error: null });
    setTestResults([]);
    toast.info("Code réinitialisé au modèle de départ.");
  }

  async function handleRunCode(withTests = false) {
    if (!activeLesson) return;
    const tests = withTests ? activeExercise?.expected_output_or_tests || [] : [];

    if (isPython) {
      setRunning(true);
      try {
        const res = await runPythonInSandbox(code.python, tests);
        setPyOutput({
          stdout: res.stdout || "",
          stderr: res.stderr || "",
          error: res.error || null,
        });
        if (withTests) {
          setTestResults(res.testResults || []);
          const allOk = res.testResults?.length > 0 && res.testResults.every((t) => t.passed);
          if (allOk) toast.success("Tous les tests automatiques ont réussi !");
          else toast.warning("Certains tests ne sont pas encore validés.");
        }
      } finally {
        setRunning(false);
      }
    } else {
      setPreviewCode({ html: code.html, css: code.css });
      if (withTests) {
        setHtmlTestTrigger((n) => n + 1);
      } else {
        toast.success("Aperçu HTML/CSS actualisé dans le bac à sable.");
      }
    }
  }

  const handleHtmlTestResults = useCallback((results) => {
    setTestResults(results);
    const allOk = results.length > 0 && results.every((t) => t.passed);
    if (allOk) toast.success("Tous les tests HTML/CSS ont réussi !");
    else toast.warning("Vérifiez les critères non validés ci-dessous.");
  }, []);

  async function handleSubmitToTeacher() {
    if (!activeExercise || access.role !== "student") return;
    if (isGraded) {
      toast.error("Cet exercice a déjà été noté par votre enseignant.");
      return;
    }

    setSubmitting(true);
    try {
      // Run verification automatically before submitting if tests exist
      let passed = testResults.length > 0 && testResults.every((t) => t.passed);
      if (isPython && (activeExercise.expected_output_or_tests || []).length > 0 && testResults.length === 0) {
        const check = await runPythonInSandbox(code.python, activeExercise.expected_output_or_tests);
        setPyOutput({ stdout: check.stdout || "", stderr: check.stderr || "", error: check.error || null });
        setTestResults(check.testResults || []);
        passed = (check.testResults || []).length > 0 && check.testResults.every((t) => t.passed);
      }

      const payloadCode = isPython
        ? { python: code.python }
        : { html: code.html, css: code.css };

      const res = await InformatiqueApi.submitExercise(activeExercise.id, {
        submitted_code: payloadCode,
        passed_tests: passed,
      });

      const saved = res?.data?.data;
      if (saved) {
        setLessons((prev) =>
          prev.map((l) =>
            l.id !== activeLesson.id
              ? l
              : {
                  ...l,
                  exercises: l.exercises.map((ex) =>
                    ex.id !== activeExercise.id ? ex : { ...ex, submissions: [saved] }
                  ),
                }
          )
        );
      }
      toast.success("Votre code a été soumis au professeur !");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la soumission.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <DashboardSkeleton kpiCount={3} />;

  if (!access.allowed) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4">
        <Card className="rounded-3xl border-destructive/30">
          <CardContent className="p-8 text-center space-y-4">
            <div className="mx-auto h-12 w-12 rounded-2xl bg-destructive/10 text-destructive flex items-center justify-center">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold">Accès restreint — Espace Informatique</h1>
            <p className="text-sm text-muted-foreground">
              Cet espace est strictement réservé aux élèves inscrits dans une classe d&apos;Informatique et aux enseignants d&apos;Informatique.
            </p>
            <Button asChild variant="outline" className="rounded-xl">
              <Link to="/">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Retour à l&apos;accueil
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const backPath =
    access.role === "admin_readonly"
      ? "/admin/tableau de bord"
      : access.role === "teacher"
      ? "/informatique/enseignant"
      : "/élève/tableau de bord";

  return (
    <div className="min-h-screen bg-background text-foreground p-3 sm:p-5 space-y-4">
      {/* TOP BAR */}
      <div className="rounded-2xl border border-border/70 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild size="icon" variant="secondary" className="h-9 w-9 rounded-xl shrink-0">
            <Link to={backPath} title="Retour">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/25 border border-indigo-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200">
                <Terminal className="h-3 w-3" />
                Espace Informatique • Bac à sable sécurisé
              </span>
              {access.read_only && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  <Eye className="h-3 w-3" />
                  Supervision Admin (Lecture seule)
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-bold truncate mt-0.5">
              {activeLesson ? activeLesson.title : "Cours & Environnement de Programmation"}
            </h1>
          </div>
        </div>

        {/* Language Filter + Lesson Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-white/10 p-1 text-xs">
            {[
              { id: "all", label: "Tous" },
              { id: "python", label: "Python" },
              { id: "html", label: "HTML5" },
              { id: "html_css", label: "CSS" },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLangFilter(f.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                  langFilter === f.id ? "bg-white text-slate-900" : "text-slate-300 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {lessons.length > 0 && (
            <select
              value={activeLesson?.id ?? ""}
              onChange={(e) => setActiveLessonId(Number(e.target.value))}
              className="rounded-xl bg-slate-800 border border-slate-700 text-xs text-white px-3 py-2 max-w-[260px]"
            >
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  [{LANG_META[l.language]?.label || l.language}] {l.title}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {!activeLesson ? (
        <EmptyState
          icon={Terminal}
          title="Aucun cours d'Informatique disponible"
          description="Votre enseignant n'a pas encore publié de cours pour ce langage."
        />
      ) : (
        /* 3-PANE WORKSPACE */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* LEFT PANE: Documentation / Tutoriel pas-à-pas / Énoncé */}
          <Card className="xl:col-span-4 rounded-2xl border-border/70 overflow-hidden">
            <div className="flex border-b border-border/70 bg-muted/30 p-1.5 gap-1">
              {[
                { id: "doc", label: "Documentation", icon: BookOpen },
                { id: "tutorial", label: "Tutoriel", icon: ListChecks },
                { id: "exercise", label: "Exercice", icon: FileCode2 },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setLeftTab(t.id)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-all ${
                      leftTab === t.id
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            <CardContent className="p-4 max-h-[640px] overflow-y-auto space-y-4">
              {leftTab === "doc" && (
                <MarkdownViewer content={activeLesson.documentation_md} />
              )}

              {leftTab === "tutorial" && (
                <div className="space-y-3">
                  {(activeLesson.tutorial_steps || []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aucune étape de tutoriel définie.</p>
                  ) : (
                    activeLesson.tutorial_steps.map((step, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border border-border/70 bg-muted/20 p-3.5 space-y-2.5"
                      >
                        <div className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                          {step.title}
                        </div>
                        <p className="text-xs text-muted-foreground leading-relaxed">
                          {step.explanation}
                        </p>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="w-full rounded-xl text-xs"
                          onClick={() => loadTutorialExample(step)}
                        >
                          <Download className="h-3.5 w-3.5 mr-1.5" />
                          Charger l&apos;exemple dans l&apos;éditeur
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              )}

              {leftTab === "exercise" && (
                <div className="space-y-3">
                  {exercises.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aucun exercice associé à ce cours.</p>
                  ) : (
                    <>
                      {exercises.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
                          {exercises.map((ex, i) => (
                            <button
                              key={ex.id}
                              type="button"
                              onClick={() => setActiveExerciseId(ex.id)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                                activeExercise?.id === ex.id
                                  ? "bg-primary text-primary-foreground border-primary"
                                  : "bg-muted/40 border-border"
                              }`}
                            >
                              Exercice {i + 1}
                            </button>
                          ))}
                        </div>
                      )}

                      {activeExercise && (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-bold">{activeExercise.title}</h3>
                            <Badge variant="secondary" className="text-[11px]">
                              {activeExercise.points} pts
                            </Badge>
                          </div>

                          {mySubmission && (
                            <div
                              className={`rounded-xl border p-3 text-xs space-y-1 ${
                                isGraded
                                  ? "border-emerald-500/40 bg-emerald-500/10"
                                  : "border-sky-500/30 bg-sky-500/10"
                              }`}
                            >
                              <div className="flex items-center justify-between font-semibold">
                                <span className="inline-flex items-center gap-1.5">
                                  <Award className="h-4 w-4" />
                                  {isGraded
                                    ? `Noté : ${mySubmission.score} / ${activeExercise.points}`
                                    : "Soumis — en attente de correction"}
                                </span>
                                {mySubmission.passed_tests && (
                                  <Badge className="bg-emerald-600 text-white text-[10px]">
                                    Tests réussis
                                  </Badge>
                                )}
                              </div>
                              {mySubmission.teacher_feedback && (
                                <p className="italic text-foreground/90 pt-1">
                                  « {mySubmission.teacher_feedback} »
                                </p>
                              )}
                            </div>
                          )}

                          <MarkdownViewer content={activeExercise.instructions_md} />

                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={resetToStarter}
                            className="w-full rounded-xl text-xs"
                          >
                            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                            Réinitialiser le code de départ
                          </Button>
                        </>
                      )}
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* CENTER PANE: CodeMirror 6 Syntax-Highlighted Editor */}
          <Card className="xl:col-span-4 rounded-2xl border-border/70 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-slate-900 text-slate-200 border-b border-slate-800">
              <div className="flex items-center gap-1.5">
                {isPython ? (
                  <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-mono font-semibold text-sky-300">
                    main.py
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setCodeTab("html")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold ${
                        codeTab === "html" ? "bg-orange-500/20 text-orange-300 border border-orange-500/40" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      index.html
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodeTab("css")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold ${
                        codeTab === "css" ? "bg-violet-500/20 text-violet-300 border border-violet-500/40" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      styles.css
                    </button>
                  </>
                )}
              </div>

              <Badge variant="outline" className={`text-[10px] ${LANG_META[activeLesson.language]?.badge || ""}`}>
                {LANG_META[activeLesson.language]?.label || activeLesson.language}
              </Badge>
            </div>

            <CodeEditor
              language={isPython ? "python" : codeTab}
              value={isPython ? code.python : code[codeTab]}
              onChange={(val) =>
                setCode((prev) => ({
                  ...prev,
                  [isPython ? "python" : codeTab]: val,
                }))
              }
              minHeight="440px"
            />

            {/* Action Buttons */}
            <div className="p-3 border-t border-border/70 bg-card flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
                onClick={() => handleRunCode(false)}
                disabled={running}
              >
                {running ? (
                  <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5 mr-1.5" />
                )}
                Exécuter le code
              </Button>

              {activeExercise && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => handleRunCode(true)}
                  disabled={running}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 mr-1.5 text-sky-500" />
                  Vérifier l&apos;exercice
                </Button>
              )}

              {activeExercise && access.role === "student" && (
                <Button
                  type="button"
                  size="sm"
                  className="rounded-xl ml-auto"
                  onClick={handleSubmitToTeacher}
                  disabled={submitting || isGraded}
                >
                  <Send className="h-3.5 w-3.5 mr-1.5" />
                  {submitting ? "Envoi…" : isGraded ? "Déjà noté" : "Soumettre au professeur"}
                </Button>
              )}
            </div>
          </Card>

          {/* RIGHT PANE: Console Python (Pyodide) OR Sandboxed HTML/CSS Preview + Automated Tests */}
          <div className="xl:col-span-4 space-y-4">
            <Card className="rounded-2xl border-border/70 overflow-hidden">
              {isPython ? (
                <div className="flex flex-col">
                  <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-slate-900 text-slate-200 text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                      Console Python (WebAssembly Pyodide)
                    </span>
                    <span className="text-[10px] text-slate-400">100% navigateur</span>
                  </div>
                  <div className="min-h-[300px] max-h-[380px] overflow-auto bg-slate-950 p-3.5 font-mono text-xs space-y-2">
                    {running && (
                      <div className="text-sky-400 flex items-center gap-2">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Exécution Python en cours (Pyodide WebAssembly)…
                      </div>
                    )}
                    {!running && !pyOutput.stdout && !pyOutput.stderr && !pyOutput.error && (
                      <div className="text-slate-500">
                        Cliquez sur « Exécuter le code » pour lancer votre script Python dans le bac à sable local.
                      </div>
                    )}
                    {pyOutput.stdout && (
                      <pre className="whitespace-pre-wrap text-emerald-300">{pyOutput.stdout}</pre>
                    )}
                    {pyOutput.stderr && (
                      <pre className="whitespace-pre-wrap text-amber-300">{pyOutput.stderr}</pre>
                    )}
                    {pyOutput.error && (
                      <pre className="whitespace-pre-wrap text-rose-400 border-t border-rose-500/30 pt-2">
                        {pyOutput.error}
                      </pre>
                    )}
                  </div>
                </div>
              ) : (
                <HtmlCssSandbox
                  html={previewCode.html}
                  css={previewCode.css}
                  tests={activeExercise?.expected_output_or_tests || []}
                  testTrigger={htmlTestTrigger}
                  onTestResults={handleHtmlTestResults}
                />
              )}
            </Card>

            {/* Automated Verification Results */}
            {activeExercise && (activeExercise.expected_output_or_tests || []).length > 0 && (
              <Card className="rounded-2xl border-border/70">
                <CardContent className="p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Tests automatiques ({testResults.filter((t) => t.passed).length}/
                      {(activeExercise.expected_output_or_tests || []).length})
                    </h3>
                  </div>

                  {testResults.length === 0 ? (
                    <p className="text-xs text-muted-foreground">
                      Cliquez sur « Vérifier l&apos;exercice » pour tester automatiquement votre solution.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {testResults.map((res, idx) => (
                        <div
                          key={idx}
                          className={`rounded-xl border px-3 py-2 text-xs flex items-start gap-2 ${
                            res.passed
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                              : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                          }`}
                        >
                          {res.passed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0">
                            <div className="font-semibold">{res.label}</div>
                            {res.detail && <div className="text-[11px] opacity-85">{res.detail}</div>}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
