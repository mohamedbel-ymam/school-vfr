import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  Copy,
  Check,
  Gamepad2,
  ExternalLink,
  Code2,
  Save,
  Settings2,
  Rocket,
} from "lucide-react";

import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Card, CardContent } from "../ui/card";
import { useAuth } from "../../context/AuthContext.jsx";
import InformatiqueApi from "../../services/api/InformatiqueApi";
import CodeEditor from "./CodeEditor";
import MarkdownViewer from "./MarkdownViewer";
import HtmlCssSandbox from "./sandbox/HtmlCssSandbox";
import { runPythonInSandbox } from "./sandbox/pyodideRunner";
import { runJsInSandbox } from "./sandbox/jsSandboxRunner";
import { DashboardSkeleton, EmptyState } from "../dashboard/DashboardPrimitives";
import AcademyQuestsDrawer from "./AcademyQuestsDrawer";
import InformatiqueLanguagesModal from "./InformatiqueLanguagesModal";

const LANG_META = {
  python: {
    label: "Python 3",
    badge: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  html: {
    label: "HTML5",
    badge: "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30",
  },
  css: {
    label: "CSS3",
    badge: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
  },
  html_css: {
    label: "HTML + CSS",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
};

function draftStorageKey(userId, slug) {
  return `info_ide_draft_u${userId || "anon"}_${slug}`;
}

function activeTabStyle(editorMode) {
  switch (String(editorMode || "").toLowerCase()) {
    case "html":
      return "bg-orange-500/20 text-orange-300 border-orange-500/50";
    case "css":
      return "bg-violet-500/20 text-violet-300 border-violet-500/50";
    case "python":
      return "bg-sky-500/20 text-sky-300 border-sky-500/50";
    case "javascript":
      return "bg-amber-500/20 text-amber-300 border-amber-500/50";
    case "cpp":
      return "bg-cyan-500/20 text-cyan-300 border-cyan-500/50";
    case "java":
      return "bg-rose-500/20 text-rose-300 border-rose-500/50";
    case "sql":
      return "bg-emerald-500/20 text-emerald-300 border-emerald-500/50";
    default:
      return "bg-indigo-500/20 text-indigo-200 border-indigo-400/50";
  }
}

function filenameForLanguage(lang) {
  if (!lang) return "main.txt";
  const ext = String(lang.file_extension || ".txt");
  if (lang.slug === "html" || ext === ".html") return "index.html";
  if (lang.slug === "css" || ext === ".css") return "style.css";
  if (ext.toLowerCase() === ".java") return "Main.java";
  return `main${ext.startsWith(".") ? ext : `.${ext}`}`;
}

async function copyTextToClipboard(text) {
  if (navigator?.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  document.execCommand("copy");
  document.body.removeChild(ta);
}

export default function InformatiqueStudentPage() {
  const { user } = useAuth();
  const userId = user?.id;

  const [loading, setLoading] = useState(true);
  const [access, setAccess] = useState({ allowed: false, role: null, read_only: false });
  const [dynamicLanguages, setDynamicLanguages] = useState([]);
  const [lessons, setLessons] = useState([]);
  const [workspaceMode, setWorkspaceMode] = useState("sandbox"); // 'sandbox' | 'lessons'

  // Dynamic sandbox selected language slug & buffers keyed by slug
  const [activeSlug, setActiveSlug] = useState("");
  const [sandboxBuffers, setSandboxBuffers] = useState({});
  const [stdinValue, setStdinValue] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState(null);

  // Published Lessons mode state
  const [langFilter, setLangFilter] = useState("all");
  const [activeLessonId, setActiveLessonId] = useState(null);
  const [activeExerciseId, setActiveExerciseId] = useState(null);
  const [leftTab, setLeftTab] = useState("doc");
  const [codeTab, setCodeTab] = useState("html");
  const [lessonCode, setLessonCode] = useState({ python: "", html: "", css: "" });

  // Execution state (console output for Python / JS / Piston, preview for HTML/CSS)
  const [running, setRunning] = useState(false);
  const [consoleOutput, setConsoleOutput] = useState({
    stdout: "",
    stderr: "",
    compile_output: "",
    error: null,
    meta: "",
  });
  const [previewCode, setPreviewCode] = useState({ html: "", css: "" });
  const [htmlTestTrigger, setHtmlTestTrigger] = useState(0);
  const [testResults, setTestResults] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  // Copy feedback + Drawers / Modals
  const [copiedMode, setCopiedMode] = useState(null); // null | 'single' | 'bundle'
  const [questsDrawerOpen, setQuestsDrawerOpen] = useState(false);
  const [languagesModalOpen, setLanguagesModalOpen] = useState(false);

  const hydrateBuffersFromLanguages = useCallback(
    (langs, uid) => {
      const next = {};
      for (const l of langs) {
        let saved = null;
        try {
          saved = window.localStorage.getItem(draftStorageKey(uid, l.slug));
        } catch {
          saved = null;
        }
        next[l.slug] = saved !== null ? saved : l.starter_code ?? "";
      }
      setSandboxBuffers((prev) => ({ ...next, ...prev, ...next }));
      setPreviewCode({
        html: next.html ?? "",
        css: next.css ?? "",
      });

      // Restore previously active slug if still available & active
      let savedSlug = "";
      try {
        savedSlug = window.localStorage.getItem(`info_ide_active_lang_u${uid || "anon"}`) || "";
      } catch {
        savedSlug = "";
      }
      setActiveSlug((prev) => {
        if (prev && langs.some((l) => l.slug === prev)) return prev;
        if (savedSlug && langs.some((l) => l.slug === savedSlug)) return savedSlug;
        return langs[0]?.slug || "";
      });
    },
    []
  );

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

      const [langsRes, lessonsRes] = await Promise.all([
        InformatiqueApi.listLanguages({ active_only: 1 }),
        InformatiqueApi.listLessons(langFilter !== "all" ? { language: langFilter } : {}),
      ]);

      const langs = Array.isArray(langsRes?.data?.data) ? langsRes.data.data : [];
      setDynamicLanguages(langs);
      hydrateBuffersFromLanguages(langs, userId);

      const list = Array.isArray(lessonsRes?.data?.data) ? lessonsRes.data.data : [];
      setLessons(list);
      if (list.length > 0) {
        setActiveLessonId((prev) => (list.some((l) => l.id === prev) ? prev : list[0].id));
      } else {
        setActiveLessonId(null);
      }
    } catch {
      toast.error("Impossible de charger l'Espace Informatique.");
    } finally {
      setLoading(false);
    }
  }, [langFilter, userId, hydrateBuffersFromLanguages]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  // Persist active language slug
  useEffect(() => {
    if (!activeSlug) return;
    try {
      window.localStorage.setItem(`info_ide_active_lang_u${userId || "anon"}`, activeSlug);
    } catch {
      // ignore
    }
  }, [activeSlug, userId]);

  // Debounced auto-save to localStorage for every dynamic language slug
  useEffect(() => {
    const slugs = Object.keys(sandboxBuffers);
    if (slugs.length === 0) return undefined;
    const timer = setTimeout(() => {
      try {
        for (const slug of slugs) {
          window.localStorage.setItem(draftStorageKey(userId, slug), sandboxBuffers[slug] ?? "");
        }
        setLastSavedAt(
          new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
        );
      } catch {
        // ignore quota errors
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [sandboxBuffers, userId]);

  const activeLangObj = useMemo(
    () => dynamicLanguages.find((l) => l.slug === activeSlug) || dynamicLanguages[0] || null,
    [dynamicLanguages, activeSlug]
  );

  const activeLesson = lessons.find((l) => l.id === activeLessonId) || lessons[0] || null;
  const exercises = activeLesson?.exercises || [];
  const activeExercise =
    exercises.find((e) => e.id === activeExerciseId) || exercises[0] || null;
  const mySubmission = activeExercise?.submissions?.[0] || null;

  // Initialize lesson editor code when switching lesson/exercise
  useEffect(() => {
    if (workspaceMode !== "lessons" || !activeLesson) return;
    const ex = exercises.find((e) => e.id === activeExerciseId) || exercises[0] || null;
    if (ex && ex.id !== activeExerciseId) {
      setActiveExerciseId(ex.id);
    }

    const subCode = ex?.submissions?.[0]?.submitted_code;
    const starter = ex?.starter_code || activeLesson.tutorial_steps?.[0]?.starter_code || {};
    const initial = {
      python:
        subCode?.python ?? starter?.python ?? "# Écrivez votre code Python ici\nprint('Bonjour !')\n",
      html: subCode?.html ?? starter?.html ?? "<h1>Bonjour !</h1>\n",
      css:
        subCode?.css ??
        starter?.css ??
        "body { font-family: system-ui, sans-serif; padding: 16px; }\n",
    };

    setLessonCode(initial);
    setPreviewCode({ html: initial.html, css: initial.css });
    setConsoleOutput({ stdout: "", stderr: "", compile_output: "", error: null, meta: "" });
    setTestResults([]);
    setCodeTab(activeLesson.language === "css" ? "css" : "html");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceMode, activeLesson?.id, activeExercise?.id]);

  // Keep HTML/CSS preview synced when switching back to sandbox mode
  useEffect(() => {
    if (workspaceMode === "sandbox") {
      setPreviewCode({
        html: sandboxBuffers.html ?? "",
        css: sandboxBuffers.css ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspaceMode]);

  const isSandbox = workspaceMode === "sandbox";
  const lessonIsPython = activeLesson?.language === "python";
  const sandboxExecMode = activeLangObj?.execution_mode || "editor_only";
  const isEditorOnly = isSandbox && sandboxExecMode === "editor_only";
  const isPreviewMode = isSandbox
    ? sandboxExecMode === "browser_preview"
    : !lessonIsPython;

  const currentEditorMode = isSandbox
    ? activeLangObj?.editor_mode || "text"
    : lessonIsPython
    ? "python"
    : codeTab;

  const currentEditorValue = isSandbox
    ? sandboxBuffers[activeLangObj?.slug] ?? activeLangObj?.starter_code ?? ""
    : lessonCode[lessonIsPython ? "python" : codeTab] ?? "";

  const isGraded = mySubmission?.score !== null && mySubmission?.score !== undefined;
  const canManageLanguages = access.role === "teacher" || access.role === "admin_readonly";

  const academyHref = useMemo(() => {
    if (access.role === "admin_readonly") return "/admin/academie";
    if (access.role === "teacher") return "/enseignant/academie";
    return "/élève/academie";
  }, [access.role]);

  const handleEditorChange = (val) => {
    if (isSandbox && activeLangObj) {
      setSandboxBuffers((prev) => ({ ...prev, [activeLangObj.slug]: val }));
    } else if (!isSandbox) {
      setLessonCode((prev) => ({
        ...prev,
        [lessonIsPython ? "python" : codeTab]: val,
      }));
    }
  };

  async function handleCopyCode(bundleHtmlCss = false) {
    let textToCopy = currentEditorValue;
    if (bundleHtmlCss && isPreviewMode) {
      const h = (isSandbox ? sandboxBuffers.html : lessonCode.html) || "";
      const c = (isSandbox ? sandboxBuffers.css : lessonCode.css) || "";
      textToCopy = c.trim() ? `${h.trim()}\n\n<style>\n${c.trim()}\n</style>` : h.trim();
    }

    if (!String(textToCopy).trim()) {
      toast.warning("L'éditeur est vide — écris d'abord du code à copier.");
      return;
    }

    try {
      await copyTextToClipboard(textToCopy);
      setCopiedMode(bundleHtmlCss ? "bundle" : "single");
      toast.success("Code copié ! Prêt à coller dans l'Académie");
      setTimeout(() => setCopiedMode(null), 2400);
    } catch {
      toast.error("Impossible de copier dans le presse-papiers.");
    }
  }

  function loadTutorialExample(step) {
    const sc = step?.starter_code || {};
    const next = {
      python: sc.python ?? lessonCode.python,
      html: sc.html ?? lessonCode.html,
      css: sc.css ?? lessonCode.css,
    };
    setLessonCode(next);
    if (!lessonIsPython) {
      setPreviewCode({ html: next.html, css: next.css });
    }
    setTestResults([]);
    toast.success(`Exemple « ${step.title} » chargé dans l'éditeur !`);
  }

  function resetToStarter() {
    if (isSandbox && activeLangObj) {
      const starter = activeLangObj.starter_code ?? "";
      setSandboxBuffers((prev) => {
        const next = { ...prev, [activeLangObj.slug]: starter };
        if (sandboxExecMode === "browser_preview") {
          setPreviewCode({ html: next.html ?? "", css: next.css ?? "" });
        }
        return next;
      });
      setConsoleOutput({ stdout: "", stderr: "", compile_output: "", error: null, meta: "" });
      toast.info(`Code ${activeLangObj.name} réinitialisé au modèle de départ.`);
      return;
    }

    const starter = activeExercise?.starter_code || {};
    const next = {
      python: starter.python ?? "",
      html: starter.html ?? "",
      css: starter.css ?? "",
    };
    setLessonCode(next);
    if (!lessonIsPython) setPreviewCode({ html: next.html, css: next.css });
    setConsoleOutput({ stdout: "", stderr: "", compile_output: "", error: null, meta: "" });
    setTestResults([]);
    toast.info("Code réinitialisé au modèle de départ.");
  }

  async function handleRunCode(withTests = false) {
    // 1. Lessons Mode (existing Pyodide / HtmlCssSandbox + auto-tests)
    if (!isSandbox) {
      const tests = withTests ? activeExercise?.expected_output_or_tests || [] : [];
      if (lessonIsPython) {
        setRunning(true);
        try {
          const res = await runPythonInSandbox(lessonCode.python, tests);
          setConsoleOutput({
            stdout: res.stdout || "",
            stderr: res.stderr || "",
            compile_output: "",
            error: res.error || null,
            meta: "Pyodide WebAssembly",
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
        setPreviewCode({ html: lessonCode.html, css: lessonCode.css });
        if (withTests) setHtmlTestTrigger((n) => n + 1);
        else toast.success("Aperçu HTML/CSS actualisé !");
      }
      return;
    }

    // 2. Dynamic Free Sandbox Mode
    if (!activeLangObj || sandboxExecMode === "editor_only") return;

    if (sandboxExecMode === "browser_preview") {
      const htmlBuf =
        activeLangObj.editor_mode === "html"
          ? currentEditorValue
          : sandboxBuffers.html ?? "";
      const cssBuf =
        activeLangObj.editor_mode === "css"
          ? currentEditorValue
          : sandboxBuffers.css ?? "";
      setPreviewCode({ html: htmlBuf, css: cssBuf });
      toast.success("Aperçu HTML/CSS actualisé !");
      return;
    }

    if (sandboxExecMode === "browser_js") {
      setRunning(true);
      try {
        const res = await runJsInSandbox(currentEditorValue);
        setConsoleOutput({
          stdout: res.stdout || "",
          stderr: res.stderr || "",
          compile_output: "",
          error: res.error || null,
          meta: "JavaScript · Bac à sable navigateur",
        });
      } finally {
        setRunning(false);
      }
      return;
    }

    if (sandboxExecMode === "piston_api") {
      setRunning(true);
      try {
        const res = await InformatiqueApi.executeCode({
          language_slug: activeLangObj.slug,
          code: currentEditorValue,
          stdin: stdinValue,
        });
        const d = res?.data?.data || {};
        setConsoleOutput({
          stdout: d.stdout || "",
          stderr: d.stderr || "",
          compile_output: d.compile_output || "",
          error: d.timed_out
            ? "Exécution interrompue : temps limite dépassé."
            : null,
          meta: `Piston · ${d.runtime || activeLangObj.name}${d.version ? ` v${d.version}` : ""} · exit ${d.exit_code ?? 0}`,
        });
      } catch (err) {
        // Resilient fallback: if Python Piston endpoint is unavailable/rate-limited, run locally in Pyodide WASM!
        const status = err?.response?.status;
        if (activeLangObj.editor_mode === "python" && (!status || [429, 502, 504].includes(status))) {
          const fallback = await runPythonInSandbox(currentEditorValue, []);
          setConsoleOutput({
            stdout: fallback.stdout || "",
            stderr: fallback.stderr || "",
            compile_output: "",
            error: fallback.error || null,
            meta: "Python · Exécution locale WebAssembly (Pyodide)",
          });
        } else {
          const msg =
            err?.response?.data?.message ||
            "Erreur lors de l'exécution distante du code.";
          setConsoleOutput({
            stdout: "",
            stderr: "",
            compile_output: "",
            error: msg,
            meta: "Piston API",
          });
          toast.error(msg);
        }
      } finally {
        setRunning(false);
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
      let passed = testResults.length > 0 && testResults.every((t) => t.passed);
      if (
        lessonIsPython &&
        (activeExercise.expected_output_or_tests || []).length > 0 &&
        testResults.length === 0
      ) {
        const check = await runPythonInSandbox(
          lessonCode.python,
          activeExercise.expected_output_or_tests
        );
        setConsoleOutput({
          stdout: check.stdout || "",
          stderr: check.stderr || "",
          compile_output: "",
          error: check.error || null,
          meta: "Pyodide WebAssembly",
        });
        setTestResults(check.testResults || []);
        passed =
          (check.testResults || []).length > 0 && check.testResults.every((t) => t.passed);
      }

      const payloadCode = lessonIsPython
        ? { python: lessonCode.python }
        : { html: lessonCode.html, css: lessonCode.css };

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
              Cet espace est strictement réservé aux élèves inscrits en Informatique et au professeur d&apos;Informatique.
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
      <div className="rounded-2xl border border-border/70 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 shadow-lg">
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
                Espace Informatique · Éditeur VS Code
              </span>
              {access.read_only && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/30 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                  <Eye className="h-3 w-3" />
                  Supervision Admin
                </span>
              )}
              {isSandbox && lastSavedAt && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                  <Save className="h-2.5 w-2.5" />
                  Auto-sauvegardé {lastSavedAt}
                </span>
              )}
            </div>
            <h1 className="text-lg sm:text-xl font-bold truncate mt-0.5">
              {isSandbox
                ? `Bac à sable — ${dynamicLanguages.map((l) => l.name).join(" / ") || "Éditeur"}`
                : activeLesson?.title || "Cours & Environnement de Programmation"}
            </h1>
          </div>
        </div>

        {/* Mode Switcher + Language Manager (Teacher/Admin) + Academy Bridge */}
        <div className="flex flex-wrap items-center gap-2">
          {lessons.length > 0 && (
            <div className="inline-flex rounded-xl bg-white/10 p-1 text-xs">
              <button
                type="button"
                onClick={() => setWorkspaceMode("sandbox")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-all ${
                  isSandbox ? "bg-white text-slate-900" : "text-slate-300 hover:text-white"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                Éditeur Libre
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode("lessons")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-bold transition-all ${
                  !isSandbox ? "bg-white text-slate-900" : "text-slate-300 hover:text-white"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Cours ({lessons.length})
              </button>
            </div>
          )}

          {canManageLanguages && (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => setLanguagesModalOpen(true)}
              className="rounded-xl font-bold"
            >
              <Settings2 className="h-3.5 w-3.5 mr-1.5" />
              Gérer les langages
            </Button>
          )}

          {access.role === "student" && (
            <Button
              type="button"
              size="sm"
              onClick={() => setQuestsDrawerOpen(true)}
              className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold shadow-xs"
            >
              <BookOpen className="h-3.5 w-3.5 mr-1.5" />
              Consignes Quêtes
            </Button>
          )}

          <Link
            to={access.role === "student" ? "/informatique/deployer" : "/informatique/projets"}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition"
          >
            <Rocket className="h-3.5 w-3.5" />
            {access.role === "student" ? "Déployer sur takwa-projets.com" : "Projets Élèves"}
          </Link>

          <a
            href={academyHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 px-3 py-2 text-xs font-extrabold text-white shadow-xs transition"
          >
            <Gamepad2 className="h-3.5 w-3.5" />
            Ouvrir l&apos;Académie
            <ExternalLink className="h-3 w-3 opacity-80" />
          </a>
        </div>
      </div>

      {/* Lesson filter bar (only in Lessons mode) */}
      {!isSandbox && lessons.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-card px-4 py-2.5">
          <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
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
                  langFilter === f.id
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <select
            value={activeLesson?.id ?? ""}
            onChange={(e) => setActiveLessonId(Number(e.target.value))}
            className="rounded-xl border border-input bg-background text-xs font-medium px-3 py-1.5 max-w-[300px]"
          >
            {lessons.map((l) => (
              <option key={l.id} value={l.id}>
                [{LANG_META[l.language]?.label || l.language}] {l.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Empty state if Sandbox mode has zero active languages */}
      {isSandbox && dynamicLanguages.length === 0 ? (
        <EmptyState
          icon={Code2}
          title="Aucun langage actif pour le moment"
          description="Le professeur d'informatique n'a activé aucun langage dans l'éditeur."
        />
      ) : (
        /* MAIN WORKSPACE */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* LEFT PANE (only in Published Lessons mode) */}
          {!isSandbox && activeLesson && (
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
                {leftTab === "doc" && <MarkdownViewer content={activeLesson.documentation_md} />}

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
          )}

          {/* CODE EDITOR PANE (VS Code Dark+ style) */}
          <Card
            className={`${
              isEditorOnly
                ? "xl:col-span-12"
                : isSandbox
                ? "xl:col-span-7"
                : "xl:col-span-4"
            } rounded-2xl border-border/70 overflow-hidden shadow-sm`}
          >
            {/* Editor Header Bar: Dynamic Language Tabs + 1-click Copy */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 bg-slate-900 text-slate-200 border-b border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {isSandbox ? (
                  dynamicLanguages.map((lang) => {
                    const isSelected = activeLangObj?.slug === lang.slug;
                    return (
                      <button
                        key={lang.id}
                        type="button"
                        onClick={() => {
                          setActiveSlug(lang.slug);
                          setConsoleOutput({
                            stdout: "",
                            stderr: "",
                            compile_output: "",
                            error: null,
                            meta: "",
                          });
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all ${
                          isSelected
                            ? activeTabStyle(lang.editor_mode)
                            : "border-transparent text-slate-400 hover:text-white hover:bg-slate-800"
                        }`}
                      >
                        <span>{lang.name}</span>
                        <span className="text-[10px] opacity-70 hidden sm:inline">
                          ({filenameForLanguage(lang)})
                        </span>
                      </button>
                    );
                  })
                ) : lessonIsPython ? (
                  <span className="px-2.5 py-1 rounded-lg bg-slate-800 text-xs font-mono font-semibold text-sky-300">
                    main.py
                  </span>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setCodeTab("html")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold ${
                        codeTab === "html"
                          ? "bg-orange-500/20 text-orange-300 border border-orange-500/40"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      index.html
                    </button>
                    <button
                      type="button"
                      onClick={() => setCodeTab("css")}
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold ${
                        codeTab === "css"
                          ? "bg-violet-500/20 text-violet-300 border border-violet-500/40"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      styles.css
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopyCode(false)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                    copiedMode === "single"
                      ? "bg-emerald-600 text-white"
                      : "bg-indigo-600 hover:bg-indigo-500 text-white"
                  }`}
                >
                  {copiedMode === "single" ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Code copié !
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copier le code
                    </>
                  )}
                </button>

                {isPreviewMode && (
                  <button
                    type="button"
                    onClick={() => handleCopyCode(true)}
                    title="Copier le code HTML + CSS réunis pour coller dans l'Académie"
                    className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                      copiedMode === "bundle"
                        ? "border-emerald-500 bg-emerald-600 text-white"
                        : "border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700"
                    }`}
                  >
                    {copiedMode === "bundle" ? (
                      <Check className="h-3 w-3" />
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                    HTML+CSS
                  </button>
                )}
              </div>
            </div>

            <CodeEditor
              language={currentEditorMode}
              value={currentEditorValue}
              onChange={handleEditorChange}
              minHeight={isSandbox ? "500px" : "440px"}
            />

            {/* Optional STDIN input for Piston compiled/scripted languages */}
            {isSandbox && sandboxExecMode === "piston_api" && (
              <div className="border-t border-slate-800 bg-slate-900/95 px-3 py-2 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span className="font-mono text-[11px] text-slate-400 shrink-0">
                  Entrée standard (stdin) :
                </span>
                <input
                  type="text"
                  value={stdinValue}
                  onChange={(e) => setStdinValue(e.target.value)}
                  placeholder="Optionnel : valeurs lues par input() / scanf()..."
                  className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-xs text-slate-100 placeholder:text-slate-500"
                />
              </div>
            )}

            {/* Action Buttons (Run hidden automatically when execution_mode === 'editor_only') */}
            <div className="p-3 border-t border-border/70 bg-card flex flex-wrap items-center gap-2">
              {!isEditorOnly && (
                <Button
                  type="button"
                  size="sm"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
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
              )}

              <Button
                type="button"
                size="sm"
                variant={isEditorOnly ? "default" : "outline"}
                className={
                  isEditorOnly
                    ? "rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold"
                    : "rounded-xl border-indigo-300 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950/40 font-bold"
                }
                onClick={() => handleCopyCode(false)}
              >
                {copiedMode === "single" ? (
                  <Check className="h-3.5 w-3.5 mr-1.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5 mr-1.5" />
                )}
                {copiedMode === "single"
                  ? "Code copié ! Prêt à coller dans l'Académie"
                  : "Copier le code"}
              </Button>

              {isEditorOnly && (
                <span className="text-[11px] text-muted-foreground">
                  Mode éditeur seul : écris ton code puis copie-le dans l&apos;Académie.
                </span>
              )}

              {isSandbox && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="rounded-xl text-xs text-muted-foreground ml-auto"
                  onClick={resetToStarter}
                >
                  <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                  Réinitialiser
                </Button>
              )}

              {!isSandbox && activeExercise && (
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

              {!isSandbox && activeExercise && access.role === "student" && (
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

          {/* RIGHT PANE: Execution Console OR HTML/CSS Preview (hidden in editor_only mode) */}
          {!isEditorOnly && (
            <div className={`${isSandbox ? "xl:col-span-5" : "xl:col-span-4"} space-y-4`}>
              <Card className="rounded-2xl border-border/70 overflow-hidden shadow-sm">
                {isPreviewMode ? (
                  <HtmlCssSandbox
                    html={previewCode.html}
                    css={previewCode.css}
                    tests={!isSandbox ? activeExercise?.expected_output_or_tests || [] : []}
                    testTrigger={htmlTestTrigger}
                    onTestResults={handleHtmlTestResults}
                  />
                ) : (
                  <div className="flex flex-col">
                    <div className="flex items-center justify-between px-3 py-2.5 border-b border-slate-800 bg-slate-900 text-slate-200 text-xs font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                        Console {isSandbox ? activeLangObj?.name || "Sortie" : "Python"}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {consoleOutput.meta ||
                          (sandboxExecMode === "browser_js"
                            ? "Bac à sable JS navigateur"
                            : "Piston / WebAssembly")}
                      </span>
                    </div>
                    <div
                      className={`${
                        isSandbox ? "min-h-[420px] max-h-[540px]" : "min-h-[300px] max-h-[380px]"
                      } overflow-auto bg-slate-950 p-3.5 font-mono text-xs space-y-2`}
                    >
                      {running && (
                        <div className="text-sky-400 flex items-center gap-2">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Exécution en cours…
                        </div>
                      )}
                      {!running &&
                        !consoleOutput.stdout &&
                        !consoleOutput.stderr &&
                        !consoleOutput.compile_output &&
                        !consoleOutput.error && (
                          <div className="text-slate-500">
                            Cliquez sur « Exécuter le code » pour voir le résultat de votre programme ici.
                          </div>
                        )}
                      {consoleOutput.compile_output && (
                        <pre className="whitespace-pre-wrap text-amber-300 border-b border-amber-500/30 pb-2">
                          [Compilation]{"\n"}
                          {consoleOutput.compile_output}
                        </pre>
                      )}
                      {consoleOutput.stdout && (
                        <pre className="whitespace-pre-wrap text-emerald-300">
                          {consoleOutput.stdout}
                        </pre>
                      )}
                      {consoleOutput.stderr && (
                        <pre className="whitespace-pre-wrap text-amber-300">
                          {consoleOutput.stderr}
                        </pre>
                      )}
                      {consoleOutput.error && (
                        <pre className="whitespace-pre-wrap text-rose-400 border-t border-rose-500/30 pt-2">
                          {consoleOutput.error}
                        </pre>
                      )}
                    </div>
                  </div>
                )}
              </Card>

              {/* Workflow Tip Banner in Sandbox Mode */}
              {isSandbox && access.role === "student" && (
                <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/70 p-3.5 text-xs text-indigo-950 dark:border-indigo-900/70 dark:bg-indigo-950/35 dark:text-indigo-100 space-y-1.5">
                  <div className="font-extrabold flex items-center gap-1.5">
                    <Gamepad2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    Flux rapide vers l&apos;Académie Pratique
                  </div>
                  <p className="text-[11px] leading-relaxed opacity-90">
                    1. Ouvre <strong>« Consignes Quêtes »</strong> pour lire l&apos;énoncé sans quitter ton code.
                    <br />
                    2. Teste ton programme ici (sauvegardé automatiquement dans ton navigateur).
                    <br />
                    3. Clique sur <strong>« Copier le code »</strong> puis colle-le dans ta soumission sur l&apos;Académie !
                  </p>
                </div>
              )}

              {/* Automated Verification Results (Lessons Mode) */}
              {!isSandbox &&
                activeExercise &&
                (activeExercise.expected_output_or_tests || []).length > 0 && (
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
                                {res.detail && (
                                  <div className="text-[11px] opacity-85">{res.detail}</div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
            </div>
          )}
        </div>
      )}

      {/* Side-by-side Academy Quests & Memo Drawer */}
      <AcademyQuestsDrawer
        open={questsDrawerOpen}
        onClose={() => setQuestsDrawerOpen(false)}
      />

      {/* Teacher / Admin Dynamic Languages Manager Modal */}
      {canManageLanguages && (
        <InformatiqueLanguagesModal
          open={languagesModalOpen}
          onClose={() => setLanguagesModalOpen(false)}
          onChanged={loadWorkspace}
        />
      )}
    </div>
  );
}
