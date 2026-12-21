import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Users,
  GraduationCap,
  ShieldCheck,
  TrendingUp,
  BookOpen,
  CalendarDays,
  Bell,
  FileText,
  ClipboardList,
  AlertTriangle,
  Activity,
  RefreshCw,
  UserPlus,
  ScanLine,
  Layers,
  Award,
  FlaskConical,
  ArrowRight,
  Monitor,
  UsersRound,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";

import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { useAuth } from "../../../context/AuthContext";
import DashboardApi from "../../../services/api/DashboardApi";
import {
  KpiCard,
  SectionCard,
  EmptyState,
  DashboardSkeleton,
  ChartTooltip,
} from "../../dashboard/DashboardPrimitives";
import AdminElabAccessToggle from "../../elab/AdminElabAccessToggle.jsx";

const BAR_COLORS = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
  "#f43f5e",
];

const RISK_STYLE = {
  danger: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
  attention: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
  ok: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
};

const ACTIVITY_META = {
  user: { icon: UserPlus, color: "bg-indigo-500/12 text-indigo-600 dark:text-indigo-300" },
  document: { icon: FileText, color: "bg-sky-500/12 text-sky-600 dark:text-sky-300" },
  homework: { icon: ClipboardList, color: "bg-amber-500/12 text-amber-600 dark:text-amber-300" },
  test: { icon: Award, color: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-300" },
};

function formatRelative(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function AdminDashboard() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [classMetric, setClassMetric] = useState("students_count");

  const loadSummary = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await DashboardApi.adminSummary();
      setData(res?.data?.data ?? null);
      if (isRefresh) toast.success("Tableau de bord actualisé.");
    } catch {
      toast.error("Impossible de charger les indicateurs de l'établissement.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadSummary(false);
  }, [loadSummary]);

  if (loading && !data) {
    return <DashboardSkeleton kpiCount={4} />;
  }

  const kpis = data?.kpis ?? {};
  const classAnalytics = data?.class_analytics ?? [];
  const activityTrend = data?.activity_trend ?? [];
  const hasActivityTrend = Boolean(data?.has_activity_trend);
  const watchlist = data?.attendance_watchlist ?? [];
  const activityLog = data?.activity_log ?? [];

  const adminName =
    user?.firstname && user?.lastname
      ? `${user.firstname} ${user.lastname}`
      : user?.name || "Direction";

  const quickActions = [
    { label: "Élèves", desc: "Comptes & dossiers", to: "/admin/manage-élèves", icon: Users, accent: "text-indigo-600 bg-indigo-500/10" },
    { label: "Groupes internes", desc: "Glisser-déposer par niveau", to: "/admin/manage-groups", icon: UsersRound, accent: "text-emerald-600 bg-emerald-500/10" },
    { label: "Emplois du temps", desc: "Classes & groupes", to: "/admin/manage-timetables", icon: CalendarDays, accent: "text-sky-600 bg-sky-500/10" },
    { label: "Séances Info", desc: "Code 1 min & inscriptions", to: "/admin/seances-informatique", icon: Monitor, accent: "text-violet-600 bg-violet-500/10" },
    { label: "Scan Intelligent", desc: "Absences, notes & fiches", to: "/admin/smart-scan", icon: ScanLine, accent: "text-amber-600 bg-amber-500/10" },
    { label: "Diffuser alerte", desc: "Notifications ciblées", to: "/admin/notifications", icon: Bell, accent: "text-rose-600 bg-rose-500/10" },
  ];

  const metricConfig = {
    students_count: { label: "Effectif", unit: " élèves", max: undefined },
    avg_grade_percent: { label: "Performance", unit: "%", max: 100 },
    attendance_rate: { label: "Assiduité", unit: "%", max: 100 },
  }[classMetric];

  const hasMetricData =
    classMetric === "students_count"
      ? classAnalytics.some((c) => (c.students_count ?? 0) > 0)
      : classAnalytics.some((c) => c[classMetric] != null);

  const hasAttendanceRecords = (kpis.attendance_marked_count ?? 0) > 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* HERO BANNER */}
      <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-7 shadow-sm">
        <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-20 h-56 w-56 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-indigo-200 border border-white/10">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Pilotage Direction • {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Bonjour, {adminName}
            </h1>
            <p className="text-sm text-slate-300 max-w-2xl">
              Indicateurs en temps réel de votre établissement : effectifs, groupes, emplois du temps, présences et résultats.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AdminElabAccessToggle compact />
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
            <Button asChild size="sm" className="rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white shadow-sm">
              <Link to="/admin/manage-élèves">
                <UserPlus className="h-3.5 w-3.5 mr-1.5" />
                Gérer les élèves
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary" className="rounded-xl bg-white text-slate-900 hover:bg-slate-100">
              <Link to="/admin/notifications">
                <Bell className="h-3.5 w-3.5 mr-1.5" />
                Diffuser
              </Link>
            </Button>
          </div>
        </div>
      </div>

      {/* PENDING APPROVALS ALERT (only shown when real pending enrollments exist) */}
      {(kpis.pending_students_count ?? 0) > 0 && (
        <div className="rounded-2xl border border-amber-400/50 bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="text-sm">
              <span className="font-semibold text-foreground">
                {kpis.pending_students_count} inscription{kpis.pending_students_count > 1 ? "s" : ""} étudiante{kpis.pending_students_count > 1 ? "s" : ""} en attente de validation
              </span>
              <span className="text-muted-foreground ml-1.5">
                — Vérifiez et approuvez les nouveaux comptes depuis la console Séances Informatique.
              </span>
            </div>
          </div>
          <Button asChild size="sm" variant="outline" className="rounded-xl shrink-0">
            <Link to="/admin/seances-informatique">
              Valider maintenant <ArrowRight className="h-3.5 w-3.5 ml-1" />
            </Link>
          </Button>
        </div>
      )}

      {/* KPI GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Élèves inscrits"
          value={kpis.students_count ?? 0}
          subtext={`${kpis.degrees_count ?? 0} niveaux • ${kpis.groups_count ?? 0} groupes • ${kpis.parents_count ?? 0} parents`}
          icon={Users}
          accent="indigo"
          badge={(kpis.pending_students_count ?? 0) > 0 ? `${kpis.pending_students_count} en attente` : undefined}
          to="/admin/manage-élèves"
        />
        <KpiCard
          label="Taux d'assiduité (30j)"
          value={kpis.attendance_rate != null ? `${kpis.attendance_rate}%` : "—"}
          subtext={
            hasAttendanceRecords
              ? `${kpis.absences_30d ?? 0} abs. non just. • ${kpis.justified_30d ?? 0} justifiées`
              : "Aucun appel enregistré sur 30 jours"
          }
          icon={ShieldCheck}
          accent={
            kpis.attendance_rate == null
              ? "sky"
              : kpis.attendance_rate >= 90
              ? "emerald"
              : "amber"
          }
          to="/admin/presences"
        />
        <KpiCard
          label="Moyenne académique"
          value={kpis.avg_grade_pct != null ? `${kpis.avg_grade_pct}%` : "—"}
          subtext={`${kpis.active_tests ?? 0} examens actifs • ${kpis.labs_count ?? 0} E-Labs actifs`}
          icon={TrendingUp}
          accent="sky"
          to="/admin/notes"
        />
        <KpiCard
          label="Enseignants & planning"
          value={kpis.teachers_count ?? 0}
          subtext={`${kpis.weekly_timetables_count ?? 0} séances/sem. • ${kpis.documents_count ?? 0} docs • ${kpis.upcoming_hw ?? 0} devoirs`}
          icon={GraduationCap}
          accent="violet"
          to="/admin/manage-enseignants"
        />
      </div>

      {/* CHARTS ROW: CLASS ANALYTICS + 14-DAY ACTIVITY */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <SectionCard
          className="xl:col-span-7"
          title="Occupation & performance par niveau"
          subtitle="Effectifs réels, moyenne des notes et assiduité par classe"
          icon={Layers}
          accent="indigo"
          action={
            <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
              {[
                { key: "students_count", label: "Effectifs" },
                { key: "avg_grade_percent", label: "Notes (%)" },
                { key: "attendance_rate", label: "Assiduité (%)" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setClassMetric(tab.key)}
                  className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                    classMetric === tab.key
                      ? "bg-background text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          }
        >
          {classAnalytics.length === 0 ? (
            <EmptyState
              icon={Layers}
              title="Aucun niveau configuré"
              description="Créez des niveaux et des groupes pour suivre vos classes."
              action={
                <Button asChild size="sm" variant="outline">
                  <Link to="/admin/manage-groups">Gérer les groupes</Link>
                </Button>
              }
            />
          ) : !hasMetricData ? (
            <EmptyState
              icon={Layers}
              title={
                classMetric === "avg_grade_percent"
                  ? "Aucune note enregistrée"
                  : classMetric === "attendance_rate"
                  ? "Aucun appel enregistré (30 derniers jours)"
                  : "Aucun élève affecté à un niveau"
              }
              description="Les statistiques par niveau s'afficheront automatiquement dès que des données réelles seront saisies."
              compact
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={classAnalytics
                    .filter((c) => classMetric === "students_count" || c[classMetric] != null)
                    .map((c) => ({
                      ...c,
                      val: c[classMetric] ?? 0,
                    }))}
                  margin={{ top: 8, right: 12, left: -12, bottom: 12 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    className="text-muted-foreground"
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={46}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    domain={metricConfig.max ? [0, metricConfig.max] : [0, "auto"]}
                    className="text-muted-foreground"
                  />
                  <Tooltip content={<ChartTooltip suffix={metricConfig.unit} />} />
                  <Bar
                    dataKey="val"
                    name={metricConfig.label}
                    radius={[8, 8, 0, 0]}
                    maxBarSize={44}
                  >
                    {classAnalytics.map((entry, idx) => (
                      <Cell key={entry.id} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>

        <SectionCard
          className="xl:col-span-5"
          title="Activité pédagogique (14 jours)"
          subtitle="Notes saisies, devoirs et documents publiés"
          icon={Activity}
          accent="emerald"
        >
          {!hasActivityTrend ? (
            <EmptyState
              icon={Activity}
              title="Aucune publication sur les 14 derniers jours"
              description="La courbe s'actualisera automatiquement dès qu'une note, un devoir ou un document sera ajouté."
              compact
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={activityTrend} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="adminGradesFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="adminHwFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip content={<ChartTooltip />} />
                  <Area type="monotone" dataKey="grades" name="Notes" stroke="#6366f1" strokeWidth={2} fill="url(#adminGradesFill)" />
                  <Area type="monotone" dataKey="homeworks" name="Devoirs" stroke="#10b981" strokeWidth={2} fill="url(#adminHwFill)" />
                  <Area type="monotone" dataKey="documents" name="Documents" stroke="#f59e0b" strokeWidth={2} fill="transparent" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionCard>
      </div>

      {/* QUICK ACTIONS */}
      <SectionCard
        title="Actions rapides d'administration"
        subtitle="Accès direct aux modules de gestion quotidiens"
        icon={BookOpen}
        accent="sky"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <Link
                key={qa.to}
                to={qa.to}
                className="group flex flex-col items-start gap-2 rounded-2xl border border-border/70 bg-background/60 p-3.5 hover:border-primary/40 hover:bg-muted/40 transition-all"
              >
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${qa.accent}`}>
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors">
                    {qa.label}
                  </p>
                  <p className="text-[11px] text-muted-foreground leading-tight mt-0.5">
                    {qa.desc}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </SectionCard>

      {/* WATCHLIST + SYSTEM ACTIVITY LOG */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SectionCard
          className="lg:col-span-5"
          title="Vigilance absences (30 jours)"
          subtitle="Élèves nécessitant un suivi d'assiduité prioritaire"
          icon={AlertTriangle}
          accent="rose"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/admin/presences">
                Tout voir <ArrowRight className="h-3.5 w-3.5 ml-1" />
              </Link>
            </Button>
          }
        >
          {!hasAttendanceRecords ? (
            <EmptyState
              icon={ShieldCheck}
              title="Aucun appel enregistré"
              description="Les absences saisies sur les 30 derniers jours apparaîtront automatiquement ici."
              compact
            />
          ) : watchlist.length === 0 ? (
            <EmptyState
              icon={ShieldCheck}
              title="Aucune absence signalée"
              description={`Sur ${kpis.attendance_marked_count} pointages effectués ces 30 derniers jours, aucune absence n'a été relevée.`}
              compact
            />
          ) : (
            <div className="space-y-2.5">
              {watchlist.map((row) => (
                <div
                  key={row.student_id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">
                      {row.full_name}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {row.degree_name} • {row.unexcused} non just. / {row.justified} just.
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className={`shrink-0 text-[11px] font-semibold ${RISK_STYLE[row.risk] || RISK_STYLE.ok}`}
                  >
                    {row.risk === "danger" ? "Critique" : row.risk === "attention" ? "À suivre" : "OK"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </SectionCard>

        <SectionCard
          className="lg:col-span-7"
          title="Journal d'activité du système"
          subtitle="Derniers événements enregistrés en base de données"
          icon={Activity}
          accent="violet"
          action={
            <Button asChild variant="ghost" size="sm" className="text-xs">
              <Link to="/admin/elab">
                <FlaskConical className="h-3.5 w-3.5 mr-1" /> E-Lab
              </Link>
            </Button>
          }
        >
          {activityLog.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="Aucune activité enregistrée"
              description="Les nouvelles inscriptions, devoirs et documents apparaîtront ici."
              compact
            />
          ) : (
            <div className="divide-y divide-border/60">
              {activityLog.map((item) => {
                const meta = ACTIVITY_META[item.type] || ACTIVITY_META.document;
                const Icon = meta.icon;
                return (
                  <div
                    key={item.id}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`h-8 w-8 shrink-0 rounded-xl flex items-center justify-center ${meta.color}`}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0">
                      {formatRelative(item.created_at)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
