import React, { useState } from "react";
import { X, Lock, Unlock, ShieldAlert, ShieldCheck, RotateCcw, Trophy } from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";

/**
 * Individual student control drawer:
 * - Only operates on students enrolled & approved in Informatique
 * - Allows per-session override (unlocked / locked / inherit group rule)
 * - Allows restricting/restoring the student's entire Academy space
 */
export default function AcademyStudentDrawer({ student, sessions, open, onClose, onChanged }) {
  const [busyKey, setBusyKey] = useState(null);

  if (!open || !student) return null;

  const handleRestrictionToggle = async () => {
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
        return "Espace restreint";
      case "student_override":
        return "Override individuel";
      case "group_rule":
        return "Hérité du groupe";
      case "degree_rule":
        return "Hérité de la classe";
      default:
        return "Verrouillé par défaut";
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border p-5">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold">{student.full_name}</h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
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
            className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
              student.academy_restricted
                ? "border-red-300 bg-red-50/70 dark:border-red-800 dark:bg-red-950/30"
                : "border-emerald-300 bg-emerald-50/60 dark:border-emerald-800 dark:bg-emerald-950/20"
            }`}
          >
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold">
                {student.academy_restricted ? (
                  <>
                    <ShieldAlert className="h-4 w-4 text-red-600" />
                    <span className="text-red-800 dark:text-red-300">Espace Académie restreint</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                    <span className="text-emerald-800 dark:text-emerald-300">Accès élève actif (Informatique validé)</span>
                  </>
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                {student.academy_restricted
                  ? "Toutes les séances sont bloquées pour cet élève jusqu'à rétablissement."
                  : "L'élève voit uniquement les séances déverrouillées pour son groupe ou à la carte."}
              </p>
            </div>

            <Button
              type="button"
              size="sm"
              variant={student.academy_restricted ? "default" : "destructive"}
              disabled={busyKey === "restriction"}
              onClick={handleRestrictionToggle}
            >
              {student.academy_restricted ? "Rétablir" : "Restreindre"}
            </Button>
          </div>
        </div>

        {/* Per-session individual overrides */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Attribution & verrouillage à la carte ({sessions.length} séances)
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
                  className="rounded-xl border border-border bg-background p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">
                        #{s.order_index} · {s.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {reasonLabel(state.reason)}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        state.unlocked
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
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
                      className="h-7 text-[11px]"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleSessionOverride(s.id, "unlocked")}
                    >
                      <Unlock className="mr-1 h-3 w-3" />
                      Débloquer pour lui
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={state.override === "locked" ? "destructive" : "outline"}
                      className="h-7 text-[11px]"
                      disabled={Boolean(busyKey)}
                      onClick={() => handleSessionOverride(s.id, "locked")}
                    >
                      <Lock className="mr-1 h-3 w-3" />
                      Verrouiller pour lui
                    </Button>
                    {state.override && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-[11px]"
                        disabled={Boolean(busyKey)}
                        onClick={() => handleSessionOverride(s.id, "inherit")}
                        title="Revenir à la règle du groupe / de la classe"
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
      </div>
    </div>
  );
}
