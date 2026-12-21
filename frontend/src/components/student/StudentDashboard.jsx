import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  FlaskConical,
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
  Code2,
  MessageSquareQuote,
  MapPin,
  User,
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
import UpcomingNotificationsBanner from "../notifications/UpcomingNotificationsBanner.jsx";

const CANON = new Set([
  "college-3eme",
  "tronc-commun",
  "bac1-se",
  "bac1-sm",
  "bac2",
]);

const DEGREE_THEMES = {
  "college-3eme": "from-sky-950 via-blue-900 to-indigo-950",
  "tronc-commun": "from-indigo-950 via-violet-900 to-slate-900",
  "bac1-se": "from-emerald-950 via-teal-900 to-slate-900",
  "bac1-sm": "from-indigo-950 via-blue-900 to-slate-900",
  bac2: "from-violet-950 via-purple-900 to-slate-900",
  default: "from-indigo-950 via-slate-900 to-indigo-950",
};

const DAYS = [
  { val: 1, short: "Lun", full: "Lundi" },
  { val: 2, short: "Mar", full: "Mardi" },
  { val: 3, short: "Mer", full: "Mercredi" },
  { val: 4, short: "Jeu", full: "Jeudi" },
  { val: 5, short: "Ven", full: "Vendredi" },
  { val: 6, short: "Sam", full: "Samedi" },
  { val: 7, short: "Dim", full: "Dimanche" },
];

const LAB_SUBJECT_LABELS = {
  physics: "Physique",
  chemistry: "Chimie",
  svt: "SVT",
  math: "Mathématiques",
  english: "Anglais",
  arabic: "Arabe",
  french: "Français",
  history_geo: "Histoire-Géo",
  islamic_education: "Éducation Islamique",
  philosophy: "Philosophie",
};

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
  if (n.includes("bac 2") || c.includes("bac2")) return "bac2";
  return null;
}

