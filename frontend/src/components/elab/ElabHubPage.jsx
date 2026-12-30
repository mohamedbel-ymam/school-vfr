import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  FlaskConical,
  Atom,
  Calculator,
  Sparkles,
  Search,
  ClipboardCheck,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  Award,
  ToggleLeft,
  ToggleRight,
  Play,
  Users,
  X,
  Dna,
  Lock,
  BookOpen,
  Globe,
  Languages,
  Landmark,
  Scale,
  Terminal,
  GraduationCap,
  Unlock,
  ChevronDown,
  ChevronRight,
  FolderOpen,
  Layers,
} from "lucide-react";

import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Card, CardContent } from "../ui/card";
import { Input } from "../ui/input";
import { useAuth } from "../../context/AuthContext";
import ElabApi from "../../services/api/ElabApi";
import AdminElabAccessToggle from "./AdminElabAccessToggle";
import {
  DashboardSkeleton,
  EmptyState,
  SectionCard,
} from "../dashboard/DashboardPrimitives";

const SUBJECT_META = {
  math: {
    label: "Mathématiques",
    icon: Calculator,
    badge: "bg-violet-500/12 text-violet-700 dark:text-violet-300 border-violet-500/30",
    bar: "from-violet-500 to-fuchsia-500",
  },
  physics: {
    label: "Physique",
    icon: Atom,
    badge: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30",
    bar: "from-sky-500 to-indigo-500",
  },
  chemistry: {
    label: "Chimie",
    icon: FlaskConical,
    badge: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    bar: "from-emerald-500 to-teal-500",
  },
  svt: {
    label: "Biologie & Géologie",
    icon: Dna,
    badge: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
    bar: "from-amber-500 to-lime-500",
  },
  english: {
    label: "Anglais",
    icon: Languages,
    badge: "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/30",
    bar: "from-blue-500 to-cyan-500",
  },
  arabic: {
    label: "Arabe",
    icon: BookOpen,
    badge: "bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/30",
    bar: "from-teal-500 to-emerald-500",
  },
  history_geo: {
    label: "Histoire-Géographie",
    icon: Globe,
    badge: "bg-orange-500/12 text-orange-700 dark:text-orange-300 border-orange-500/30",
    bar: "from-orange-500 to-amber-500",
  },
  islamic_edu: {
    label: "Éducation Islamique",
    icon: Landmark,
    badge: "bg-emerald-600/12 text-emerald-800 dark:text-emerald-300 border-emerald-600/30",
    bar: "from-emerald-600 to-green-500",
  },
  french: {
    label: "Français",
    icon: BookOpen,
    badge: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
    bar: "from-indigo-500 to-blue-500",
  },
  philosophy: {
    label: "Philosophie",
    icon: Scale,
    badge: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
    bar: "from-rose-500 to-pink-500",
  },
};

const DIFF_LABELS = {
  beginner: "Débutant",
  intermediate: "Intermédiaire",
  advanced: "Avancé",
};

