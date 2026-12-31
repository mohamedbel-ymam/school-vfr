import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";

/**
 * Dedicated Teacher / Admin space for managing & lifting student fraud sanctions in Académie Pratique:
 * - Lists ALL active fraud penalties (even if the student resubmitted/validated the task later)
 * - Lists any orphan fraud-flagged submissions without a penalty row
 * - Lists any student whose XP balance is still negative (1-click restore to 0 XP)
 * - Every lift atomically refunds XP to `users.academy_xp_points` and refreshes both this view and parent state
 */
export default function AcademyFraudsSection({
  degrees = [],
  groups = [],
  defaultDegreeId = "",
  defaultGroupId = "",
  onChanged,
}) {
  const [degreeId, setDegreeId] = useState(defaultDegreeId || "");
  const [groupId, setGroupId] = useState(defaultGroupId || "");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState(null);
  const [data, setData] = useState({
    summary: {
      active_penalties_count: 0,
      total_xp_deducted: 0,
      affected_students_count: 0,
      negative_balance_count: 0,
    },
    penalties: [],
    orphan_fraud_submissions: [],
    negative_balance_students: [],
  });

  const filteredGroups = useMemo(() => {
    if (!degreeId) return groups;
    return groups.filter((g) => String(g.degree_id) === String(degreeId));
  }, [groups, degreeId]);

  const loadFrauds = useCallback(async () => {
    setLoading(true);
    try {
      const res = await academyApi.listAllPenalties({
        degree_id: degreeId || undefined,
        group_id: groupId || undefined,
        search: search.trim() || undefined,
      });
      setData(
        res.data || {
          summary: {
            active_penalties_count: 0,
            total_xp_deducted: 0,
            affected_students_count: 0,
            negative_balance_count: 0,
          },
          penalties: [],
          orphan_fraud_submissions: [],
          negative_balance_students: [],
        }
      );
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de charger les fraudes.");
    } finally {
      setLoading(false);
    }
  }, [degreeId, groupId, search]);

  useEffect(() => {
    loadFrauds();
  }, [loadFrauds]);

  const handleRevokePenalty = async (penalty) => {
    if (
      !window.confirm(
        `Lever cette fraude pour ${penalty.student_name} et restituer +${penalty.penalty_xp} XP (solde actuel : ${penalty.student_xp} XP → nouveau solde : ${penalty.student_xp + penalty.penalty_xp} XP) ?`
      )
    ) {
      return;
    }

    setBusyKey(`penalty:${penalty.id}`);
    try {
      const res = await academyApi.revokeFraudPenalty(penalty.id);
      toast.success(
        res.data?.message || `Fraude levée (+${penalty.penalty_xp} XP restitués).`
      );
      await loadFrauds();
      if (onChanged) await onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors de la levée de fraude.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleLiftOrphanSubmission = async (sub) => {
    if (
      !window.confirm(
        `Lever la fraude sur cette soumission de ${sub.student_name} et restituer +${sub.fraud_penalty_xp} XP ?`
      )
    ) {
      return;
    }

    setBusyKey(`sub:${sub.id}`);
    try {
      const res = await academyApi.liftSubmissionFraud(sub.id);
      toast.success(res.data?.message || "Fraude levée et XP restitués.");
      await loadFrauds();
      if (onChanged) await onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de lever cette fraude.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleResetNegativeXp = async (st) => {
    if (
      !window.confirm(
        `Rétablir le solde XP négatif de ${st.student_name} (${st.student_xp} XP → 0 XP) ?`
      )
    ) {
      return;
    }

    setBusyKey(`reset:${st.student_id}`);
    try {
      const res = await academyApi.resetStudentNegativeXp(st.student_id);
      toast.success(res.data?.message || "Solde XP rétabli à 0 XP.");
      await loadFrauds();
      if (onChanged) await onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de rétablir le solde XP.");
    } finally {
      setBusyKey(null);
    }
  };

  const summary = data.summary || {};
  const penalties = data.penalties || [];
  const orphans = data.orphan_fraud_submissions || [];
  const negStudents = data.negative_balance_students || [];

  return (
    <div className="space-y-5">
      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="rounded-2xl border-red-200/80 dark:border-red-900/60 bg-red-50/40 dark:bg-red-950/20">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <AlertOctagon className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-muted-foreground">Sanctions actives</div>
              <div className="text-xl font-black text-red-700 dark:text-red-300">
                {summary.active_penalties_count ?? 0}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-muted-foreground">XP retranchés</div>
              <div className="text-xl font-black text-foreground">
                -{summary.total_xp_deducted ?? 0} XP
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-muted-foreground">Élèves sanctionnés</div>
              <div className="text-xl font-black text-foreground">
                {summary.affected_students_count ?? 0}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[11px] font-bold text-muted-foreground">Soldes XP négatifs</div>
              <div className="text-xl font-black text-rose-600 dark:text-rose-400">
                {summary.negative_balance_count ?? 0}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-border/80 bg-card p-3.5 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un élève ou un motif de fraude..."
            className="w-full rounded-xl border border-input bg-background pl-9 pr-3 py-2 text-xs"
          />
        </div>

        <select
          value={degreeId}
          onChange={(e) => {
            setDegreeId(e.target.value);
            setGroupId("");
          }}
          className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold"
        >
          <option value="">Toutes les classes</option>
          {degrees.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>

        <select
          value={groupId}
          onChange={(e) => setGroupId(e.target.value)}
          className="rounded-xl border border-input bg-background px-3 py-2 text-xs font-semibold"
        >
          <option value="">Tous les groupes</option>
          {filteredGroups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>

        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={loadFrauds}
          disabled={loading}
          className="rounded-xl"
        >
          <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${loading ? "animate-spin" : ""}`} />
          Actualiser
        </Button>
      </div>

      {/* Main Active Fraud Penalties List */}
      <Card className="rounded-3xl border-border/80">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm sm:text-base font-extrabold flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-red-600" />
            Sanctions de fraude actives ({penalties.length + orphans.length})
          </CardTitle>
          <p className="text-xs text-muted-foreground">
            Cliquez sur « Lever la fraude » pour annuler la sanction et restituer immédiatement les XP retranchés dans le solde de l'élève.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              Chargement des sanctions...
            </div>
          ) : penalties.length === 0 && orphans.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-emerald-300/70 bg-emerald-50/40 dark:border-emerald-900/60 dark:bg-emerald-950/20 py-10 px-4 text-center space-y-2">
              <ShieldCheck className="h-9 w-9 text-emerald-500 mx-auto" />
              <p className="text-sm font-bold text-foreground">Aucune fraude active</p>
              <p className="text-xs text-muted-foreground">
                Toutes les sanctions de fraude ont été levées ou aucun élève n'a de pénalité active dans ce filtre.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {penalties.map((p) => {
                const isBusy = busyKey === `penalty:${p.id}`;
                const nextBalance = p.student_xp + p.penalty_xp;
                return (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-red-200/80 dark:border-red-900/60 bg-background p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-foreground">
                          {p.student_name}
                        </span>
                        {p.degree_name && (
                          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                            {p.degree_name}
                            {p.group_name ? ` · ${p.group_name}` : ""}
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${
                            p.student_xp < 0
                              ? "bg-red-600 text-white"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          }`}
                        >
                          <Trophy className="h-3 w-3" />
                          Solde actuel : {p.student_xp} XP
                        </span>
                        <span className="rounded-full bg-red-500/15 text-red-700 dark:text-red-300 px-2 py-0.5 text-[10px] font-black">
                          Pénalité : -{p.penalty_xp} XP
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-foreground/90">
                        Motif : {p.reason}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        {p.session_title && <span>Séance : {p.session_title}</span>}
                        {p.task_title && <span>· Tâche : {p.task_title}</span>}
                        <span>· Par {p.teacher_name}</span>
                        {p.created_at && (
                          <span>
                            · Le {new Date(p.created_at).toLocaleString("fr-FR")}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col sm:items-end gap-1 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        disabled={Boolean(busyKey)}
                        onClick={() => handleRevokePenalty(p)}
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                      >
                        {isBusy ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Lever la fraude (+{p.penalty_xp} XP)
                      </Button>
                      <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">
                        Solde après levée : {nextBalance} XP
                      </span>
                    </div>
                  </div>
                );
              })}

              {orphans.map((sub) => {
                const isBusy = busyKey === `sub:${sub.id}`;
                return (
                  <div
                    key={`orphan-${sub.id}`}
                    className="rounded-2xl border border-amber-300/80 dark:border-amber-800/60 bg-amber-50/30 dark:bg-amber-950/15 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-foreground">
                          {sub.student_name}
                        </span>
                        <span className="rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-[10px] font-bold">
                          Soumission marquée Fraude (-{sub.fraud_penalty_xp} XP)
                        </span>
                        <span className="text-[11px] font-bold text-muted-foreground">
                          Solde actuel : {sub.student_xp} XP
                        </span>
                      </div>
                      <p className="text-xs text-foreground/90">{sub.reason}</p>
                      {sub.task_title && (
                        <p className="text-[11px] text-muted-foreground">
                          {sub.session_title ? `${sub.session_title} · ` : ""}
                          {sub.task_title}
                        </p>
                      )}
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleLiftOrphanSubmission(sub)}
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0"
                    >
                      {isBusy ? (
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                      )}
                      Lever la fraude (+{sub.fraud_penalty_xp} XP)
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rescue Section: Students still having a negative XP balance */}
      {negStudents.length > 0 && (
        <Card className="rounded-3xl border-rose-300/80 dark:border-rose-900/70">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-extrabold flex items-center gap-2 text-rose-700 dark:text-rose-300">
              <AlertOctagon className="h-4 w-4" />
              Élèves au solde XP négatif ({negStudents.length})
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Si une fraude avait déjà disparu mais que le solde de l'élève est resté négatif, vous pouvez le rétablir directement à 0 XP en 1 clic.
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {negStudents.map((st) => {
              const isBusy = busyKey === `reset:${st.student_id}`;
              return (
                <div
                  key={st.student_id}
                  className="rounded-2xl border border-rose-200/70 dark:border-rose-900/50 bg-background px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-foreground">{st.student_name}</span>
                    {st.degree_name && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                        {st.degree_name}
                        {st.group_name ? ` · ${st.group_name}` : ""}
                      </span>
                    )}
                    <span className="rounded-full bg-red-600 text-white px-2.5 py-0.5 text-[11px] font-black">
                      {st.student_xp} XP
                    </span>
                    {st.active_penalties_count > 0 && (
                      <span className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                        ({st.active_penalties_count} sanction(s) listée(s) ci-dessus)
                      </span>
                    )}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={Boolean(busyKey)}
                    onClick={() => handleResetNegativeXp(st)}
                    className="rounded-xl border-emerald-500/60 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300 font-bold shrink-0"
                  >
                    {isBusy ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Rétablir le solde à 0 XP
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
