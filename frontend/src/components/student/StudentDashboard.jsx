import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  FlaskConical,
  Trophy,
  Star,
  Calendar,
  TrendingUp,
  ClipboardList,
  BookOpen,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Clock,
  FileText,
  Zap,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { useAuth } from "../../context/AuthContext.jsx";
import { STUDENT_DASHBOARD_ROUTE } from "../../router/pahts.js";
import DashboardApi from "../../services/api/DashboardApi";
import {
  KpiCard,
  SectionCard,
  EmptyState,
  DashboardSkeleton,
  ChartTooltip,
} from "../dashboard/DashboardPrimitives";
import StudentInfoSessionBanner from "./StudentInfoSessionBanner.jsx";

/* ---------------- Existing Degree Slug Preservation ---------------- */

const CANON = new Set([
  "college-3eme",
  "tronc-commun",
  "bac1-se",
  "bac1-sm",
  "bac2",
  "bac2-gr1",
  "bac2-gr2",
]);

const DEGREE_THEMES = {
  "college-3eme": "from-sky-950 via-blue-900 to-indigo-950",
  "tronc-commun": "from-indigo-950 via-violet-900 to-slate-900",
  "bac1-se": "from-emerald-950 via-teal-900 to-slate-900",
  "bac1-sm": "from-indigo-950 via-blue-900 to-slate-900",
  "bac2-gr1": "from-violet-950 via-purple-900 to-slate-900",
  "bac2-gr2": "from-amber-950 via-orange-900 to-slate-900",
  default: "from-indigo-950 via-slate-900 to-indigo-950",
};

const DAYS = [
  { val: 1, short: "Lun", full: "Lundi" },
  { val: 2, short: "Mar", full: "Mardi" },
  { val: 3, short: "Mer", full: "Mercredi" },
  { val: 4, short: "Jeu", full: "Jeudi" },
  { val: 5, short: "Ven", full: "Vendredi" },
  { val: 6, short: "Sam", full: "Samedi" },
];

const norm = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

function mapSynonymToCanon(s) {
  if (!s) return null;
  const n = norm(s);
  const c = n.replace(/[^a-z0-9]/g, "");
  if (CANON.has(n)) return n;
  if (c.includes("college") || n.includes("3eme") || n === "3e") return "college-3eme";
  if (n.includes("tronc") || c === "tronccommun" || c === "tc") return "tronc-commun";
  if ((n.includes("bac 1") || c.includes("bac1")) && (n.includes("se") || n.includes("experiment"))) return "bac1-se";
  if ((n.includes("bac 1") || c.includes("bac1")) && (n.includes("sm") || n.includes("math"))) return "bac1-sm";
  if ((n.includes("bac 2") || c.includes("bac2")) && (n.includes("gr1") || n.includes("groupe 1"))) return "bac2-gr1";
  if ((n.includes("bac 2") || c.includes("bac2")) && (n.includes("gr2") || n.includes("groupe 2"))) return "bac2-gr2";
  if (n.includes("bac 2") || c.includes("bac2")) return "bac2";
  return null;
}

