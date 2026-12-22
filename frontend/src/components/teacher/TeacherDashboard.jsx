import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Calendar,
  Clock,
  Users,
  BookOpen,
  ClipboardList,
  FileText,
  FlaskConical,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  BarChart3,
  Upload,
  RefreshCw,
  ArrowRight,
  Sparkles,
  CheckCheck,
  GraduationCap,
  Gamepad2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";

import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Skeleton } from "../ui/skeleton";
import { useAuth } from "../../context/AuthContext";
import { axiosClient } from "../../api/axios";
import DashboardApi from "../../services/api/DashboardApi";
import { TEACHER_SCHEDULE_ROUTE } from "../../router/pahts";
import {
  KpiCard,
  SectionCard,
  EmptyState,
  DashboardSkeleton,
  ChartTooltip,
} from "../dashboard/DashboardPrimitives";
import UpcomingNotificationsBanner from "../notifications/UpcomingNotificationsBanner.jsx";
import AcademyLeaderboardSection from "../academy/AcademyLeaderboardSection";

const SUBJECT_LABELS = {
  physics: "Physique",
  chemistry: "Chimie",
  svt: "SVT",
  math: "Mathématiques",
  pc: "Physique & Chimie",
  bio_geo: "SVT",
  english: "Anglais",
  arabic: "Arabe",
  french: "Français",
  history_geo: "Histoire-Géo",
  islamic_education: "Éducation Islamique",
  philosophy: "Philosophie",
};