const STATUS_BADGE = {
  not_started: { label: "À démarrer", cls: "bg-muted text-muted-foreground" },
  in_progress: { label: "En cours", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" },
  submitted: { label: "Soumis", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  graded: { label: "Noté", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
};

export default function ElabHubPage() {
  const { anyRole } = useAuth();
  const isAdmin = anyRole(["admin", "superadmin"]);
  const isTeacher = anyRole(["teacher"]) && !isAdmin;
  const isStudent = anyRole(["student"]);
  const isParent = anyRole(["parent"]);

  const [subject, setSubject] = useState("all");
  const [catalogMode, setCatalogMode] = useState("all"); // "all" | "course" | "open"
  const [search, setSearch] = useState("");
  const [openLessons, setOpenLessons] = useState({});
  const [sandboxSectionOpen, setSandboxSectionOpen] = useState(true);
  const [activeTab, setActiveTab] = useState(
    isStudent ? "assigned" : isTeacher ? "catalog" : "catalog"
  );

  const [loading, setLoading] = useState(true);
  const [restrictedMessage, setRestrictedMessage] = useState("");
  const [elabScope, setElabScope] = useState(null);
  const [experiments, setExperiments] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [teacherClasses, setTeacherClasses] = useState([]);

  // Parent state
  const [children, setChildren] = useState([]);
  const [selectedChildId, setSelectedChildId] = useState("");
  const [parentLabs, setParentLabs] = useState({ summary: null, items: [] });

  // Teacher assign modal
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignForm, setAssignForm] = useState({
    class_id: "",
    title: "",
    due_date: "",
    max_score: 20,
    custom_parameters_json: "",
  });
  const [assignSaving, setAssignSaving] = useState(false);

  const sandboxPrefix = isStudent
    ? "/élève/elab/sandbox"
    : isAdmin
    ? "/admin/elab/sandbox"
    : isTeacher
    ? "/enseignant/elab/sandbox"
    : "/elab/sandbox";

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        ...(subject !== "all" ? { subject } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
        per_page: 100,
      };

      if (isParent) {
        const kidsRes = await ElabApi.parentChildren();
        const kids = Array.isArray(kidsRes?.data?.data) ? kidsRes.data.data : [];
        setChildren(kids);
        const targetId = selectedChildId || (kids[0]?.id ? String(kids[0].id) : "");
        setSelectedChildId(targetId);
        if (targetId) {
          const labsRes = await ElabApi.parentChildLabs(targetId);
          setParentLabs({
            summary: labsRes?.data?.summary ?? null,
            items: Array.isArray(labsRes?.data?.data) ? labsRes.data.data : [],
          });
        }
      } else if (isAdmin) {
        const expRes = await ElabApi.adminListExperiments(params);
        setExperiments(Array.isArray(expRes?.data?.data) ? expRes.data.data : []);
        if (expRes?.data?.elab_scope) setElabScope(expRes.data.elab_scope);
      } else if (isTeacher) {
        const [expRes, assignRes, clsRes] = await Promise.all([
          ElabApi.listExperiments(params),
          ElabApi.teacherListAssignments({
            ...(subject !== "all" ? { subject } : {}),
            per_page: 50,
          }),
          ElabApi.teacherListClasses(),
        ]);
        setExperiments(Array.isArray(expRes?.data?.data) ? expRes.data.data : []);
        if (expRes?.data?.elab_scope) setElabScope(expRes.data.elab_scope);
        setAssignments(Array.isArray(assignRes?.data?.data) ? assignRes.data.data : []);
        setTeacherClasses(Array.isArray(clsRes?.data?.data) ? clsRes.data.data : []);
      } else {
        // Student
        setRestrictedMessage("");
        const [sbRes, assignRes] = await Promise.all([
          ElabApi.studentSandboxList(params),
          ElabApi.studentListAssignments({
            ...(subject !== "all" ? { subject } : {}),
            per_page: 50,
          }),
        ]);
        setExperiments(Array.isArray(sbRes?.data?.data) ? sbRes.data.data : []);
        setAssignments(Array.isArray(assignRes?.data?.data) ? assignRes.data.data : []);
      }
    } catch (err) {
      if (err?.response?.status === 403 && err?.response?.data?.error === "elab_restricted") {
        setRestrictedMessage(
          err?.response?.data?.message ||
            "L'accès à l'E-Lab Sciences est temporairement restreint par l'administration."
        );
      } else {
        toast.error("Impossible de charger le hub E-Lab.");
      }
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isTeacher, isParent, subject, search, selectedChildId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleToggleExperiment(exp) {
    try {
      const res = await ElabApi.adminToggleExperiment(exp.id, !exp.is_active);
      const updated = res?.data?.data;
      setExperiments((prev) =>
        prev.map((item) => (item.id === exp.id ? { ...item, is_active: updated?.is_active ?? !exp.is_active } : item))
      );
      toast.success(updated?.is_active ? "Expérience activée." : "Expérience désactivée.");
    } catch {
      toast.error("Échec de la mise à jour de l'expérience.");
    }
  }

  function isFullCourseExperience(exp) {
    const dp = exp?.default_parameters || {};
    return (
      dp.lock_mission === false ||
      dp.lock_workshop === false ||
      /parcours complet/i.test(String(exp?.title || ""))
    );
  }

  function groupCourseExperimentsByLesson(list) {
    const map = new Map();
    for (const exp of list) {
      const chapter = (exp.course_chapter || "").trim() || "Autres cours dédiés";
      const level = (exp.target_level || "").trim();
      const key = `${exp.subject}::${level}::${chapter}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          subject: exp.subject,
          chapter,
          level,
          items: [],
        });
      }
      map.get(key).items.push(exp);
    }

    const groups = Array.from(map.values()).map((g) => ({
      ...g,
      items: [...g.items].sort((a, b) => {
        const aFull = isFullCourseExperience(a) ? 0 : 1;
        const bFull = isFullCourseExperience(b) ? 0 : 1;
        if (aFull !== bFull) return aFull - bFull;
        return String(a.title || "").localeCompare(String(b.title || ""), "fr", {
          numeric: true,
        });
      }),
    }));

    return groups.sort((a, b) => {
      const subjCmp = String(a.subject).localeCompare(String(b.subject), "fr");
      if (subjCmp !== 0) return subjCmp;
      return String(a.chapter).localeCompare(String(b.chapter), "fr");
    });
  }

  function toggleLessonFolder(key) {
    setOpenLessons((prev) => ({
      ...prev,
      [key]: !(prev[key] ?? false),
    }));
  }

  function renderExperimentCard(exp, { featured = false } = {}) {
    const subj = SUBJECT_META[exp.subject] || SUBJECT_META.physics;
    const SubjIcon = subj.icon;
    const assignedClasses = isTeacher
      ? assignments
          .filter((a) => Number(a.experiment_id) === Number(exp.id))
          .map((a) => a.school_class?.name)
          .filter(Boolean)
      : [];

    return (
      <Card
        key={exp.id}
        className={`rounded-2xl border bg-card/95 overflow-hidden transition-all flex flex-col ${
          featured ? "md:col-span-2 xl:col-span-3 ring-1 ring-amber-500/30" : ""
        } ${
          exp.is_active
            ? exp.requires_assignment
              ? "border-amber-500/40 hover:border-amber-500/70"
              : "border-border/70 hover:border-primary/40"
            : "border-dashed border-border opacity-70"
        }`}
      >
        <div className={`h-1.5 w-full bg-gradient-to-r ${subj.bar}`} />
        <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                <Badge variant="outline" className={`text-[10px] ${subj.badge}`}>
                  <SubjIcon className="h-3 w-3 mr-1" />
                  {subj.label}
                </Badge>
                {featured && (
                  <Badge className="text-[10px] bg-amber-500 text-slate-950 hover:bg-amber-500">
                    <Sparkles className="h-2.5 w-2.5 mr-1" />
                    Expérience complète de la leçon
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {(isTeacher || isAdmin) && exp.requires_assignment && (
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/35"
                  >
                    <Lock className="h-2.5 w-2.5 mr-1" />
                    Dédié au cours
                  </Badge>
                )}
                {(isTeacher || isAdmin) && !exp.requires_assignment && (
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                  >
                    <Unlock className="h-2.5 w-2.5 mr-1" />
                    Ouvert
                  </Badge>
                )}
                <Badge variant="secondary" className="text-[10px]">
                  {DIFF_LABELS[exp.difficulty_level] || exp.difficulty_level}
                </Badge>
              </div>
            </div>

            <h3 className="text-base font-bold text-foreground leading-snug">
              {exp.title}
            </h3>

            {(exp.target_level || exp.course_chapter) && (
              <div className="flex flex-wrap items-center gap-1.5">
                {exp.target_level && (
                  <Badge
                    variant="outline"
                    className="text-[10px] bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30"
                  >
                    <GraduationCap className="h-3 w-3 mr-1" />
                    {exp.target_level}
                  </Badge>
                )}
                {exp.course_chapter && (
                  <Badge variant="secondary" className="text-[10px]">
                    <BookOpen className="h-3 w-3 mr-1" />
                    {exp.course_chapter}
                  </Badge>
                )}
              </div>
            )}

            <p className="text-xs text-muted-foreground line-clamp-3">
              {exp.description}
            </p>

            {isTeacher && assignedClasses.length > 0 && (
              <div className="pt-1 flex flex-wrap items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="font-medium">
                  Attribué à : {[...new Set(assignedClasses)].join(", ")}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-border/50">
            <Button asChild size="sm" variant={isTeacher ? "outline" : "default"} className="flex-1 rounded-xl">
              <Link to={`${sandboxPrefix}/${exp.slug}`}>
                <Play className="h-3.5 w-3.5 mr-1.5" />
                {isStudent ? "Bac à sable" : "Tester"}
              </Link>
            </Button>

            {isTeacher && (
              <Button
                type="button"
                size="sm"
                className="flex-1 rounded-xl"
                onClick={() => openAssignModal(exp)}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                {exp.requires_assignment ? "Attribuer" : "Assigner"}
              </Button>
            )}

            {isAdmin && (
              <Button
                type="button"
                size="sm"
                variant={exp.is_active ? "outline" : "default"}
                className="rounded-xl"
                onClick={() => handleToggleExperiment(exp)}
              >
                {exp.is_active ? (
                  <>
                    <ToggleRight className="h-4 w-4 mr-1 text-emerald-500" /> Actif
                  </>
                ) : (
                  <>
                    <ToggleLeft className="h-4 w-4 mr-1" /> Désactivé
                  </>
                )}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  function normalizeLevelText(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function openAssignModal(exp) {
    let defaultClassId = teacherClasses[0]?.id ? String(teacherClasses[0].id) : "";
    if (exp?.target_level && teacherClasses.length > 0) {
      const targetNorm = normalizeLevelText(exp.target_level);
      const matched = teacherClasses.find((c) => {
        const nameNorm = normalizeLevelText(c.name);
        return nameNorm.includes(targetNorm) || targetNorm.includes(nameNorm);
      });
      if (matched?.id) {
        defaultClassId = String(matched.id);
      }
    }

    setAssignTarget(exp);
    setAssignForm({
      class_id: defaultClassId,
      title: `TP — ${exp.title}`,
      due_date: "",
      max_score: 20,
      custom_parameters_json: JSON.stringify(exp.default_parameters || {}, null, 2),
    });
  }

  async function handleCreateAssignment(e) {
    e.preventDefault();
    if (!assignTarget || !assignForm.class_id) {
      toast.error("Veuillez sélectionner une classe assignée.");
      return;
    }

    let customParams = null;
    if (assignForm.custom_parameters_json.trim()) {
      try {
        customParams = JSON.parse(assignForm.custom_parameters_json);
      } catch {
        toast.error("Paramètres personnalisés : JSON invalide.");
        return;
      }
    }

    setAssignSaving(true);
    try {
      await ElabApi.teacherCreateAssignment({
        experiment_id: assignTarget.id,
        class_id: Number(assignForm.class_id),
        title: assignForm.title.trim(),
        max_score: Number(assignForm.max_score) || 20,
        due_date: assignForm.due_date || null,
        custom_parameters: customParams,
      });
      toast.success("TP E-Lab assigné à la classe !");
      setAssignTarget(null);
      setActiveTab("assigned");
      loadData();
    } catch (err) {
      const msg = err?.response?.data?.message || "Impossible d'assigner ce TP.";
      toast.error(msg);
    } finally {
      setAssignSaving(false);
    }
  }

  async function handleDeleteAssignment(id) {
    try {
      await ElabApi.teacherDeleteAssignment(id);
      setAssignments((prev) => prev.filter((a) => a.id !== id));
      toast.success("Assignation supprimée.");
    } catch {
      toast.error("Erreur lors de la suppression.");
    }
  }

  if (loading && experiments.length === 0 && assignments.length === 0 && children.length === 0 && !restrictedMessage) {
    return <DashboardSkeleton kpiCount={3} />;
  }

  if (isStudent && restrictedMessage) {
    return (
      <div className="max-w-xl mx-auto my-10 rounded-3xl border border-amber-500/30 bg-card p-8 text-center shadow-sm space-y-5 animate-in fade-in duration-300">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <Lock className="h-8 w-8" />
        </div>
        <div className="space-y-2">
          <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
            Accès temporairement restreint
          </Badge>
          <h1 className="text-xl sm:text-2xl font-extrabold text-foreground">
            E-Lab Sciences non disponible pour le moment
          </h1>
          <p className="text-sm text-muted-foreground">{restrictedMessage}</p>
        </div>
        <Button asChild className="rounded-xl">
          <Link to="/élève/tableau de bord">Retour à mon tableau de bord</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* HERO HEADER */}
      <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white p-6 sm:p-7 shadow-sm">
        <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-sky-500/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-sky-200 border border-white/15">
                <FlaskConical className="h-3.5 w-3.5" />
                <span>
                  {isTeacher && elabScope?.is_informatique_super
                    ? "Laboratoire Virtuel Interactif • Accès Complet (Informatique)"
                    : isTeacher && elabScope?.teacher_subject_name
                    ? `Laboratoire Virtuel • Spécialité ${elabScope.teacher_subject_name}`
                    : "Laboratoire Virtuel Interactif • Maths, Physique, Chimie & SVT"}
                </span>
              </div>
              {isTeacher && elabScope?.is_informatique_super && (
                <div className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 border border-emerald-400/30">
                  <Terminal className="h-3 w-3" />
                  Toutes disciplines E-Lab débloquées
                </div>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              E-Lab Sciences & Simulation
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              {isStudent &&
                "Réalisez vos travaux pratiques assignés, enregistrez vos mesures expérimentales en temps réel ou explorez librement en mode Bac à sable."}
              {isTeacher &&
                "Assignez des simulations interactives à vos classes avec des paramètres personnalisés et corrigez les comptes-rendus expérimentaux."}
              {isAdmin &&
                "Pilotez le catalogue d'expériences interactives disponibles pour l'ensemble des classes et enseignants."}
              {isParent &&
                "Consultez en lecture seule l'avancement des travaux pratiques E-Lab, notes et commentaires des enseignants de vos enfants."}
            </p>
          </div>

          {isAdmin && (
            <div className="shrink-0">
              <AdminElabAccessToggle />
            </div>
          )}
        </div>
      </div>

      {/* PARENT READ-ONLY VIEW */}
      {isParent ? (
        <div className="space-y-5">
          {children.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {children.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedChildId(String(c.id))}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold border transition-all ${
                    String(selectedChildId) === String(c.id)
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-card border-border hover:bg-muted"
                  }`}
                >
                  <Users className="h-3.5 w-3.5" />
                  {c.firstname} {c.lastname}
                </button>
              ))}
            </div>
          )}

          <SectionCard
            title="Travaux Pratiques E-Lab de votre enfant"
            subtitle={
              parentLabs.summary
                ? `${parentLabs.summary.submitted}/${parentLabs.summary.total} soumis • ${parentLabs.summary.graded} notés${
                    parentLabs.summary.avg_pct != null ? ` • Moyenne ${parentLabs.summary.avg_pct}%` : ""
                  }`
                : "Suivi en lecture seule"
            }
            icon={FlaskConical}
            accent="indigo"
          >
            {parentLabs.items.length === 0 ? (
              <EmptyState
                icon={FlaskConical}
                title="Aucun TP E-Lab assigné"
                description="Les expériences assignées à la classe de votre enfant apparaîtront ici."
              />
            ) : (
              <div className="space-y-3">
                {parentLabs.items.map((item) => {
                  const st = STATUS_BADGE[item.status] || STATUS_BADGE.not_started;
                  const subj = SUBJECT_META[item.subject] || SUBJECT_META.physics;
                  return (
                    <div
                      key={item.assignment_id}
                      className="rounded-2xl border border-border/70 bg-muted/20 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className={`text-[10px] ${subj.badge}`}>
                            {subj.label}
                          </Badge>
                          <Badge variant="outline" className={`text-[10px] ${st.cls}`}>
                            {st.label}
                          </Badge>
                          {item.due_date && (
                            <span className="text-[11px] text-muted-foreground">
                              Échéance : {new Date(item.due_date).toLocaleDateString("fr-FR")}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-foreground">{item.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {item.experiment_title} • Pr. {item.teacher_name || "Enseignant"}
                        </p>
                        {item.teacher_feedback && (
                          <p className="text-xs text-foreground/85 italic bg-background/70 rounded-lg px-2.5 py-1.5 border border-border/50 mt-1">
                            « {item.teacher_feedback} »
                          </p>
                        )}
                      </div>

                      <div className="shrink-0 text-right">
                        {item.score != null ? (
                          <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 font-bold text-sm">
                            <Award className="h-4 w-4" />
                            {item.score} / {item.max_score}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Non noté</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </SectionCard>
        </div>
      ) : (
        <>
          {/* FILTERS & MODE TABS */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            {/* Subject Filter Pills (dynamically scoped to teacher's allowed E-Lab disciplines) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(() => {
                const defaultList = [
                  { key: "math", label: "Mathématiques" },
                  { key: "physics", label: "Physique" },
                  { key: "chemistry", label: "Chimie" },
                  { key: "svt", label: "Biologie & Géologie" },
                ];
                const disciplines =
                  Array.isArray(elabScope?.disciplines) ? elabScope.disciplines : defaultList;

                if (isTeacher && disciplines.length === 0) {
                  return null;
                }

                const pills = [
                  ...(disciplines.length > 1
                    ? [
                        {
                          key: "all",
                          label:
                            isTeacher && !elabScope?.has_full_access
                              ? "Toutes mes matières"
                              : "Toutes matières",
                          icon: Sparkles,
                        },
                      ]
                    : []),
                  ...disciplines.map((d) => ({
                    key: d.key,
                    label: SUBJECT_META[d.key]?.label || d.label,
                    icon: SUBJECT_META[d.key]?.icon || FlaskConical,
                  })),
                ];

                return pills.map((s) => {
                  const Icon = s.icon;
                  const active =
                    disciplines.length === 1 ? true : subject === s.key;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => setSubject(disciplines.length === 1 ? "all" : s.key)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all border ${
                        active
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-card text-muted-foreground border-border hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      {s.label}
                    </button>
                  );
                });
              })()}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(isStudent || isTeacher) && (
                <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setActiveTab("assigned")}
                    className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                      activeTab === "assigned"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {isStudent ? `Mes TP assignés (${assignments.length})` : `TP assignés (${assignments.length})`}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("catalog")}
                    className={`px-3 py-1 rounded-lg font-semibold transition-all ${
                      activeTab === "catalog"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {isStudent ? "Bac à sable libre" : "Catalogue & Assigner"}
                  </button>
                </div>
              )}

              <div className="relative w-52">
                <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un TP..."
                  className="h-9 pl-8 rounded-xl text-xs"
                />
              </div>
            </div>
          </div>

          {/* ASSIGNED LABS TAB (STUDENT & TEACHER) */}
          {activeTab === "assigned" && (isStudent || isTeacher) ? (
            assignments.length === 0 ? (
              <EmptyState
                icon={ClipboardCheck}
                title={isStudent ? "Aucun TP E-Lab assigné à votre classe" : "Vous n'avez pas encore assigné de TP"}
                description={
                  isStudent
                    ? "Explorez librement les simulations de Physique, Chimie et Maths dans l'onglet Bac à sable libre."
                    : "Basculez sur le Catalogue pour assigner une expérience à l'une de vos classes."
                }
                action={
                  <Button size="sm" onClick={() => setActiveTab("catalog")}>
                    {isStudent ? "Explorer le Bac à sable" : "Ouvrir le Catalogue"}
                  </Button>
                }
              />
            ) : (
              (() => {
                const groupedAssignments = new Map();
                for (const a of assignments) {
                  const exp = a.experiment || {};
                  const subjKey = exp.subject || "physics";
                  const chapter = (exp.course_chapter || "").trim() || "Autres TP E-Lab";
                  const level = (exp.target_level || "").trim();
                  const key = `assigned::${subjKey}::${level}::${chapter}`;
                  if (!groupedAssignments.has(key)) {
                    groupedAssignments.set(key, {
                      key,
                      subject: subjKey,
                      chapter,
                      level,
                      items: [],
                    });
                  }
                  groupedAssignments.get(key).items.push(a);
                }

                const groups = Array.from(groupedAssignments.values()).sort((a, b) => {
                  const aOther = a.chapter === "Autres TP E-Lab" ? 1 : 0;
                  const bOther = b.chapter === "Autres TP E-Lab" ? 1 : 0;
                  if (aOther !== bOther) return aOther - bOther;
                  return a.chapter.localeCompare(b.chapter, "fr");
                });

                const hasMultipleGroups =
                  groups.length > 1 ||
                  (groups.length === 1 && groups[0].chapter !== "Autres TP E-Lab");

                const renderAssignmentCard = (a) => {
                  const subj = SUBJECT_META[a.experiment?.subject] || SUBJECT_META.physics;
                  const SubjIcon = subj.icon;
                  const subStatus = a.my_submission?.status || "not_started";
                  const stBadge = STATUS_BADGE[subStatus] || STATUS_BADGE.not_started;

                  return (
                    <Card
                      key={a.id}
                      className="rounded-2xl border border-border/70 bg-card/95 overflow-hidden hover:border-primary/40 transition-all flex flex-col"
                    >
                      <div className={`h-1.5 w-full bg-gradient-to-r ${subj.bar}`} />
                      <CardContent className="p-5 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <Badge variant="outline" className={`text-[10px] ${subj.badge}`}>
                              <SubjIcon className="h-3 w-3 mr-1" />
                              {subj.label}
                            </Badge>
                            {isStudent ? (
                              <Badge variant="outline" className={`text-[10px] ${stBadge.cls}`}>
                                {stBadge.label}
                              </Badge>
                            ) : (
                              <Badge variant="secondary" className="text-[10px]">
                                {a.school_class?.name || "Classe"} • {a.submissions_count ?? 0} copie(s)
                              </Badge>
                            )}
                          </div>

                          <h3 className="text-base font-bold text-foreground leading-snug">
                            {a.title}
                          </h3>
                          {(a.experiment?.target_level || a.experiment?.course_chapter) && (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {a.experiment?.target_level && (
                                <Badge variant="outline" className="text-[10px] bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30">
                                  <GraduationCap className="h-3 w-3 mr-1" />
                                  {a.experiment.target_level}
                                </Badge>
                              )}
                              {a.experiment?.course_chapter && (
                                <Badge variant="secondary" className="text-[10px]">
                                  <BookOpen className="h-3 w-3 mr-1" />
                                  {a.experiment.course_chapter}
                                </Badge>
                              )}
                            </div>
                          )}
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {a.experiment?.description}
                          </p>

                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground pt-1">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {a.due_date ? new Date(a.due_date).toLocaleDateString("fr-FR") : "Sans échéance"}
                            </span>
                            <span>Barème : /{a.max_score}</span>
                            {isStudent && a.my_submission?.score != null && (
                              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                Note : {a.my_submission.score}/{a.max_score}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t border-border/50">
                          {isStudent ? (
                            <Button asChild size="sm" className="w-full rounded-xl">
                              <Link to={`/élève/elab/assignments/${a.id}`}>
                                <Play className="h-3.5 w-3.5 mr-1.5" />
                                {subStatus === "graded"
                                  ? "Voir ma correction"
                                  : subStatus === "submitted"
                                  ? "Consulter mon rendu"
                                  : "Ouvrir la paillasse"}
                              </Link>
                            </Button>
                          ) : (
                            <>
                              <Button asChild size="sm" className="flex-1 rounded-xl">
                                <Link to={`/enseignant/elab/assignments/${a.id}/review`}>
                                  <ClipboardCheck className="h-3.5 w-3.5 mr-1.5" />
                                  Corriger ({a.submissions_count ?? 0})
                                </Link>
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className="h-9 w-9 rounded-xl text-rose-600 hover:bg-rose-500/10"
                                onClick={() => handleDeleteAssignment(a.id)}
                                title="Supprimer l'assignation"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  );
                };

                if (!hasMultipleGroups) {
                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {assignments.map(renderAssignmentCard)}
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {groups.map((group) => {
                      const subj = SUBJECT_META[group.subject] || SUBJECT_META.physics;
                      const SubjIcon = subj.icon;
                      const isOpen = openLessons[group.key] ?? true;

                      return (
                        <div
                          key={group.key}
                          className="rounded-2xl border border-border/80 bg-card/95 overflow-hidden shadow-xs"
                        >
                          <div className={`h-1 w-full bg-gradient-to-r ${subj.bar}`} />
                          <button
                            type="button"
                            onClick={() =>
                              setOpenLessons((prev) => ({
                                ...prev,
                                [group.key]: !(prev[group.key] ?? true),
                              }))
                            }
                            className="w-full px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-left hover:bg-muted/35 transition-colors"
                          >
                            <div className="flex flex-wrap items-center gap-2">
                              <SubjIcon className="h-4 w-4 text-primary shrink-0" />
                              <span className="text-sm sm:text-base font-bold text-foreground">
                                {group.chapter}
                              </span>
                              <Badge variant="outline" className={`text-[10px] ${subj.badge}`}>
                                {subj.label}
                              </Badge>
                              {group.level && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30"
                                >
                                  <GraduationCap className="h-3 w-3 mr-1" />
                                  {group.level}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary" className="text-[11px]">
                                {group.items.length} TP
                              </Badge>
                              <span className="h-8 w-8 rounded-xl border border-border/70 bg-background inline-flex items-center justify-center text-muted-foreground">
                                {isOpen ? (
                                  <ChevronDown className="h-4 w-4" />
                                ) : (
                                  <ChevronRight className="h-4 w-4" />
                                )}
                              </span>
                            </div>
                          </button>

                          {isOpen && (
                            <div className="border-t border-border/60 bg-muted/15 p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                              {group.items.map(renderAssignmentCard)}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()
            )
          ) : (
            /* CATALOG / SANDBOX / ADMIN MANAGEMENT GRID */
            (() => {
              const hasCourseDedicated = experiments.some((e) => Boolean(e.requires_assignment));
              const filteredExperiments =
                (isTeacher || isAdmin) && hasCourseDedicated
                  ? experiments.filter((e) => {
                      if (catalogMode === "course") return Boolean(e.requires_assignment);
                      if (catalogMode === "open") return !e.requires_assignment;
                      return true;
                    })
                  : experiments;

              const courseCount = experiments.filter((e) => Boolean(e.requires_assignment)).length;
              const openCount = experiments.length - courseCount;

              if (experiments.length === 0) {
                return isTeacher && elabScope && elabScope.total_available === 0 ? (
                  <EmptyState
                    icon={FlaskConical}
                    title={
                      elabScope.teacher_subject_name
                        ? `Aucun laboratoire E-Lab pour « ${elabScope.teacher_subject_name} » pour le moment`
                        : "Aucune expérience E-Lab associée à votre spécialité"
                    }
                    description={
                      elabScope.teacher_subject_name
                        ? "Chaque enseignant accède uniquement aux expériences de sa spécialité. Vos laboratoires dédiés apparaîtront automatiquement ici dès leur ajout."
                        : "Aucune matière E-Lab n'est encore rattachée à votre compte enseignant."
                    }
                  />
                ) : (
                  <EmptyState
                    icon={FlaskConical}
                    title="Aucune expérience trouvée"
                    description="Modifiez vos filtres de matière ou de recherche."
                  />
                );
              }

              return (
                <div className="space-y-4">
                  {(isTeacher || isAdmin) && hasCourseDedicated && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border/70 bg-muted/30 px-3.5 py-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCatalogMode("all")}
                          className={`rounded-xl px-3 py-1 text-xs font-semibold transition-all ${
                            catalogMode === "all"
                              ? "bg-primary text-primary-foreground shadow-xs"
                              : "bg-background text-muted-foreground hover:text-foreground border border-border/60"
                          }`}
                        >
                          Toutes ({experiments.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCatalogMode("course")}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold transition-all ${
                            catalogMode === "course"
                              ? "bg-amber-600 text-white shadow-xs"
                              : "bg-background text-amber-700 dark:text-amber-300 hover:bg-amber-500/10 border border-amber-500/30"
                          }`}
                        >
                          <Lock className="h-3 w-3" />
                          Dédiées aux cours ({courseCount})
                        </button>
                        <button
                          type="button"
                          onClick={() => setCatalogMode("open")}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1 text-xs font-semibold transition-all ${
                            catalogMode === "open"
                              ? "bg-emerald-600 text-white shadow-xs"
                              : "bg-background text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 border border-emerald-500/30"
                          }`}
                        >
                          <Unlock className="h-3 w-3" />
                          Bac à sable ouvert ({openCount})
                        </button>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Les expériences dédiées aux cours restent verrouillées pour les élèves tant que vous ne les attribuez pas à leur niveau.
                      </p>
                    </div>
                  )}

                  {filteredExperiments.length === 0 ? (
                    <EmptyState
                      icon={FlaskConical}
                      title="Aucune expérience dans ce filtre"
                      description="Basculez sur « Toutes » pour voir l'ensemble de votre catalogue."
                    />
                  ) : (isTeacher || isAdmin) ? (
                    (() => {
                      const courseItems = filteredExperiments.filter((e) => Boolean(e.requires_assignment));
                      const openItems = filteredExperiments.filter((e) => !e.requires_assignment);
                      const lessonGroups = groupCourseExperimentsByLesson(courseItems);
                      const isSearching = search.trim().length > 0;
                      const allLessonsExpanded =
                        lessonGroups.length > 0 &&
                        lessonGroups.every((g) => Boolean(openLessons[g.key]));

                      return (
                        <div className="space-y-6">
                          {/* LESSON FOLDERS: Course-dedicated experiments grouped automatically by (subject, level, chapter) */}
                          {lessonGroups.length > 0 && (
                            <div className="space-y-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <FolderOpen className="h-4 w-4 text-amber-500" />
                                  <h2 className="text-sm font-bold text-foreground">
                                    Leçons & Expériences dédiées aux cours ({lessonGroups.length} {lessonGroups.length > 1 ? "leçons" : "leçon"})
                                  </h2>
                                </div>
                                {lessonGroups.length > 1 && !isSearching && (
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 text-xs rounded-xl"
                                    onClick={() => {
                                      const nextState = {};
                                      lessonGroups.forEach((g) => {
                                        nextState[g.key] = !allLessonsExpanded;
                                      });
                                      setOpenLessons(nextState);
                                    }}
                                  >
                                    {allLessonsExpanded ? "Tout replier" : "Tout ouvrir"}
                                  </Button>
                                )}
                              </div>

                              <div className="space-y-3">
                                {lessonGroups.map((group) => {
                                  const subj = SUBJECT_META[group.subject] || SUBJECT_META.physics;
                                  const SubjIcon = subj.icon;
                                  const isOpen =
                                    isSearching ||
                                    lessonGroups.length === 1 ||
                                    Boolean(openLessons[group.key]);

                                  const assignedInLessonCount = isTeacher
                                    ? group.items.filter((exp) =>
                                        assignments.some(
                                          (a) => Number(a.experiment_id) === Number(exp.id)
                                        )
                                      ).length
                                    : 0;

                                  return (
                                    <div
                                      key={group.key}
                                      className="rounded-2xl border border-border/80 bg-card/95 overflow-hidden shadow-xs transition-all"
                                    >
                                      <div className={`h-1 w-full bg-gradient-to-r ${subj.bar}`} />
                                      <button
                                        type="button"
                                        onClick={() => toggleLessonFolder(group.key)}
                                        className="w-full px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left hover:bg-muted/35 transition-colors"
                                      >
                                        <div className="flex items-start sm:items-center gap-3 min-w-0">
                                          <div className="mt-0.5 sm:mt-0 h-9 w-9 rounded-xl bg-amber-500/12 text-amber-600 dark:text-amber-300 border border-amber-500/30 flex items-center justify-center shrink-0">
                                            <SubjIcon className="h-4 w-4" />
                                          </div>
                                          <div className="min-w-0 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                              <span className="text-sm sm:text-base font-bold text-foreground">
                                                {group.chapter}
                                              </span>
                                              <Badge variant="outline" className={`text-[10px] ${subj.badge}`}>
                                                {subj.label}
                                              </Badge>
                                              {group.level && (
                                                <Badge
                                                  variant="outline"
                                                  className="text-[10px] bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30"
                                                >
                                                  <GraduationCap className="h-3 w-3 mr-1" />
                                                  {group.level}
                                                </Badge>
                                              )}
                                            </div>
                                            <p className="text-[11px] text-muted-foreground">
                                              Cliquez pour {isOpen ? "replier" : "afficher"} le parcours complet et les sous-expériences de cette leçon.
                                            </p>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                          {isTeacher && assignedInLessonCount > 0 && (
                                            <Badge
                                              variant="outline"
                                              className="text-[10px] bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                                            >
                                              <CheckCircle2 className="h-3 w-3 mr-1" />
                                              {assignedInLessonCount} attribuée{assignedInLessonCount > 1 ? "s" : ""}
                                            </Badge>
                                          )}
                                          <Badge variant="secondary" className="text-[11px] font-semibold">
                                            <Layers className="h-3 w-3 mr-1" />
                                            {group.items.length} expérience{group.items.length > 1 ? "s" : ""}
                                          </Badge>
                                          <span className="h-8 w-8 rounded-xl border border-border/70 bg-background inline-flex items-center justify-center text-muted-foreground">
                                            {isOpen ? (
                                              <ChevronDown className="h-4 w-4" />
                                            ) : (
                                              <ChevronRight className="h-4 w-4" />
                                            )}
                                          </span>
                                        </div>
                                      </button>

                                      {isOpen && (
                                        <div className="border-t border-border/60 bg-muted/15 p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                          {group.items.map((exp) =>
                                            renderExperimentCard(exp, {
                                              featured:
                                                group.items.length > 1 &&
                                                isFullCourseExperience(exp),
                                            })
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* OPEN SANDBOX SECTION: Always-open experiments grouped cleanly below */}
                          {openItems.length > 0 && (
                            <div className="rounded-2xl border border-border/75 bg-card/70 overflow-hidden">
                              <button
                                type="button"
                                onClick={() => setSandboxSectionOpen((o) => !o)}
                                className="w-full px-4 sm:px-5 py-3 flex items-center justify-between gap-2 text-left hover:bg-muted/30 transition-colors"
                              >
                                <div className="flex items-center gap-2">
                                  <Unlock className="h-4 w-4 text-emerald-500" />
                                  <span className="text-sm font-bold text-foreground">
                                    Bac à sable libre (expériences ouvertes à tous les élèves)
                                  </span>
                                  <Badge variant="secondary" className="text-[11px]">
                                    {openItems.length}
                                  </Badge>
                                </div>
                                <span className="h-8 w-8 rounded-xl border border-border/70 bg-background inline-flex items-center justify-center text-muted-foreground">
                                  {sandboxSectionOpen || isSearching || catalogMode === "open" ? (
                                    <ChevronDown className="h-4 w-4" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4" />
                                  )}
                                </span>
                              </button>

                              {(sandboxSectionOpen || isSearching || catalogMode === "open") && (
                                <div className="border-t border-border/60 p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                                  {openItems.map((exp) => renderExperimentCard(exp))}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {filteredExperiments.map((exp) => renderExperimentCard(exp))}
                    </div>
                  )}
                </div>
              );
            })()
          )}
        </>
      )}

      {/* TEACHER ASSIGN EXPERIMENT MODAL */}
      {assignTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-foreground">Assigner un TP E-Lab</h2>
                <p className="text-xs text-muted-foreground">{assignTarget.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setAssignTarget(null)}
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="p-5 space-y-4">
              {assignTarget.requires_assignment && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    Expérience dédiée au cours (attribution requise)
                  </p>
                  <p className="text-[11px] opacity-90">
                    Cette expérience sera débloquée uniquement pour les élèves du niveau sélectionné ci-dessous.
                    {assignTarget.target_level ? ` Niveau conseillé : ${assignTarget.target_level}.` : ""}
                    {assignTarget.course_chapter ? ` Chapitre : ${assignTarget.course_chapter}.` : ""}
                  </p>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Classe / Niveau cible</label>
                <select
                  required
                  value={assignForm.class_id}
                  onChange={(e) => setAssignForm((f) => ({ ...f, class_id: e.target.value }))}
                  className="w-full h-10 rounded-xl border border-border bg-background px-3 text-sm"
                >
                  <option value="">— Sélectionner une classe —</option>
                  {teacherClasses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">Titre du TP</label>
                <Input
                  required
                  value={assignForm.title}
                  onChange={(e) => setAssignForm((f) => ({ ...f, title: e.target.value }))}
                  className="rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Date limite</label>
                  <Input
                    type="datetime-local"
                    value={assignForm.due_date}
                    onChange={(e) => setAssignForm((f) => ({ ...f, due_date: e.target.value }))}
                    className="rounded-xl"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-foreground">Barème maximal</label>
                  <Input
                    type="number"
                    min={1}
                    max={100}
                    value={assignForm.max_score}
                    onChange={(e) => setAssignForm((f) => ({ ...f, max_score: e.target.value }))}
                    className="rounded-xl"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-foreground">
                  Paramètres initiaux personnalisés (JSON optionnel)
                </label>
                <textarea
                  rows={4}
                  value={assignForm.custom_parameters_json}
                  onChange={(e) =>
                    setAssignForm((f) => ({ ...f, custom_parameters_json: e.target.value }))
                  }
                  className="w-full rounded-xl border border-border bg-background p-2.5 text-xs font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setAssignTarget(null)}>
                  Annuler
                </Button>
                <Button type="submit" disabled={assignSaving}>
                  <CheckCircle2 className="h-4 w-4 mr-1.5" />
                  {assignSaving ? "Assignation…" : "Confirmer l'assignation"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