export default function StudentDashboard() {
  const { degree: routeToken } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gradeView, setGradeView] = useState("trend");

  // Default active timetable day to today (Mon=1..Sat=6, fallback Mon on Sunday)
  const jsDay = new Date().getDay();
  const initialDay = jsDay >= 1 && jsDay <= 6 ? jsDay : 1;
  const [activeDay, setActiveDay] = useState(initialDay);

  const canonicalSlug = useMemo(() => {
    return (
      mapSynonymToCanon(user?.degree?.slug) ||
      mapSynonymToCanon(user?.degree_slug) ||
      mapSynonymToCanon(user?.degree?.name) ||
      mapSynonymToCanon(data?.student?.degree?.slug) ||
      null
    );
  }, [user, data]);

  // Preserve canonical degree route URL if matched
  useEffect(() => {
    if (canonicalSlug && routeToken !== canonicalSlug) {
      navigate(`${STUDENT_DASHBOARD_ROUTE}/${encodeURIComponent(canonicalSlug)}`, {
        replace: true,
      });
    }
  }, [canonicalSlug, routeToken, navigate]);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await DashboardApi.studentSummary();
      setData(res?.data?.data ?? null);
    } catch {
      toast.error("Impossible de charger votre espace élève.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  if (loading && !data) {
    return <DashboardSkeleton kpiCount={4} />;
  }

  const student = data?.student ?? {};
  const gamification = data?.gamification ?? {};
  const kpis = data?.kpis ?? {};
  const gradeTrend = data?.grade_trend ?? [];
  const subjectAverages = data?.subject_averages ?? [];
  const upcomingHomeworks = data?.upcoming_homeworks ?? [];
  const assignedTests = data?.assigned_tests ?? [];
  const timetable = data?.timetable ?? [];
  const recommendedLabs = data?.recommended_labs ?? [];

  const dayLessons = timetable.filter((t) => Number(t.day_of_week) === activeDay);
  const heroGradient = DEGREE_THEMES[canonicalSlug] || DEGREE_THEMES.default;

  const firstName = user?.firstname || student?.full_name?.split(" ")[0] || "Élève";
  const degreeLabel = student?.degree?.name || user?.degree?.name || "Classe";

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* GAMIFIED PROGRESS HERO */}
      <div
        className={`relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br ${heroGradient} text-white p-6 sm:p-7 shadow-sm`}
      >
        <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-indigo-400/20 blur-3xl pointer-events-none" />
        <div className="absolute right-24 -bottom-16 h-44 w-44 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1 text-[11px] font-semibold text-indigo-100 border border-white/15">
                <Trophy className="h-3.5 w-3.5 text-amber-300" />
                Niveau {gamification.level ?? 1} • {gamification.rank_title || "Apprenti Curieux"}
              </span>
              <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90">
                {degreeLabel}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Bon retour, {firstName} !
            </h1>
            <p className="text-sm text-white/80 max-w-xl">
              Complétez vos ateliers E-Lab, restez régulier en classe et suivez votre progression académique en temps réel.
            </p>

            <div className="pt-2 flex flex-wrap gap-2">
              <Button asChild size="sm" className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold shadow-sm">
                <Link to="/élève/elab">
                  <FlaskConical className="h-4 w-4 mr-1.5" />
                  Ouvrir l'espace E-Lab
                </Link>
              </Button>
              <Button asChild size="sm" variant="secondary" className="rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/15">
                <Link to="/élève/tests">
                  <BookOpen className="h-3.5 w-3.5 mr-1.5" />
                  Mes examens ({kpis.active_tests ?? 0})
                </Link>
              </Button>
            </div>
          </div>

          {/* XP PROGRESS CARD */}
          <div className="lg:col-span-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl bg-amber-400/20 text-amber-300 flex items-center justify-center">
                  <Zap className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-white/75">Expérience totale</p>
                  <p className="text-lg font-bold leading-tight">
                    {gamification.xp ?? 0} XP
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-amber-200">
                Objectif : {gamification.next_level_xp ?? 300} XP
              </span>
            </div>

            <div className="space-y-1">
              <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-sky-400 transition-all duration-500"
                  style={{ width: `${gamification.level_progress_pct ?? 10}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] text-white/75">
                <span>{gamification.completed_labs ?? 0}/{gamification.total_labs ?? 0} E-Labs complétés</span>
                <span>{gamification.completed_tests ?? 0} examens validés</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* INFORMATIQUE SESSION REMINDER & WEB PUSH BANNER */}
      <StudentInfoSessionBanner />

      {/* KPI GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Moyenne générale"
          value={kpis.avg_on_20 != null ? `${kpis.avg_on_20}/20` : "—"}
          subtext={`${kpis.grades_count ?? 0} évaluations enregistrées`}
          icon={TrendingUp}
          accent="indigo"
          to="/élève/notes"
        />
        <KpiCard
          label="Assiduité (30j)"
          value={`${kpis.attendance_rate ?? 100}%`}
          subtext={`${kpis.absences_30d ?? 0} abs. non justifiées`}
          icon={ShieldCheck}
          accent={(kpis.attendance_rate ?? 100) >= 90 ? "emerald" : "amber"}
        />
        <KpiCard
          label="Ateliers E-Lab"
          value={`${gamification.completed_labs ?? 0}/${gamification.total_labs ?? 0}`}
          subtext={`${gamification.lab_attempts ?? 0} sessions lancées`}
          icon={FlaskConical}
          accent="violet"
          to="/élève/elab"
        />
        <KpiCard
          label="Discipline & conduite"
          value={kpis.avg_stars != null ? `${kpis.avg_stars} ★` : "—"}
          subtext={`${kpis.upcoming_hw ?? 0} devoirs à rendre`}
          icon={Star}
          accent="amber"
          to="/élève/discipline"
        />
      </div>

      {/* GRADE TRENDS + INTERACTIVE TIMETABLE */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <SectionCard
          className="xl:col-span-7"
          title="Évolution de mes notes"
          subtitle="Courbe de progression sur 20 et moyennes par matière"
          icon={TrendingUp}
          accent="indigo"
          action={
            <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
              <button
                type="button"
                onClick={() => setGradeView("trend")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                  gradeView === "trend"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Progression
              </button>
              <button
                type="button"
                onClick={() => setGradeView("subjects")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                  gradeView === "subjects"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Par matière
              </button>
            </div>
          }
        >
          {gradeTrend.length === 0 ? (
            <EmptyState
              icon={TrendingUp}
              title="Pas encore de notes publiées"
              description="Dès que vos professeurs publieront vos résultats, votre courbe de progression s'affichera ici."
              compact
            />
          ) : gradeView === "trend" ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={gradeTrend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="studentGradeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 20]} tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip suffix="/20" />} />
                  <Area
                    type="monotone"
                    dataKey="score_on_20"
                    name="Note (/20)"
                    stroke="#6366f1"
                    strokeWidth={2.5}
                    fill="url(#studentGradeGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={subjectAverages} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" />
                  <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 20]} tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip suffix="/20" />} />
                  <Bar dataKey="avg_on_20" name="Moyenne" fill="#10b981" radius={[8, 8, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        {/* INTERACTIVE TIMETABLE */}
        <SectionCard
          className="xl:col-span-5"
          title="Mon emploi du temps"
          subtitle="Sélectionnez un jour pour consulter vos séances"
          icon={Calendar}
          accent="sky"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/élève/emploi du temps">
                Complet <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          }
        >
          <div className="flex items-center gap-1.5 mb-4 overflow-x-auto pb-1">
            {DAYS.map((d) => (
              <button
                key={d.val}
                type="button"
                onClick={() => setActiveDay(d.val)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
                  activeDay === d.val
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {d.short}
              </button>
            ))}
          </div>

          {dayLessons.length === 0 ? (
            <EmptyState
              icon={Clock}
              title={`Aucun cours le ${DAYS.find((d) => d.val === activeDay)?.full || "jour choisi"}`}
              description="Profitez-en pour réviser ou explorer un atelier E-Lab."
              compact
            />
          ) : (
            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {dayLessons.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/20 p-3"
                >
                  <div className="rounded-lg bg-sky-500/12 text-sky-700 dark:text-sky-300 px-2.5 py-1.5 text-center shrink-0">
                    <p className="text-xs font-bold leading-none">{lesson.start_time || "--:--"}</p>
                    <p className="text-[10px] opacity-80 mt-0.5">{lesson.end_time || ""}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {lesson.subject_name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {lesson.teacher_name || "Enseignant"}
                      {lesson.room_name ? ` • Salle ${lesson.room_name}` : ""}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* E-LAB WORKSPACE + UPCOMING ASSIGNMENTS & TESTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard
          className="lg:col-span-6"
          title="Espace E-Lab Interactif"
          subtitle="Manipulez des simulations scientifiques et gagnez +150 XP par atelier"
          icon={FlaskConical}
          accent="violet"
          action={
            <Button asChild size="sm" variant="outline" className="rounded-xl text-xs">
              <Link to="/lab">
                Tout explorer <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          }
        >
          {recommendedLabs.length === 0 ? (
            <EmptyState
              icon={FlaskConical}
              title="Catalogue E-Lab en préparation"
              description="Vos expériences interactives seront bientôt disponibles ici."
              compact
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {recommendedLabs.map((lab) => (
                <Link
                  key={lab.id}
                  to={`/lab/${lab.slug}`}
                  className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-border/70 bg-muted/20 p-3.5 hover:border-violet-500/40 hover:bg-violet-500/5 transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-foreground group-hover:text-violet-600 dark:group-hover:text-violet-300 line-clamp-2">
                      {lab.title}
                    </p>
                    {lab.completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <Sparkles className="h-4 w-4 text-violet-400 shrink-0 mt-0.5" />
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="uppercase font-medium">{lab.subject}</span>
                    <span className="font-semibold text-violet-600 dark:text-violet-300">
                      {lab.completed ? "Rejouer →" : "Démarrer →"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          className="lg:col-span-6"
          title="Devoirs & Examens à venir"
          subtitle="Restez à jour sur vos échéances"
          icon={ClipboardList}
          accent="amber"
          action={
            <div className="flex gap-1">
              <Button asChild variant="ghost" size="sm" className="text-xs">
                <Link to="/élève/devoirs">Devoirs</Link>
              </Button>
              <Button asChild variant="ghost" size="sm" className="text-xs">
                <Link to="/élève/documents">
                  <FileText className="h-3.5 w-3.5 mr-1" /> Docs
                </Link>
              </Button>
            </div>
          }
        >
          {upcomingHomeworks.length === 0 && assignedTests.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Tout est à jour !"
              description="Aucun devoir ni examen en attente pour le moment."
              compact
            />
          ) : (
            <div className="space-y-2.5">
              {assignedTests.map((t) => (
                <Link
                  key={`test-${t.id}`}
                  to={`/élève/tests/${t.id}/start`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/5 px-3.5 py-2.5 hover:bg-indigo-500/10 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      Examen en ligne • {t.global_time_minutes} min • {t.total_questions} questions
                    </p>
                  </div>
                  <Badge className="shrink-0 text-[11px]">Commencer</Badge>
                </Link>
              ))}

              {upcomingHomeworks.map((hw) => (
                <div
                  key={`hw-${hw.id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{hw.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {hw.subject_name || "Matière"} • {hw.teacher_name || "Professeur"}
                    </p>
                  </div>
                  <Badge variant="outline" className="shrink-0 text-[11px]">
                    {hw.due_at ? new Date(hw.due_at).toLocaleDateString("fr-FR") : "À faire"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