function toMins(hhmm) {
  if (!hhmm) return null;
  const m = String(hhmm).match(/^(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function findCurrentOrNextLesson(timetable) {
  if (!Array.isArray(timetable) || timetable.length === 0) return null;
  const now = new Date();
  const nowDow = now.getDay() === 0 ? 7 : now.getDay();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  let best = null;
  let bestDelta = Infinity;

  for (const slot of timetable) {
    const dow = Number(slot.day_of_week);
    const sm = toMins(slot.start_time);
    const em = toMins(slot.end_time);
    if (!dow || sm == null) continue;

    if (dow === nowDow && em != null && nowMins >= sm && nowMins < em) {
      return { status: "live", slot, dayLabel: DAYS.find((d) => d.val === dow)?.full || "" };
    }

    const dayDelta = (dow - nowDow + 7) % 7;
    const delta = dayDelta * 1440 + (sm - nowMins);
    if (delta > 0 && delta < bestDelta) {
      bestDelta = delta;
      best = {
        status: "next",
        slot,
        dayLabel: dayDelta === 0 ? "Aujourd'hui" : DAYS.find((d) => d.val === dow)?.full || "",
      };
    }
  }
  return best;
}

export default function StudentDashboard() {
  const { degree: routeToken } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gradeView, setGradeView] = useState("trend");

  const jsDay = new Date().getDay();
  const initialDay = jsDay === 0 ? 7 : jsDay;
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

  const timetable = data?.timetable ?? [];
  const nextUp = useMemo(() => findCurrentOrNextLesson(timetable), [timetable]);

  if (loading && !data) {
    return <DashboardSkeleton kpiCount={4} />;
  }

  const student = data?.student ?? {};
  const features = data?.features ?? {};
  const elabProgress = data?.elab_progress ?? {};
  const kpis = data?.kpis ?? {};
  const gradeTrend = data?.grade_trend ?? [];
  const subjectAverages = data?.subject_averages ?? [];
  const recentRatings = data?.recent_ratings ?? [];
  const upcomingHomeworks = data?.upcoming_homeworks ?? [];
  const recentDocuments = data?.recent_documents ?? [];
  const assignedTests = data?.assigned_tests ?? [];
  const recommendedLabs = data?.recommended_labs ?? [];

  const elabEnabled = Boolean(features.elab_enabled);
  const canAccessInfo = Boolean(features.can_access_informatique);
  const hasAttendanceRecords = (kpis.attendance_marked_count ?? 0) > 0;

  const dayLessons = timetable.filter((t) => Number(t.day_of_week) === activeDay);
  const heroGradient = DEGREE_THEMES[canonicalSlug] || DEGREE_THEMES.default;

  const firstName = user?.firstname || student?.full_name?.split(" ")[0] || "Élève";
  const degreeLabel = student?.degree?.name || user?.degree?.name || "Classe";

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* REAL-DATA HERO WITH LIVE NEXT CLASS */}
      <div
        className={`relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br ${heroGradient} text-white p-6 sm:p-7 shadow-sm`}
      >
        <div className="absolute -right-12 -top-12 h-56 w-56 rounded-full bg-indigo-400/20 blur-3xl pointer-events-none" />
        <div className="absolute right-24 -bottom-16 h-44 w-44 rounded-full bg-emerald-400/15 blur-3xl pointer-events-none" />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-white/12 px-3 py-1 text-[11px] font-semibold text-white border border-white/15">
                {degreeLabel}
              </span>
              <span className="inline-flex items-center rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/85">
                {new Date().toLocaleDateString("fr-FR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </span>
              {canAccessInfo && student.academy_xp_points != null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-200 border border-amber-300/30">
                  <Code2 className="h-3.5 w-3.5" />
                  Académie Info : {student.academy_xp_points} XP
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Bonjour, {firstName} !
            </h1>
            <p className="text-sm text-white/80 max-w-xl">
              Retrouvez votre emploi du temps, vos devoirs, vos supports de cours et vos résultats en temps réel.
            </p>

            <div className="pt-2 flex flex-wrap gap-2">
              <Button asChild size="sm" className="rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-semibold shadow-sm">
                <Link to="/élève/emploi du temps">
                  <Calendar className="h-4 w-4 mr-1.5" />
                  Mon emploi du temps
                </Link>
              </Button>
              {canAccessInfo && (
                <Button asChild size="sm" className="rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-semibold">
                  <Link to="/élève/academie">
                    <Code2 className="h-4 w-4 mr-1.5" />
                    Académie Info
                  </Link>
                </Button>
              )}
              {elabEnabled && (
                <Button asChild size="sm" className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold">
                  <Link to="/élève/elab">
                    <FlaskConical className="h-4 w-4 mr-1.5" />
                    E-Lab ({elabProgress.completed_labs ?? 0}/{elabProgress.total_labs ?? 0})
                  </Link>
                </Button>
              )}
              <Button asChild size="sm" variant="secondary" className="rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/15">
                <Link to="/élève/tests">
                  <BookOpen className="h-3.5 w-3.5 mr-1.5" />
                  Examens ({kpis.active_tests ?? 0})
                </Link>
              </Button>
            </div>
          </div>

          {/* LIVE NEXT CLASS CARD (100% real timetable data) */}
          <div className="lg:col-span-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 space-y-2.5">
            {nextUp ? (
              <>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
                    {nextUp.status === "live" ? (
                      <>
                        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                        Cours en cours
                      </>
                    ) : (
                      <>
                        <Clock className="h-3.5 w-3.5" />
                        Prochain cours • {nextUp.dayLabel}
                      </>
                    )}
                  </span>
                  <span className="text-xs font-mono font-semibold text-white/95">
                    {nextUp.slot.start_time}
                    {nextUp.slot.end_time ? `–${nextUp.slot.end_time}` : ""}
                  </span>
                </div>
                <div className="text-lg font-bold leading-snug truncate">
                  {nextUp.slot.subject_name}
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-white/80">
                  {nextUp.slot.teacher_name && (
                    <span className="inline-flex items-center gap-1">
                      <User className="h-3.5 w-3.5" />
                      {nextUp.slot.teacher_name}
                    </span>
                  )}
                  {nextUp.slot.room_name && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" />
                      Salle {nextUp.slot.room_name}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-white/70 flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  Emploi du temps de la semaine
                </div>
                <div className="text-sm font-medium text-white/90">
                  Aucune séance programmée pour cette semaine.
                </div>
                <div className="text-xs text-white/70">
                  Vos cours apparaîtront ici dès que votre emploi du temps sera publié par l&apos;administration.
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* INFORMATIQUE SESSION REMINDER & UPCOMING NOTIFICATIONS (NEVER PAST) */}
      <StudentInfoSessionBanner />
      <UpcomingNotificationsBanner excludeTypes={["info_session_reminder"]} />

      {/* REAL KPI GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Moyenne générale"
          value={kpis.avg_on_20 != null ? `${kpis.avg_on_20}/20` : "—"}
          subtext={`${kpis.grades_count ?? 0} évaluation(s) enregistrée(s)`}
          icon={TrendingUp}
          accent="indigo"
          to="/élève/notes"
        />
        <KpiCard
          label="Assiduité (30j)"
          value={kpis.attendance_rate != null ? `${kpis.attendance_rate}%` : "—"}
          subtext={
            hasAttendanceRecords
              ? `${kpis.presences_30d ?? 0} présences • ${kpis.absences_30d ?? 0} abs. non just.`
              : "Aucun appel enregistré (30j)"
          }
          icon={ShieldCheck}
          accent={
            kpis.attendance_rate == null
              ? "sky"
              : kpis.attendance_rate >= 90
              ? "emerald"
              : "amber"
          }
        />
        <KpiCard
          label="Devoirs & Examens"
          value={(kpis.upcoming_hw ?? 0) + (kpis.active_tests ?? 0)}
          subtext={`${kpis.upcoming_hw ?? 0} devoir(s) • ${kpis.active_tests ?? 0} examen(s) actif(s)`}
          icon={ClipboardList}
          accent="violet"
          to="/élève/devoirs"
        />
        <KpiCard
          label="Évaluations profs"
          value={kpis.avg_stars != null ? `${kpis.avg_stars} ★` : "—"}
          subtext={`${recentRatings.length} appréciation(s) reçue(s)`}
          icon={Star}
          accent="amber"
          to="/élève/discipline"
        />
      </div>

      {/* GRADE TRENDS + WEEKLY TIMETABLE */}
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
          subtitle="Séances de cette semaine — choisissez un jour"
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
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 ${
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
              description="Consultez un autre jour ou ouvrez l'emploi du temps complet."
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

      {/* HOMEWORKS/TESTS + RECENT CLASS DOCUMENTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard
          className="lg:col-span-6"
          title="Devoirs & Examens à venir"
          subtitle="Vos échéances en cours"
          icon={ClipboardList}
          accent="amber"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/élève/devoirs">
                Tout voir <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          }
        >
          {upcomingHomeworks.length === 0 && assignedTests.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="Aucun devoir ni examen en attente"
              description="Les devoirs et examens attribués à votre classe s'afficheront ici."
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

        <SectionCard
          className="lg:col-span-6"
          title="Documents & supports récents"
          subtitle={`Supports de cours partagés pour ${degreeLabel}`}
          icon={FileText}
          accent="sky"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/élève/documents">
                Bibliothèque <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          }
        >
          {recentDocuments.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Aucun document partagé"
              description="Les fiches de cours et exercices PDF publiés par vos enseignants apparaîtront ici."
              compact
            />
          ) : (
            <div className="space-y-2.5">
              {recentDocuments.map((doc) => (
                <Link
                  key={doc.id}
                  to="/élève/documents"
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5 hover:bg-muted/40 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{doc.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {doc.subject_name || "Cours"}
                      {doc.teacher_name ? ` • ${doc.teacher_name}` : ""}
                    </p>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {doc.created_at ? new Date(doc.created_at).toLocaleDateString("fr-FR") : ""}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </SectionCard>
      </div>

      {/* TEACHER RATINGS + OPTIONAL E-LAB (ONLY IF ENABLED BY ADMIN) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard
          className={elabEnabled ? "lg:col-span-6" : "lg:col-span-12"}
          title="Dernières appréciations des professeurs"
          subtitle="Évaluations comportementales et remarques pédagogiques"
          icon={MessageSquareQuote}
          accent="amber"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/élève/discipline">
                Tout voir <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          }
        >
          {recentRatings.length === 0 ? (
            <EmptyState
              icon={Star}
              title="Aucune appréciation enregistrée"
              description="Les évaluations étoiles et commentaires de vos enseignants s'afficheront ici."
              compact
            />
          ) : (
            <div className="space-y-2.5">
              {recentRatings.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-border/60 bg-muted/20 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant="secondary" className="text-[10px]">
                        {r.subject_name}
                      </Badge>
                      <span className="text-xs font-semibold truncate">{r.author}</span>
                    </div>
                    <span className="text-xs font-bold text-amber-500 shrink-0">
                      {"★".repeat(r.stars)}
                      <span className="text-muted-foreground/40">
                        {"★".repeat(Math.max(0, 5 - r.stars))}
                      </span>
                    </span>
                  </div>
                  {r.comment && (
                    <p className="text-xs text-muted-foreground leading-relaxed">{r.comment}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {elabEnabled && (
          <SectionCard
            className="lg:col-span-6"
            title="Espace E-Lab Interactif"
            subtitle="Simulations scientifiques disponibles pour vos révisions"
            icon={FlaskConical}
            accent="violet"
            action={
              <Button asChild size="sm" variant="outline" className="rounded-xl text-xs">
                <Link to="/élève/elab">
                  Tout explorer <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Link>
              </Button>
            }
          >
            {recommendedLabs.length === 0 ? (
              <EmptyState
                icon={FlaskConical}
                title="Aucun atelier E-Lab actif"
                description="Les simulations publiées par vos enseignants apparaîtront ici."
                compact
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recommendedLabs.map((lab) => (
                  <Link
                    key={lab.id}
                    to={`/élève/elab/bench/${lab.slug}`}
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
                      <span className="font-medium">
                        {LAB_SUBJECT_LABELS[lab.subject] || lab.subject}
                      </span>
                      <span className="font-semibold text-violet-600 dark:text-violet-300">
                        {lab.completed ? "Revoir →" : "Ouvrir →"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </SectionCard>
        )}
      </div>
    </div>
  );
}