export default function TeacherDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Embedded Quick Attendance Taker state
  const [selectedDegreeId, setSelectedDegreeId] = useState("");
  const [roster, setRoster] = useState({ session: null, students: [] });
  const [rosterLoading, setRosterLoading] = useState(false);
  const [markingId, setMarkingId] = useState(null);

  // Chart tab: 'distribution' | 'classes'
  const [chartTab, setChartTab] = useState("distribution");

  const teacherName =
    `${user?.firstname ?? ""} ${user?.lastname ?? ""}`.trim() ||
    user?.name ||
    "Enseignant";
  const subjectName = user?.subject?.name || user?.subject_name || "Matière";

  const loadSummary = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await DashboardApi.teacherSummary();
      const payload = res?.data?.data ?? null;
      setData(payload);

      if (payload?.classes?.length) {
        setSelectedDegreeId((prev) => prev || String(payload.classes[0].id));
      }
      if (isRefresh) toast.success("Tableau de bord actualisé.");
    } catch {
      toast.error("Impossible de charger votre tableau de bord.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSummary(false);
  }, [loadSummary]);

  // Load attendance roster when teacher selects a class
  const loadRoster = useCallback(async (degreeId) => {
    if (!degreeId) return;
    setRosterLoading(true);
    try {
      const res = await axiosClient.get("/enseignant/attendance/roster", {
        params: { degree_id: degreeId },
      });
      setRoster({
        session: res?.data?.session ?? null,
        students: Array.isArray(res?.data?.students) ? res.data.students : [],
      });
    } catch {
      setRoster({ session: null, students: [] });
    } finally {
      setRosterLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDegreeId) {
      loadRoster(selectedDegreeId);
    }
  }, [selectedDegreeId, loadRoster]);

  async function handleQuickMark(studentId, status) {
    if (!roster.session?.id) return;
    setMarkingId(studentId);

    const prevStudents = roster.students;
    setRoster((r) => ({
      ...r,
      students: r.students.map((s) =>
        s.id === studentId ? { ...s, status } : s
      ),
    }));

    try {
      await axiosClient.put("/enseignant/attendance/mark", {
        session_id: roster.session.id,
        student_id: studentId,
        status,
      });
    } catch {
      setRoster((r) => ({ ...r, students: prevStudents }));
      toast.error("Échec de l'enregistrement de la présence.");
    } finally {
      setMarkingId(null);
    }
  }

  if (loading && !data) {
    return <DashboardSkeleton kpiCount={4} />;
  }

  const kpis = data?.kpis ?? {};
  const classes = data?.classes ?? [];
  const todaySchedule = data?.today_schedule ?? [];
  const gradeDistribution = data?.grade_distribution ?? [];
  const classAverages = data?.class_averages ?? [];
  const upcomingHomeworks = data?.upcoming_homeworks ?? [];
  const recentDocuments = data?.recent_documents ?? [];
  const hasElabAccess = Boolean(data?.has_elab_access);
  const elabActivities = data?.elab_activities ?? [];

  const markedCount = roster.students.filter(
    (s) => s.status && s.status !== "not_marked"
  ).length;

  const totalResources =
    (kpis.documents_count ?? 0) +
    (kpis.homeworks_count ?? 0) +
    (kpis.tests_count ?? 0);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* HERO HEADER */}
      <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-emerald-950 via-teal-900 to-slate-900 text-white p-6 sm:p-7 shadow-sm">
        <div className="absolute -right-14 -top-14 h-52 w-52 rounded-full bg-emerald-400/20 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-emerald-200 border border-white/10">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                {subjectName} •{" "}
                {new Date().toLocaleDateString("fr-FR", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Bonjour, Pr. {teacherName}
            </h1>
            <p className="text-sm text-emerald-100/80 max-w-2xl">
              Consultez vos séances du jour, prenez les présences en un clic et suivez les résultats réels de vos classes.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="rounded-xl bg-white/12 text-white hover:bg-white/20 border border-white/15"
              onClick={() => loadSummary(true)}
              disabled={refreshing}
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
              Actualiser
            </Button>
            <Button asChild size="sm" className="rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white">
              <Link to="/enseignant/devoirs">
                <Upload className="h-3.5 w-3.5 mr-1.5" />
                Publier un devoir
              </Link>
            </Button>
            {hasElabAccess && (
              <Button asChild size="sm" variant="secondary" className="rounded-xl bg-white text-slate-900 hover:bg-slate-100">
                <Link to="/enseignant/elab">
                  <FlaskConical className="h-3.5 w-3.5 mr-1.5 text-emerald-700" />
                  E-Lab
                </Link>
              </Button>
            )}
            {Boolean(user?.can_access_informatique) && (
              <Button asChild size="sm" variant="secondary" className="rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white border border-indigo-300/30">
                <Link to="/enseignant/academie?tab=classements">
                  <Gamepad2 className="h-3.5 w-3.5 mr-1.5" />
                  Académie Pratique
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* UPCOMING NOTIFICATIONS ONLY (PAST ARCHIVED IN BELL) */}
      <UpcomingNotificationsBanner />

      {/* ACADEMY LEADERBOARD FOR INFORMATIQUE TEACHER (GROUPS · CLASSES · ALL STUDENTS) */}
      {Boolean(user?.can_access_informatique) && (
        <AcademyLeaderboardSection
          compact
          actionTo="/enseignant/academie?tab=classements"
          actionLabel="Section Classements"
        />
      )}

      {/* KPI ROW */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Séances aujourd'hui"
          value={kpis.today_sessions ?? 0}
          subtext={`${kpis.weekly_slots ?? 0} créneau(x) cette semaine`}
          icon={Calendar}
          accent="emerald"
          to={TEACHER_SCHEDULE_ROUTE}
        />
        <KpiCard
          label="Classes assignées"
          value={kpis.assigned_classes ?? 0}
          subtext={`${kpis.total_students ?? 0} élèves suivis`}
          icon={Users}
          accent="sky"
          to="/enseignant/attendance"
        />
        <KpiCard
          label="Moyenne des notes"
          value={kpis.avg_on_20 != null ? `${kpis.avg_on_20}/20` : "—"}
          subtext={`${kpis.grades_count ?? 0} note(s) saisie(s)`}
          icon={BarChart3}
          accent="indigo"
          to="/enseignant/notes"
        />
        <KpiCard
          label="Contenu pédagogique"
          value={totalResources}
          subtext={`${kpis.documents_count ?? 0} docs • ${kpis.homeworks_count ?? 0} devoirs • ${kpis.tests_count ?? 0} examens`}
          icon={BookOpen}
          accent="amber"
          to="/enseignant/documents"
        />
      </div>

      {/* TODAY'S SCHEDULE + QUICK ATTENDANCE TAKER */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <SectionCard
          className="xl:col-span-5"
          title="Séances d'aujourd'hui"
          subtitle="Votre emploi du temps du jour (semaine en cours)"
          icon={Clock}
          accent="emerald"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to={TEACHER_SCHEDULE_ROUTE}>
                Semaine <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          }
        >
          {todaySchedule.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="Aucune séance programmée aujourd'hui"
              description="Consultez votre emploi du temps complet pour préparer vos prochains cours."
              compact
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to={TEACHER_SCHEDULE_ROUTE}>Voir l'emploi du temps</Link>
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {todaySchedule.map((slot) => (
                <div
                  key={slot.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-muted/20 p-3.5 hover:border-emerald-500/40 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 px-2.5 py-2 text-center shrink-0">
                      <p className="text-xs font-bold leading-none">
                        {slot.start_time || "--:--"}
                      </p>
                      <p className="text-[10px] opacity-80 mt-0.5">
                        {slot.end_time || ""}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">
                        {slot.degree_name}
                        {slot.group_name ? ` • ${slot.group_name}` : " • Classe entière"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {slot.subject_name}
                        {slot.room_name ? ` • Salle ${slot.room_name}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {slot.attendance_marked ? (
                      <Badge
                        variant="outline"
                        className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]"
                      >
                        <CheckCheck className="h-3 w-3 mr-1" /> Fait
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs rounded-lg"
                        onClick={() => setSelectedDegreeId(String(slot.degree_id))}
                      >
                        Appel
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        {/* QUICK ATTENDANCE TAKER */}
        <SectionCard
          className="xl:col-span-7"
          title="Appel rapide (Aujourd'hui)"
          subtitle={
            roster.session
              ? `${roster.session.degree_name} • ${markedCount}/${roster.students.length} élèves marqués`
              : "Sélectionnez une de vos classes assignées"
          }
          icon={CheckCircle2}
          accent="sky"
          action={
            classes.length > 0 && (
              <select
                value={selectedDegreeId}
                onChange={(e) => setSelectedDegreeId(e.target.value)}
                className="h-8 rounded-xl border border-border bg-background px-3 text-xs font-medium text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.students_count})
                  </option>
                ))}
              </select>
            )
          }
        >
          {classes.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Aucune classe assignée"
              description="Dès qu'un emploi du temps vous est attribué, vos élèves apparaîtront ici pour la prise d'appel rapide."
              compact
            />
          ) : rosterLoading ? (
            <div className="space-y-2.5">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full rounded-xl" />
              ))}
            </div>
          ) : roster.students.length === 0 ? (
            <EmptyState icon={Users} title="Aucun élève dans cette classe" compact />
          ) : (
            <div className="max-h-72 overflow-y-auto pr-1 space-y-2">
              {roster.students.map((st) => {
                const isBusy = markingId === st.id;
                return (
                  <div
                    key={st.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-background/70 px-3 py-2"
                  >
                    <span className="text-sm font-medium text-foreground truncate">
                      {st.full_name}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickMark(st.id, "presence")}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                          st.status === "presence"
                            ? "bg-emerald-600 text-white shadow-xs"
                            : "bg-muted text-muted-foreground hover:bg-emerald-500/15 hover:text-emerald-700"
                        }`}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Présent</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickMark(st.id, "absence")}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                          st.status === "absence"
                            ? "bg-rose-600 text-white shadow-xs"
                            : "bg-muted text-muted-foreground hover:bg-rose-500/15 hover:text-rose-700"
                        }`}
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Absent</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleQuickMark(st.id, "absence_justifiee")}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition-all ${
                          st.status === "absence_justifiee"
                            ? "bg-amber-500 text-white shadow-xs"
                            : "bg-muted text-muted-foreground hover:bg-amber-500/15 hover:text-amber-700"
                        }`}
                        title="Absence justifiée"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span className="hidden md:inline">Justifié</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>

      {/* GRADE DISTRIBUTION CHART + SCOPED E-LAB OR MY CLASSES SUMMARY */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <SectionCard
          className="xl:col-span-7"
          title="Répartition des notes & moyennes"
          subtitle="Analyse réelle des évaluations que vous avez saisies"
          icon={BarChart3}
          accent="indigo"
          action={
            <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
              <button
                type="button"
                onClick={() => setChartTab("distribution")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                  chartTab === "distribution"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Distribution (/20)
              </button>
              <button
                type="button"
                onClick={() => setChartTab("classes")}
                className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                  chartTab === "classes"
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Par classe
              </button>
            </div>
          }
        >
          {(kpis.grades_count ?? 0) === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="Aucune note enregistrée"
              description="Saisissez vos premières évaluations pour visualiser la répartition réelle de vos classes."
              compact
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/enseignant/notes">Saisir des notes</Link>
                </Button>
              }
            />
          ) : chartTab === "distribution" ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gradeDistribution} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" />
                  <XAxis dataKey="band" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip suffix=" copies" />} />
                  <Bar dataKey="count" name="Copies" radius={[8, 8, 0, 0]} maxBarSize={48}>
                    {gradeDistribution.map((b, i) => (
                      <Cell key={i} fill={b.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classAverages} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" />
                  <XAxis dataKey="degree_name" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 20]} tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip suffix="/20" />} />
                  <Bar dataKey="avg_on_20" name="Moyenne" fill="#6366f1" radius={[8, 8, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        {hasElabAccess ? (
          <SectionCard
            className="xl:col-span-5"
            title="Mes ateliers E-Lab"
            subtitle="Expériences interactives autorisées pour votre matière"
            icon={FlaskConical}
            accent="violet"
            action={
              <Button asChild variant="ghost" size="sm" className="text-xs">
                <Link to="/enseignant/elab">
                  Ouvrir E-Lab <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Link>
              </Button>
            }
          >
            {elabActivities.length === 0 ? (
              <EmptyState
                icon={FlaskConical}
                title="Aucun atelier E-Lab actif"
                description="Les expériences disponibles pour votre discipline apparaîtront ici."
                compact
              />
            ) : (
              <div className="space-y-2.5">
                {elabActivities.map((exp) => (
                  <Link
                    key={exp.id}
                    to={`/enseignant/elab/bench/${exp.slug}`}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 px-3.5 py-2.5 hover:border-violet-500/40 hover:bg-violet-500/5 transition-all"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground group-hover:text-violet-600 dark:group-hover:text-violet-300 truncate">
                        {exp.title}
                      </p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {SUBJECT_LABELS[exp.subject] || exp.subject}
                        {exp.difficulty ? ` • Niveau ${exp.difficulty}` : ""}
                      </p>
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-[11px]">
                      Ouvrir
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </SectionCard>
        ) : (
          <SectionCard
            className="xl:col-span-5"
            title="Mes classes assignées"
            subtitle="Effectifs réels et charge hebdomadaire par niveau"
            icon={GraduationCap}
            accent="emerald"
            action={
              <Button asChild variant="ghost" size="sm" className="text-xs">
                <Link to="/enseignant/notes">
                  Notes <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Link>
              </Button>
            }
          >
            {classes.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="Aucune classe attribuée"
                description="Vos classes apparaîtront automatiquement dès qu'elles seront rattachées à votre emploi du temps."
                compact
              />
            ) : (
              <div className="space-y-2.5">
                {classes.map((cls) => (
                  <div
                    key={cls.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/20 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground truncate">{cls.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {cls.students_count} élève{cls.students_count > 1 ? "s" : ""} • {cls.weekly_slots ?? 0} séance{(cls.weekly_slots ?? 0) > 1 ? "s" : ""}/sem.
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline" className="h-7 text-xs rounded-lg">
                      <Link to="/enseignant/discipline">Évaluer</Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </SectionCard>
        )}
      </div>

      {/* RECENT HOMEWORKS & DOCUMENTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SectionCard
          title="Devoirs à venir"
          subtitle="Vos derniers devoirs publiés"
          icon={ClipboardList}
          accent="amber"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/enseignant/devoirs">Gérer</Link>
            </Button>
          }
        >
          {upcomingHomeworks.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title="Aucun devoir en cours"
              description="Assignez un devoir pour vos classes depuis la page Devoirs."
              compact
            />
          ) : (
            <div className="space-y-2.5">
              {upcomingHomeworks.map((hw) => (
                <div
                  key={hw.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{hw.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {hw.degree?.name || "Classe"}
                    </p>
                  </div>
                  <Badge variant="outline" className="text-[11px] shrink-0">
                    {hw.due_at ? new Date(hw.due_at).toLocaleDateString("fr-FR") : "Sans échéance"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          title="Documents partagés"
          subtitle="Supports de cours récents"
          icon={FileText}
          accent="sky"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/enseignant/documents">Gérer</Link>
            </Button>
          }
        >
          {recentDocuments.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="Aucun document partagé"
              description="Téléversez vos fiches PDF pour vos élèves."
              compact
            />
          ) : (
            <div className="space-y-2.5">
              {recentDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{doc.title}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {doc.degree?.name || "Classe"}
                    </p>
                  </div>
                  <span className="text-[11px] text-muted-foreground shrink-0">
                    {doc.created_at ? new Date(doc.created_at).toLocaleDateString("fr-FR") : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
