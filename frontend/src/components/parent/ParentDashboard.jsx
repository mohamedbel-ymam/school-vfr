import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import {
  Users,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  Star,
  Calendar,
  Clock,
  MessageSquareQuote,
  ClipboardList,
  CheckCircle2,
  RefreshCw,
  ArrowRight,
  GraduationCap,
  FileText,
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
import DashboardApi from "../../services/api/DashboardApi";
import { PARENT_SCHEDULE_ROUTE } from "../../router/pahts.js";
import {
  KpiCard,
  SectionCard,
  EmptyState,
  DashboardSkeleton,
  ChartTooltip,
} from "../dashboard/DashboardPrimitives";
import UpcomingNotificationsBanner from "../notifications/UpcomingNotificationsBanner.jsx";

const DAYS = [
  { val: 1, short: "Lun", full: "Lundi" },
  { val: 2, short: "Mar", full: "Mardi" },
  { val: 3, short: "Mer", full: "Mercredi" },
  { val: 4, short: "Jeu", full: "Jeudi" },
  { val: 5, short: "Ven", full: "Vendredi" },
  { val: 6, short: "Sam", full: "Samedi" },
  { val: 7, short: "Dim", full: "Dimanche" },
];

const ALERT_BADGE = {
  absence: {
    label: "Absence non justifiée",
    cls: "bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  absence_justifiee: {
    label: "Absence justifiée",
    cls: "bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  retard: {
    label: "Retard",
    cls: "bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
};

function initials(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || "") + (parts[1]?.[0] || "")).toUpperCase() || "E";
}

