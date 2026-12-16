import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Lock, Unlock, ShieldAlert, ShieldCheck, RotateCcw, Trophy } from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";

/**
 * Animated individual student control drawer ("Gestion Individuelle"):
 * - Operates exclusively on students enrolled & approved in Informatique
 * - 1-click per-session bonus unlock / individual lock / inherit group rule
 * - 1-click global Academy space restriction toggle
 */
export default function AcademyStudentDrawer({ student, sessions, open, onClose, onChanged }) {
  const [busyKey, setBusyKey] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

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
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-black text-amber-700 dark:text-amber-300">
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

            {/* Global space restriction toggle */}
            <div className="border-b border-border p-4">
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
