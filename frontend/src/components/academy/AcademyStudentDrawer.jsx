import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X,
  Lock,
  Unlock,
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  Trophy,
  AlertOctagon,
  ChevronDown,
  Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";

const FRAUD_PRESETS = [25, 50, 100, 200];

/**
 * Animated individual student control drawer ("Gestion Individuelle"):
 * - Operates exclusively on students enrolled & approved in Informatique
 * - 1-click per-session bonus unlock / individual lock / inherit group rule
 * - 1-click global Academy space restriction toggle
 * - Fraud sanction system (-2× XP, negative balance allowed) + sanction history
 */
export default function AcademyStudentDrawer({ student, sessions, open, onClose, onChanged }) {
  const [busyKey, setBusyKey] = useState(null);
  const [fraudOpen, setFraudOpen] = useState(false);
  const [fraudBaseXp, setFraudBaseXp] = useState(50);
  const [fraudReason, setFraudReason] = useState("");
  const [penalties, setPenalties] = useState([]);
  const [loadingPenalties, setLoadingPenalties] = useState(false);

  const loadPenalties = useCallback(async () => {
    if (!student?.id) return;
    setLoadingPenalties(true);
    try {
      const res = await academyApi.getStudentPenalties(student.id);
      setPenalties(res.data?.penalties || []);
    } catch {
      setPenalties([]);
    } finally {
      setLoadingPenalties(false);
    }
  }, [student?.id]);

  useEffect(() => {
    if (!open) return undefined;
    setFraudOpen(false);
    setFraudReason("");
    setFraudBaseXp(50);
    loadPenalties();
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, loadPenalties]);

  const handleRestrictionToggle = async () => {
    if (!student) return;
    setBusyKey("restriction");
    try {
      const res = await academyApi.toggleStudentRestriction(student.id, !student.academy_restricted);
      toast.success(res.data?.message || "Statut de restriction mis à jour.");
      await onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de modifier la restriction.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleSessionOverride = async (sessionId, status) => {
    if (!student) return;
    setBusyKey(`${sessionId}:${status}`);
    try {
      const res = await academyApi.setStudentSessionAccess(student.id, {
        session_id: sessionId,
        status,
      });
      toast.success(res.data?.message || "Accès élève mis à jour.");
      await onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de modifier l'accès individuel.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleApplyFraud = async (e) => {
    e.preventDefault();
    if (!student) return;
    const base = Math.max(1, Number(fraudBaseXp) || 0);
    if (!base) {
      toast.error("Indiquez un montant d'XP de base valide.");
      return;
    }
    if (!fraudReason.trim()) {
      toast.error("Précisez le motif de la fraude.");
      return;
    }
    setBusyKey("fraud");
    try {
      const res = await academyApi.applyFraudPenalty(student.id, {
        base_xp: base,
        reason: fraudReason.trim(),
      });
      toast.error(res.data?.message || `Sanction appliquée (-${base * 2} XP).`);
      setFraudReason("");
      setFraudOpen(false);
      await Promise.all([onChanged(), loadPenalties()]);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible d'appliquer la sanction.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevokeFraud = async (penalty) => {
    if (!penalty?.id) return;
    if (!window.confirm(`Lever cette fraude et restituer +${penalty.penalty_xp} XP à ${student?.full_name} ?`)) {
      return;
    }
    setBusyKey(`revoke:${penalty.id}`);
    try {
      const res = await academyApi.revokeFraudPenalty(penalty.id);
      toast.success(res.data?.message || `Fraude levée (+${penalty.penalty_xp} XP restitués).`);
      await Promise.all([onChanged(), loadPenalties()]);
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de lever cette sanction.");
    } finally {
      setBusyKey(null);
    }
  };

  const reasonLabel = (reason) => {
    switch (reason) {
      case "student_restricted":
        return "Espace globalement restreint";
      case "student_override":
        return "Réglage individuel (à la carte)";
      case "group_rule":
        return "Hérité du groupe";
      case "degree_rule":
        return "Hérité de la classe";
      default:
        return "Verrouillé par défaut";
    }
  };

  const isNegativeXp = Number(student?.academy_xp_points || 0) < 0;
  const fraudPenaltyPreview = Math.max(1, Number(fraudBaseXp) || 0) * 2;

  return (
    <AnimatePresence>
      {open && student && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 300 }}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-border bg-card shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-border bg-muted/25 p-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold">{student.full_name}</h3>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-black ${
                      isNegativeXp
                        ? "bg-red-600 text-white"
                        : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    }`}
                  >
                    <Trophy className="h-3 w-3" /> {student.academy_xp_points} XP
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {student.degree_name || "Niveau"} {student.group_name ? `· ${student.group_name}` : ""} · {student.email}
                </p>
              </div>
              <Button type="button" variant="ghost" size="icon" onClick={onClose}>
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Global space restriction toggle + Fraud Sanction (-2x XP) */}
            <div className="border-b border-border p-4 space-y-3">
              <div
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 transition-colors ${
                  student.academy_restricted
                    ? "border-red-300 bg-red-50/80 dark:border-red-800 dark:bg-red-950/35"
                    : "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/25"
                }`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    {student.academy_restricted ? (
                      <>
                        <ShieldAlert className="h-4 w-4 text-red-600" />
                        <span className="text-red-800 dark:text-red-300">Espace Académie restreint</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        <span className="text-emerald-800 dark:text-emerald-300">Accès élève actif</span>
                      </>
                    )}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {student.academy_restricted
                      ? "Toutes les séances sont bloquées jusqu'au rétablissement."
                      : "Peut ouvrir les séances déverrouillées pour son groupe ou en bonus."}
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  className="rounded-xl shrink-0"
                  variant={student.academy_restricted ? "default" : "destructive"}
                  disabled={busyKey === "restriction"}
                  onClick={handleRestrictionToggle}
                >
                  {student.academy_restricted ? "Rétablir" : "Restreindre"}
                </Button>
              </div>

              {/* Fraud Sanction Box (-2× XP, negative balance allowed) */}
              <div className="rounded-2xl border border-red-300/80 bg-red-50/60 dark:border-red-900/80 dark:bg-red-950/25 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setFraudOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold text-red-800 dark:text-red-300">
                    <AlertOctagon className="h-4 w-4 shrink-0" />
                    Signaler une fraude (-2× XP)
                    {penalties.length > 0 && (
                      <span className="rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-black text-white">
                        {penalties.length}
                      </span>
                    )}
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-red-700 dark:text-red-300 transition-transform ${
                      fraudOpen ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {fraudOpen && (
                  <form onSubmit={handleApplyFraud} className="border-t border-red-200/80 dark:border-red-900/60 p-3.5 space-y-2.5">
                    <p className="text-[11px] text-red-900/90 dark:text-red-200/90">
                      Le système retranche automatiquement <strong>2× l'XP souhaité</strong>. Si l'élève est à 0 XP, son solde passe en <strong>négatif</strong>.
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {FRAUD_PRESETS.map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setFraudBaseXp(val)}
                          className={`rounded-lg border px-2 py-1 text-[11px] font-bold transition ${
                            Number(fraudBaseXp) === val
                              ? "border-red-600 bg-red-600 text-white"
                              : "border-red-300 bg-background text-red-800 hover:bg-red-100/70 dark:border-red-800 dark:text-red-200"
                          }`}
                        >
                          {val} XP → -{val * 2}
                        </button>
                      ))}
                      <input
                        type="number"
                        min="1"
                        max="2000"
                        value={fraudBaseXp}
                        onChange={(e) => setFraudBaseXp(e.target.value)}
                        className="w-20 rounded-lg border border-red-300 bg-background px-2 py-1 text-xs font-extrabold text-center dark:border-red-800"
                        aria-label="XP de base"
                      />
                    </div>

                    <input
                      type="text"
                      value={fraudReason}
                      onChange={(e) => setFraudReason(e.target.value)}
                      placeholder="Motif (ex: Copier-coller, triche sur la quête, code IA)..."
                      className="w-full rounded-xl border border-red-300 bg-background px-3 py-2 text-xs dark:border-red-800"
                    />

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-red-700 dark:text-red-300">
                        Retrait : -{fraudPenaltyPreview} XP (nouveau solde : {Number(student.academy_xp_points || 0) - fraudPenaltyPreview} XP)
                      </span>
                      <Button
                        type="submit"
                        size="sm"
                        variant="destructive"
                        disabled={busyKey === "fraud"}
                        className="rounded-xl font-bold"
                      >
                        {busyKey === "fraud" ? (
                          <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                        )}
                        Sanctionner
                      </Button>
                    </div>

                    {/* Recent fraud penalties list with 1-click "Lever la fraude" */}
                    {loadingPenalties ? (
                      <div className="text-[11px] text-muted-foreground pt-1">Chargement de l'historique...</div>
                    ) : penalties.length > 0 ? (
                      <div className="pt-2 border-t border-red-200/70 dark:border-red-900/60 space-y-1.5 max-h-44 overflow-y-auto">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
                          Sanctions actives ({penalties.length})
                        </div>
                        {penalties.map((p) => {
                          const isRevoking = busyKey === `revoke:${p.id}`;
                          return (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-red-200/60 dark:border-red-900/50 bg-background/90 px-2.5 py-2 text-[11px]"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-foreground truncate">{p.reason}</div>
                                <div className="text-[10px] text-muted-foreground">
                                  {p.task_title ? `${p.task_title} · ` : ""}
                                  <span className="font-bold text-red-600 dark:text-red-400">-{p.penalty_xp} XP</span>
                                </div>
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={Boolean(busyKey)}
                                onClick={() => handleRevokeFraud(p)}
                                className="h-7 shrink-0 rounded-lg border-emerald-400/70 bg-emerald-500/10 px-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-500/20 dark:border-emerald-700 dark:text-emerald-300"
                              >
                                {isRevoking ? (
                                  <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                ) : (
                                  <RotateCcw className="mr-1 h-3 w-3" />
                                )}
                                Lever (+{p.penalty_xp} XP)
                              </Button>
                            </div>
                          );
                        })}
                      </div>
                    ) : null}
                  </form>
                )}

                {/* Quick visible summary when fraud accordion is collapsed & student has active penalties */}
                {!fraudOpen && penalties.length > 0 && (
                  <div className="border-t border-red-200/70 dark:border-red-900/60 px-3.5 py-2 space-y-1.5">
                    {penalties.slice(0, 3).map((p) => {
                      const isRevoking = busyKey === `revoke:${p.id}`;
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 rounded-lg bg-background/80 px-2.5 py-1.5 text-[11px]"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-semibold text-foreground truncate block">{p.reason}</span>
                            <span className="text-[10px] font-bold text-red-600 dark:text-red-400">
                              -{p.penalty_xp} XP
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={Boolean(busyKey)}
                            onClick={() => handleRevokeFraud(p)}
                            className="h-7 shrink-0 rounded-lg border-emerald-400/70 bg-emerald-500/10 px-2 text-[10px] font-bold text-emerald-700 hover:bg-emerald-500/20 dark:border-emerald-700 dark:text-emerald-300"
                          >
                            {isRevoking ? (
                              <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                            ) : (
                              <RotateCcw className="mr-1 h-3 w-3" />
                            )}
                            Lever la fraude
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Per-session 1-click overrides */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Attribution à la carte ({sessions.length} séances)
              </div>

              {sessions.length === 0 ? (
                <p className="text-xs text-muted-foreground py-6 text-center">
                  Aucune séance dans ce parcours.
                </p>
              ) : (
                sessions.map((s) => {
                  const state = student.session_states?.[String(s.id)] || {
                    unlocked: false,
                    reason: "default_locked",
                    override: null,
                  };

                  return (
                    <div
                      key={s.id}
                      className="rounded-2xl border border-border/80 bg-background p-3.5 space-y-2.5 transition hover:border-indigo-300/70"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold">
                            #{s.order_index} · {s.title}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {reasonLabel(state.reason)}
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                            state.unlocked
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {state.unlocked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                          {state.unlocked ? "Ouverte" : "Verrouillée"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={state.override === "unlocked" ? "default" : "outline"}
                          className={`h-7 rounded-lg text-[11px] ${
                            state.override === "unlocked" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""
                          }`}
                          disabled={Boolean(busyKey)}
                          onClick={() => handleSessionOverride(s.id, "unlocked")}
                        >
                          <Unlock className="mr-1 h-3 w-3" />
                          Débloquer bonus
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant={state.override === "locked" ? "destructive" : "outline"}
                          className="h-7 rounded-lg text-[11px]"
                          disabled={Boolean(busyKey)}
                          onClick={() => handleSessionOverride(s.id, "locked")}
                        >
                          <Lock className="mr-1 h-3 w-3" />
                          Verrouiller
                        </Button>
                        {state.override && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-7 rounded-lg text-[11px]"
                            disabled={Boolean(busyKey)}
                            onClick={() => handleSessionOverride(s.id, "inherit")}
                          >
                            <RotateCcw className="mr-1 h-3 w-3" />
                            Hériter du groupe
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