export default function ParentDashboard() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlChild = searchParams.get("child") || "";

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [switching, setSwitching] = useState(false);
  const [gradeTab, setGradeTab] = useState("trend");

  const jsDay = new Date().getDay();
  const [activeDay, setActiveDay] = useState(jsDay === 0 ? 7 : jsDay);

  const loadSummary = useCallback(async (childId, isSwitch = false) => {
    if (isSwitch) setSwitching(true);
    else setLoading(true);
    try {
      const res = await DashboardApi.parentSummary(childId || undefined);
      setData(res?.data?.data ?? null);
    } catch (e) {
      if (e?.response?.status === 403) {
        toast.error("Accès refusé à cet élève.");
      } else {
        toast.error("Impossible de charger le suivi familial.");
      }
    } finally {
      setLoading(false);
      setSwitching(false);
    }
  }, []);

  useEffect(() => {
    loadSummary(urlChild, Boolean(data));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlChild]);

  function handleSelectChild(id) {
    const sp = new URLSearchParams(searchParams);
    sp.set("child", String(id));
    setSearchParams(sp, { replace: false });
  }

  if (loading && !data) {
    return <DashboardSkeleton kpiCount={4} />;
  }

  const children = data?.children ?? [];
  const selectedChild = data?.selected_child ?? null;
  const attendance = data?.attendance ?? null;
  const grades = data?.grades ?? { avg_on_20: null, count: 0, trend: [], by_subject: [] };
  const feedback = data?.feedback ?? [];
  const timetable = data?.timetable ?? [];
  const homeworks = data?.homeworks ?? [];
  const recentDocuments = data?.recent_documents ?? [];

  const hasAttendanceRecords = (attendance?.total_marked ?? 0) > 0;

  const parentName =
    user?.firstname && user?.lastname
      ? `${user.firstname} ${user.lastname}`
      : user?.name || "Parent";

  const dayLessons = timetable.filter((t) => Number(t.day_of_week) === activeDay);

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* HERO + MULTI-CHILD SWITCHER */}
      <div className="relative overflow-hidden rounded-3xl border border-border/70 bg-gradient-to-br from-amber-950 via-slate-900 to-indigo-950 text-white p-6 sm:p-7 shadow-sm">
        <div className="absolute -right-12 -top-12 h-52 w-52 rounded-full bg-amber-400/20 blur-3xl pointer-events-none" />

        <div className="relative flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-amber-200 border border-white/15">
              <Users className="h-3.5 w-3.5" />
              <span>
                Espace Famille • {children.length} enfant{children.length > 1 ? "s" : ""} suivi
                {children.length > 1 ? "s" : ""}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Bonjour, {parentName}
            </h1>
            <p className="text-sm text-white/80 max-w-2xl">
              Suivez en temps réel l&apos;assiduité, les notes, les devoirs et les appréciations des enseignants pour chacun de vos enfants.
            </p>
          </div>

          <Button
            variant="secondary"
            size="sm"
            className="self-start lg:self-center rounded-xl bg-white/12 text-white hover:bg-white/20 border border-white/15"
            onClick={() => loadSummary(selectedChild?.id, true)}
            disabled={switching}
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${switching ? "animate-spin" : ""}`} />
            Actualiser
          </Button>
        </div>

        {/* MULTI-CHILD SWITCHER */}
        {children.length > 0 && (
          <div className="relative mt-5 pt-4 border-t border-white/10">
            <p className="text-[11px] uppercase tracking-wider text-white/60 font-semibold mb-2.5">
              Sélectionner un enfant
            </p>
            <div className="flex flex-wrap gap-2.5">
              {children.map((child) => {
                const isActive = Number(selectedChild?.id) === Number(child.id);
                return (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => handleSelectChild(child.id)}
                    className={`flex items-center gap-2.5 rounded-2xl px-3.5 py-2 text-left transition-all border ${
                      isActive
                        ? "bg-white text-slate-900 border-white shadow-md scale-[1.01]"
                        : "bg-white/10 text-white border-white/15 hover:bg-white/15"
                    }`}
                  >
                    <div
                      className={`h-8 w-8 rounded-xl flex items-center justify-center text-xs font-bold ${
                        isActive
                          ? "bg-amber-500/15 text-amber-700"
                          : "bg-white/15 text-white"
                      }`}
                    >
                      {initials(child.full_name)}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-tight truncate max-w-[160px]">
                        {child.full_name}
                      </p>
                      <p
                        className={`text-[10px] truncate max-w-[160px] ${
                          isActive ? "text-slate-600" : "text-white/70"
                        }`}
                      >
                        {child.degree_name}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* UPCOMING NOTIFICATIONS ONLY (PAST ARCHIVED IN BELL) */}
      <UpcomingNotificationsBanner />

      {/* NO CHILDREN EMPTY STATE */}
      {!selectedChild ? (
        <EmptyState
          icon={GraduationCap}
          title="Aucun enfant rattaché à votre compte"
          description="Veuillez contacter l'administration de l'établissement pour associer le dossier de votre enfant."
        />
      ) : (
        <div className={`space-y-6 transition-opacity duration-200 ${switching ? "opacity-60" : "opacity-100"}`}>
          {/* CHILD KPI CARDS (100% real data) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <KpiCard
              label="Moyenne générale"
              value={grades.avg_on_20 != null ? `${grades.avg_on_20}/20` : "—"}
              subtext={`${grades.count ?? 0} note(s) enregistrée(s)`}
              icon={TrendingUp}
              accent="indigo"
            />
            <KpiCard
              label="Taux d'assiduité (30j)"
              value={attendance?.rate != null ? `${attendance.rate}%` : "—"}
              subtext={
                hasAttendanceRecords
                  ? `${attendance?.presences ?? 0} présences • ${attendance?.retards ?? 0} retards`
                  : "Aucun appel enregistré (30j)"
              }
              icon={ShieldCheck}
              accent={
                !hasAttendanceRecords
                  ? "sky"
                  : attendance?.risk_level === "danger"
                  ? "rose"
                  : attendance?.risk_level === "attention"
                  ? "amber"
                  : "emerald"
              }
              badge={
                !hasAttendanceRecords
                  ? undefined
                  : attendance?.risk_level === "danger"
                  ? "Alerte"
                  : attendance?.risk_level === "attention"
                  ? "Vigilance"
                  : "OK"
              }
            />
            <KpiCard
              label="Absences (30j)"
              value={hasAttendanceRecords ? (attendance?.absences ?? 0) : "—"}
              subtext={
                hasAttendanceRecords
                  ? `${attendance?.justified ?? 0} justifiée(s)`
                  : "En attente des appels"
              }
              icon={AlertTriangle}
              accent={
                !hasAttendanceRecords
                  ? "sky"
                  : (attendance?.absences ?? 0) > 0
                  ? "rose"
                  : "emerald"
              }
            />
            <KpiCard
              label="Note de comportement"
              value={data?.avg_stars != null ? `${data.avg_stars} ★` : "—"}
              subtext={`${feedback.length} retour(s) récent(s)`}
              icon={Star}
              accent="amber"
            />
          </div>

          {/* GRADE PROGRESSION + ATTENDANCE ALERTS */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <SectionCard
              className="xl:col-span-7"
              title={`Progression des notes — ${selectedChild.full_name}`}
              subtitle="Évolution chronologique (/20) et moyennes par matière"
              icon={TrendingUp}
              accent="indigo"
              action={
                <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setGradeTab("trend")}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                      gradeTab === "trend"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Progression
                  </button>
                  <button
                    type="button"
                    onClick={() => setGradeTab("subject")}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                      gradeTab === "subject"
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    Par matière
                  </button>
                </div>
              }
            >
              {grades.trend.length === 0 ? (
                <EmptyState
                  icon={TrendingUp}
                  title="Aucune note publiée pour le moment"
                  description="Les résultats d'évaluations apparaîtront automatiquement dès leur saisie par les enseignants."
                  compact
                />
              ) : gradeTab === "trend" ? (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={grades.trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <defs>
                        <linearGradient id="parentGradeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#6366f1" stopOpacity={0.32} />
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
                        fill="url(#parentGradeGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={grades.by_subject} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" />
                      <XAxis dataKey="subject" tick={{ fontSize: 11 }} />
                      <YAxis domain={[0, 20]} tick={{ fontSize: 11 }} />
                      <Tooltip content={<ChartTooltip suffix="/20" />} />
                      <Bar dataKey="avg_on_20" name="Moyenne" fill="#f59e0b" radius={[8, 8, 0, 0]} maxBarSize={42} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </SectionCard>

            {/* ATTENDANCE ALERTS */}
            <SectionCard
              className="xl:col-span-5"
              title="Suivi d'assiduité (30 jours)"
              subtitle="Absences et retards signalés récemment"
              icon={AlertTriangle}
              accent={attendance?.alerts?.length ? "rose" : "emerald"}
            >
              {!hasAttendanceRecords ? (
                <EmptyState
                  icon={Clock}
                  title="Aucun appel enregistré"
                  description="Aucune séance de présence n'a encore été pointée sur les 30 derniers jours."
                  compact
                />
              ) : !attendance?.alerts?.length ? (
                <EmptyState
                  icon={CheckCircle2}
                  title="Aucune absence ni retard"
                  description={`${selectedChild.full_name} compte ${attendance.presences} présence(s) enregistrée(s) sans aucune absence sur 30 jours.`}
                  compact
                />
              ) : (
                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {attendance.alerts.map((al) => {
                    const meta = ALERT_BADGE[al.status] || ALERT_BADGE.absence;
                    return (
                      <div
                        key={al.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-foreground truncate">
                            {al.subject_name}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {al.date} {al.time ? `• ${al.time}` : ""}
                          </p>
                        </div>
                        <Badge variant="outline" className={`shrink-0 text-[10px] font-semibold ${meta.cls}`}>
                          {meta.label}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </SectionCard>
          </div>

          {/* TEACHER FEEDBACK + TIMETABLE, HOMEWORKS & DOCUMENTS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <SectionCard
              className="lg:col-span-6"
              title="Retours des enseignants & discipline"
              subtitle="Appréciations comportementales et commentaires de notes"
              icon={MessageSquareQuote}
              accent="amber"
            >
              {feedback.length === 0 ? (
                <EmptyState
                  icon={MessageSquareQuote}
                  title="Aucun commentaire récent"
                  description="Les appréciations des professeurs et de la direction s'afficheront ici."
                  compact
                />
              ) : (
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                  {feedback.map((fb) => (
                    <div
                      key={fb.id}
                      className="rounded-2xl border border-border/60 bg-muted/20 p-3.5 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Badge variant="secondary" className="text-[10px]">
                            {fb.source}
                          </Badge>
                          <span className="text-xs font-semibold text-foreground truncate">
                            {fb.author}
                          </span>
                        </div>
                        {fb.stars != null ? (
                          <span className="text-xs font-bold text-amber-500 shrink-0">
                            {"★".repeat(fb.stars)}
                            <span className="text-muted-foreground/40">
                              {"★".repeat(Math.max(0, 5 - fb.stars))}
                            </span>
                          </span>
                        ) : (
                          <span className="text-[11px] text-muted-foreground shrink-0">
                            {fb.date}
                          </span>
                        )}
                      </div>
                      <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {fb.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>

            <SectionCard
              className="lg:col-span-6"
              title="Emploi du temps, devoirs & supports"
              subtitle={selectedChild.degree_name}
              icon={Calendar}
              accent="sky"
              action={
                <Button asChild variant="ghost" size="sm" className="text-xs">
                  <Link to={PARENT_SCHEDULE_ROUTE}>
                    Emploi complet <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
              }
            >
              <div className="flex items-center gap-1.5 mb-3 overflow-x-auto pb-1">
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
                  compact
                />
              ) : (
                <div className="space-y-2 mb-4">
                  {dayLessons.slice(0, 4).map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-semibold text-foreground truncate">
                          {l.subject_name}
                        </p>
                        <p className="text-[11px] text-muted-foreground truncate">
                          {l.teacher_name || "Professeur"}
                          {l.room_name ? ` • Salle ${l.room_name}` : ""}
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                        {l.start_time || "--:--"}
                        {l.end_time ? ` - ${l.end_time}` : ""}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {homeworks.length > 0 && (
                <div className="pt-3 border-t border-border/60 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                    <ClipboardList className="h-3.5 w-3.5" /> Prochains devoirs
                  </p>
                  {homeworks.slice(0, 3).map((hw) => (
                    <div
                      key={hw.id}
                      className="flex items-center justify-between gap-2 text-xs rounded-lg bg-muted/30 px-3 py-1.5"
                    >
                      <span className="font-medium text-foreground truncate">
                        {hw.title}
                      </span>
                      <span className="text-muted-foreground shrink-0">
                        {hw.due_at ? new Date(hw.due_at).toLocaleDateString("fr-FR") : "À faire"}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {recentDocuments.length > 0 && (
                <div className="pt-3 mt-3 border-t border-border/60 space-y-2">
                  <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                    <FileText className="h-3.5 w-3.5" /> Derniers supports de cours
                  </p>
                  {recentDocuments.slice(0, 3).map((doc) => (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-2 text-xs rounded-lg bg-muted/30 px-3 py-1.5"
                    >
                      <span className="font-medium text-foreground truncate">
                        {doc.title}
                      </span>
                      <span className="text-muted-foreground shrink-0">
                        {doc.subject_name || "Cours"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          </div>
        </div>
      )}
    </div>
  );
}
