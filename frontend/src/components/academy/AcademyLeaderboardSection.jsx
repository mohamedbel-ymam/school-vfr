import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Award,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crown,
  GraduationCap,
  Layers,
  Loader2,
  Medal,
  RefreshCw,
  Search,
  ShieldAlert,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import { Card, CardContent } from "../ui/card";

function RankBadge({ rank }) {
  if (rank === 1) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-amber-400 text-slate-950 font-black text-xs shadow-xs">
        <Crown className="h-4 w-4" />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-slate-300 text-slate-900 font-black text-xs shadow-xs">
        #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-amber-700/80 text-white font-black text-xs shadow-xs">
        #3
      </span>
    );
  }
  return (
    <span className="inline-flex h-7 min-w-7 px-1.5 items-center justify-center rounded-xl bg-muted text-muted-foreground font-extrabold text-xs">
      #{rank}
    </span>
  );
}

function XpPill({ xp, size = "sm" }) {
  const val = Number(xp || 0);
  const isNeg = val < 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-xl font-black ${
        size === "lg" ? "px-3 py-1 text-sm" : "px-2.5 py-0.5 text-xs"
      } ${
        isNeg
          ? "bg-red-500/15 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-300/60 dark:border-red-800"
          : "bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-300/50 dark:border-amber-700/60"
      }`}
    >
      <Trophy className="h-3 w-3 shrink-0" />
      {val} XP
    </span>
  );
}

/**
 * Reusable Academy Leaderboard Section supporting 3 perspectives:
 * 1. Classement par Groupe (total XP, moyenne, effectif + classement interne des membres)
 * 2. Classement par Classe / Niveau (total XP, moyenne, groupes + classement interne des membres)
 * 3. Classement Général — Tous les Étudiants (podium Top 3 + filtres classe/groupe + recherche)
 *
 * Used in both:
 * - Teacher Dashboard (Informatique teacher only, `compact={true}`)
 * - Admin & Teacher Académie Pratique -> Section "Classements" (`compact={false}`)
 */
export default function AcademyLeaderboardSection({
  compact = false,
  actionTo = null,
  actionLabel = "Ouvrir l'Académie",
  defaultDegreeId = "",
  defaultGroupId = "",
}) {
  const [activeTab, setActiveTab] = useState("groups"); // groups | degrees | students
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState(null);

  const [degreeId, setDegreeId] = useState(defaultDegreeId ? String(defaultDegreeId) : "");
  const [groupId, setGroupId] = useState(defaultGroupId ? String(defaultGroupId) : "");
  const [search, setSearch] = useState("");
  const [expandedGroupId, setExpandedGroupId] = useState(null);
  const [expandedDegreeId, setExpandedDegreeId] = useState(null);

  const fetchLeaderboard = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await academyApi.getLeaderboard({
          degree_id: degreeId || undefined,
          group_id: groupId || undefined,
        });
        setData(res.data || null);
      } catch (err) {
        if (err.response?.status !== 403) {
          toast.error(
            err.response?.data?.message || "Impossible de charger le classement de l'Académie."
          );
        }
        setData(null);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [degreeId, groupId]
  );

  useEffect(() => {
    fetchLeaderboard(false);
  }, [fetchLeaderboard]);

  const summary = data?.summary || {
    total_students: 0,
    total_groups: 0,
    total_degrees: 0,
    total_xp: 0,
    average_xp: 0,
    total_validated_quests: 0,
    total_solved_riddles: 0,
    total_frauds: 0,
    top_student: null,
  };

  const groupsRanking = data?.groups_ranking || [];
  const degreesRanking = data?.degrees_ranking || [];
  const rawStudents = data?.students || [];
  const filterDegrees = data?.filters?.degrees || [];
  const filterGroups = useMemo(() => {
    const all = data?.filters?.groups || [];
    if (!degreeId) return all;
    return all.filter((g) => String(g.degree_id) === String(degreeId));
  }, [data, degreeId]);

  const students = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rawStudents;
    return rawStudents.filter(
      (s) =>
        (s.full_name || "").toLowerCase().includes(q) ||
        (s.email || "").toLowerCase().includes(q) ||
        (s.group_name || "").toLowerCase().includes(q) ||
        (s.degree_name || "").toLowerCase().includes(q)
    );
  }, [rawStudents, search]);

  const top3Students = useMemo(() => students.slice(0, 3), [students]);

  return (
    <div
      className={`rounded-3xl border border-border/80 bg-card shadow-sm overflow-hidden ${
        compact ? "" : ""
      }`}
    >
      {/* Header Banner */}
      <div className="border-b border-border/70 bg-gradient-to-r from-indigo-950/95 via-slate-900 to-indigo-950/90 px-5 py-4 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-400/15 text-amber-300 shadow-inner">
              <Trophy className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300/90">
                Académie Pratique · Classements XP en temps réel
              </div>
              <h2 className="truncate text-base sm:text-lg font-extrabold tracking-tight">
                Classement des Groupes, Classes & Étudiants
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={refreshing}
              onClick={() => fetchLeaderboard(true)}
              className="rounded-xl bg-white/12 text-white hover:bg-white/20 border border-white/15 h-8 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${refreshing ? "animate-spin" : ""}`} />
              Actualiser
            </Button>
            {actionTo && (
              <Button
                asChild
                size="sm"
                className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold h-8 text-xs"
              >
                <Link to={actionTo}>
                  {actionLabel}
                  <ArrowRight className="h-3.5 w-3.5 ml-1" />
                </Link>
              </Button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-2xl border border-white/10 bg-white/8 px-3.5 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-indigo-200/80">
              Étudiants classés
            </div>
            <div className="mt-0.5 text-lg font-black leading-tight">
              {summary.total_students}
            </div>
            <div className="text-[10px] text-indigo-200/75">
              {summary.total_groups} groupe(s) · {summary.total_degrees} classe(s)
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/8 px-3.5 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-200/80">
              Total XP cumulé
            </div>
            <div className="mt-0.5 text-lg font-black leading-tight text-amber-300">
              {summary.total_xp} XP
            </div>
            <div className="text-[10px] text-indigo-200/75">
              Moy. {summary.average_xp} XP / élève
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/8 px-3.5 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-200/80">
              Activité validée
            </div>
            <div className="mt-0.5 text-lg font-black leading-tight text-emerald-300">
              {summary.total_validated_quests} quêtes
            </div>
            <div className="text-[10px] text-indigo-200/75">
              {summary.total_solved_riddles} énigme(s) résolue(s)
            </div>
          </div>

          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/12 px-3.5 py-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-200">
              Leader Général #1
            </div>
            <div className="mt-0.5 text-sm font-black leading-tight truncate text-white">
              {summary.top_student ? summary.top_student.full_name : "—"}
            </div>
            <div className="text-[11px] font-bold text-amber-300">
              {summary.top_student ? `${summary.top_student.academy_xp_points} XP` : "En attente"}
            </div>
          </div>
        </div>
      </div>

      {/* Mode Switcher Tabs + Scope Filters */}
      <div className="border-b border-border/70 bg-muted/25 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1.5 rounded-2xl bg-muted/80 p-1">
          {[
            {
              id: "groups",
              label: `Par Groupe (${groupsRanking.length})`,
              Icon: Layers,
            },
            {
              id: "degrees",
              label: `Par Classe (${degreesRanking.length})`,
              Icon: GraduationCap,
            },
            {
              id: "students",
              label: `Tous les étudiants (${students.length})`,
              Icon: Users,
            },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all ${
                activeTab === id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/60"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Dynamic filters */}
        <div className="flex flex-wrap items-center gap-2">
          {(activeTab === "groups" || activeTab === "students") && (
            <select
              value={degreeId}
              onChange={(e) => {
                setDegreeId(e.target.value);
                setGroupId("");
              }}
              className="h-8 rounded-xl border border-input bg-background px-2.5 text-xs font-medium"
            >
              <option value="">Toutes les classes</option>
              {filterDegrees.map((d) => (
                <option key={d.id} value={String(d.id)}>
                  {d.name} ({d.students_count})
                </option>
              ))}
            </select>
          )}

          {activeTab === "students" && (
            <>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="h-8 rounded-xl border border-input bg-background px-2.5 text-xs font-medium"
              >
                <option value="">Tous les groupes</option>
                {filterGroups.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.name} ({g.students_count})
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un élève..."
                  className="h-8 w-44 sm:w-52 rounded-xl border border-input bg-background pl-8 pr-2.5 text-xs"
                />
              </div>
            </>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className={`p-5 ${compact ? "max-h-[620px] overflow-y-auto" : ""}`}>
        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
            Calcul des classements en temps réel...
          </div>
        ) : activeTab === "groups" ? (
          /* ================= TAB 1: CLASSEMENT PAR GROUPE ================= */
          groupsRanking.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
              Aucun groupe avec des élèves inscrits et validés en informatique pour cette sélection.
            </div>
          ) : (
            <div className="space-y-3">
              {groupsRanking.map((g) => {
                const isExpanded = expandedGroupId === g.id;
                return (
                  <div
                    key={g.id}
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      g.rank === 1
                        ? "border-amber-400/80 bg-gradient-to-r from-amber-50/50 via-card to-card dark:border-amber-600/70 dark:from-amber-950/20"
                        : "border-border/80 bg-background"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedGroupId(isExpanded ? null : g.id)}
                      className="w-full p-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-muted/30 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <RankBadge rank={g.rank} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-extrabold text-foreground truncate">
                              {g.name}
                            </span>
                            <span className="rounded-lg bg-indigo-500/10 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                              {g.degree_name}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                            <span>
                              {g.students_count}/{g.max_capacity} élèves
                            </span>
                            <span>Moy. {g.average_xp} XP</span>
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="h-3 w-3" /> {g.validated_quests} quêtes
                            </span>
                            <span className="inline-flex items-center gap-1 text-purple-700 dark:text-purple-300 font-medium">
                              <Brain className="h-3 w-3" /> {g.solved_riddles} énigmes
                            </span>
                            {g.top_student && (
                              <span className="text-foreground font-semibold">
                                Top : {g.top_student.full_name} ({g.top_student.academy_xp_points} XP)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {g.fraud_count > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
                            <ShieldAlert className="h-3 w-3" /> {g.fraud_count} fraude{g.fraud_count > 1 ? "s" : ""}
                          </span>
                        )}
                        <XpPill xp={g.total_xp} size="lg" />
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </button>

                    {/* Expanded Group Member Leaderboard */}
                    {isExpanded && (
                      <div className="border-t border-border/70 bg-muted/20 p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                          <span>Classement complet du groupe ({g.students.length} élèves)</span>
                          <button
                            type="button"
                            onClick={() => {
                              setDegreeId(g.degree_id ? String(g.degree_id) : "");
                              setGroupId(String(g.id));
                              setActiveTab("students");
                            }}
                            className="text-indigo-600 dark:text-indigo-400 hover:underline normal-case"
                          >
                            Voir dans le tableau complet →
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {g.students.map((st) => (
                            <div
                              key={st.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <RankBadge rank={st.group_rank} />
                                <div className="min-w-0">
                                  <div className="font-bold text-foreground truncate flex items-center gap-1.5">
                                    <span>{st.full_name}</span>
                                    <span className="text-[10px] font-semibold text-muted-foreground">
                                      (Général #{st.global_rank})
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    N{st.level} {st.level_title} · {st.validated_quests} quêtes · {st.solved_riddles} énigmes
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {st.fraud_count > 0 && (
                                  <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
                                    {st.fraud_count} fraude{st.fraud_count > 1 ? "s" : ""}
                                  </span>
                                )}
                                <XpPill xp={st.academy_xp_points} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : activeTab === "degrees" ? (
          /* ================= TAB 2: CLASSEMENT PAR CLASSE / NIVEAU ================= */
          degreesRanking.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
              Aucune classe avec des élèves inscrits et validés en informatique.
            </div>
          ) : (
            <div className="space-y-3">
              {degreesRanking.map((deg) => {
                const isExpanded = expandedDegreeId === deg.id;
                return (
                  <div
                    key={deg.id}
                    className={`rounded-2xl border transition-all overflow-hidden ${
                      deg.rank === 1
                        ? "border-amber-400/80 bg-gradient-to-r from-amber-50/50 via-card to-card dark:border-amber-600/70 dark:from-amber-950/20"
                        : "border-border/80 bg-background"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedDegreeId(isExpanded ? null : deg.id)}
                      className="w-full p-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-muted/30 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <RankBadge rank={deg.rank} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm sm:text-base font-extrabold text-foreground">
                              {deg.name}
                            </span>
                            <span className="rounded-lg bg-sky-500/12 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                              {deg.groups_count} groupe{deg.groups_count > 1 ? "s" : ""}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                            <span>{deg.students_count} élèves Info</span>
                            <span>Moy. {deg.average_xp} XP</span>
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="h-3 w-3" /> {deg.validated_quests} quêtes
                            </span>
                            <span className="inline-flex items-center gap-1 text-purple-700 dark:text-purple-300 font-medium">
                              <Brain className="h-3 w-3" /> {deg.solved_riddles} énigmes
                            </span>
                            {deg.top_student && (
                              <span className="text-foreground font-semibold">
                                Major de classe : {deg.top_student.full_name} ({deg.top_student.academy_xp_points} XP)
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        {deg.fraud_count > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
                            <ShieldAlert className="h-3 w-3" /> {deg.fraud_count} fraude{deg.fraud_count > 1 ? "s" : ""}
                          </span>
                        )}
                        <XpPill xp={deg.total_xp} size="lg" />
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                      </div>
                    </button>

                    {/* Expanded Class Student Leaderboard */}
                    {isExpanded && (
                      <div className="border-t border-border/70 bg-muted/20 p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                          <span>Classement complet de la classe ({deg.students.length} élèves)</span>
                          <button
                            type="button"
                            onClick={() => {
                              setDegreeId(String(deg.id));
                              setGroupId("");
                              setActiveTab("students");
                            }}
                            className="text-indigo-600 dark:text-indigo-400 hover:underline normal-case"
                          >
                            Filtrer le tableau sur cette classe →
                          </button>
                        </div>
                        <div className="space-y-1.5">
                          {deg.students.map((st) => (
                            <div
                              key={st.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-background px-3 py-2 text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <RankBadge rank={st.degree_rank} />
                                <div className="min-w-0">
                                  <div className="font-bold text-foreground truncate flex items-center gap-1.5">
                                    <span>{st.full_name}</span>
                                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground">
                                      {st.group_name}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-muted-foreground">
                                    Général #{st.global_rank} · N{st.level} · {st.validated_quests} quêtes · {st.solved_riddles} énigmes
                                  </div>
                                </div>
                              </div>
                              <XpPill xp={st.academy_xp_points} />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* ================= TAB 3: CLASSEMENT TOUS LES ÉTUDIANTS ================= */
          <div className="space-y-4">
            {/* Top 3 Podium Cards */}
            {top3Students.length >= 3 && !search.trim() && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[top3Students[0], top3Students[1], top3Students[2]].map((st, idx) => {
                  const pos = idx + 1;
                  const style =
                    pos === 1
                      ? "border-amber-400 bg-gradient-to-br from-amber-50 via-card to-yellow-50/60 dark:border-amber-500/70 dark:from-amber-950/35 dark:via-card"
                      : pos === 2
                      ? "border-slate-300 bg-gradient-to-br from-slate-50 via-card to-slate-100/50 dark:border-slate-700 dark:from-slate-900/60"
                      : "border-orange-300/80 bg-gradient-to-br from-orange-50/70 via-card to-amber-50/40 dark:border-orange-800/70 dark:from-orange-950/25";
                  return (
                    <Card key={st.id} className={`rounded-2xl border-2 shadow-xs ${style}`}>
                      <CardContent className="p-4 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <RankBadge rank={pos} />
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold truncate">{st.full_name}</div>
                            <div className="text-[11px] text-muted-foreground truncate">
                              {st.degree_name} · {st.group_name}
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-[10px] font-semibold text-muted-foreground">
                              <span>{st.validated_quests} quêtes</span>
                              <span>·</span>
                              <span>{st.solved_riddles} énigmes</span>
                            </div>
                          </div>
                        </div>
                        <XpPill xp={st.academy_xp_points} size="lg" />
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* Full Responsive Student Ranking Table */}
            {students.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
                Aucun étudiant ne correspond aux filtres sélectionnés.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-border/80">
                <table className="w-full text-left text-xs">
                  <thead className="bg-muted/50 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground border-b border-border/70">
                    <tr>
                      <th className="px-3.5 py-2.5">Rang</th>
                      <th className="px-3.5 py-2.5">Étudiant</th>
                      <th className="px-3.5 py-2.5">Classe / Groupe</th>
                      <th className="px-3.5 py-2.5">Niveau</th>
                      <th className="px-3.5 py-2.5 text-center">Quêtes</th>
                      <th className="px-3.5 py-2.5 text-center">Énigmes</th>
                      <th className="px-3.5 py-2.5 text-center">Fraudes</th>
                      <th className="px-3.5 py-2.5 text-right">Solde XP</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60 bg-background">
                    {students.map((st) => (
                      <tr
                        key={st.id}
                        className={`transition-colors hover:bg-muted/35 ${
                          st.is_negative ? "bg-red-50/35 dark:bg-red-950/15" : ""
                        }`}
                      >
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <RankBadge rank={st.rank} />
                            {(degreeId || groupId) && st.global_rank !== st.rank && (
                              <span
                                title="Classement général sur tous les élèves"
                                className="text-[10px] font-semibold text-muted-foreground"
                              >
                                (G#{st.global_rank})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-bold text-foreground flex flex-wrap items-center gap-1.5">
                            <span>{st.full_name}</span>
                            {st.academy_restricted && (
                              <span className="rounded-full bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
                                Restreint
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-muted-foreground">{st.email}</div>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <div className="font-semibold text-foreground">{st.degree_name}</div>
                          <div className="text-[11px] text-muted-foreground">{st.group_name}</div>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 px-2 py-0.5 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                            <Award className="h-3 w-3" /> N{st.level} · {st.level_title}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 text-center font-bold text-emerald-700 dark:text-emerald-400">
                          {st.validated_quests}
                        </td>
                        <td className="px-3.5 py-2.5 text-center font-bold text-purple-700 dark:text-purple-300">
                          {st.solved_riddles}
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          {st.fraud_count > 0 ? (
                            <span
                              title={`Total pénalités : -${st.total_penalty_xp} XP`}
                              className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-extrabold text-red-700 dark:text-red-300"
                            >
                              <ShieldAlert className="h-3 w-3" /> {st.fraud_count} (-{st.total_penalty_xp})
                            </span>
                          ) : (
                            <span className="text-muted-foreground/60">—</span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <XpPill xp={st.academy_xp_points} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
