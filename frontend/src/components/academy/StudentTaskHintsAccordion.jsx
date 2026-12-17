import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  Lightbulb,
  Loader2,
  Lock,
  Unlock,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import SimpleMarkdownBlock from "./SimpleMarkdownBlock";

/**
 * Discreet "Besoin d'aide ?" accordion inside each Student Quest card:
 * - Respects Teacher's `hints_open` gate (shows locked note when closed)
 * - Enforces progressive unlocking (Indice 2 grayed out until Indice 1 is unlocked)
 * - Mini inline confirmation before spending XP + real-time XP header sync
 */
export default function StudentTaskHintsAccordion({
  task,
  studentXp = 0,
  onUnlocked,
}) {
  const [open, setOpen] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [unlockingId, setUnlockingId] = useState(null);

  const hints = Array.isArray(task.hints) ? task.hints : [];
  const hintsOpen = Boolean(task.hints_open);
  const hasHints = Boolean(task.has_hints) || hints.length > 0;

  if (!hasHints) {
    return null;
  }

  // Teacher has NOT opened hints for this task yet -> show subtle locked badge
  if (!hintsOpen) {
    return (
      <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
        <Lock className="h-3 w-3" />
        <span>Indices progressifs : Verrouillé par le professeur</span>
      </div>
    );
  }

  const unlockedLevels = new Set(
    hints.filter((h) => h.is_unlocked).map((h) => Number(h.level))
  );

  const unlockedCount = hints.filter((h) => h.is_unlocked).length;

  const handleConfirmUnlock = async (hint) => {
    setUnlockingId(hint.id);
    try {
      const res = await academyApi.unlockHelpResource(hint.id);
      const data = res.data?.data;
      toast.success(res.data?.message || `Indice ${hint.level} débloqué !`);
      setConfirmingId(null);
      if (onUnlocked && data) {
        onUnlocked(data);
      }
    } catch (err) {
      const msg =
        err.response?.data?.errors?.xp?.[0] ||
        err.response?.data?.errors?.level?.[0] ||
        err.response?.data?.message ||
        "Impossible de débloquer cet indice.";
      toast.error(msg);
    } finally {
      setUnlockingId(null);
    }
  };

  return (
    <div className="mt-3 rounded-2xl border border-amber-300/60 bg-amber-50/40 dark:border-amber-800/60 dark:bg-amber-950/20 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-bold text-amber-800 hover:bg-amber-500/10 transition dark:text-amber-200"
      >
        <span className="inline-flex items-center gap-2">
          <Lightbulb className="h-4 w-4 text-amber-500" />
          <span>Besoin d’aide ? ({hints.length} indice{hints.length > 1 ? "s" : ""} progressif{hints.length > 1 ? "s" : ""})</span>
          {unlockedCount > 0 && (
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
              {unlockedCount}/{hints.length} ouvert{unlockedCount > 1 ? "s" : ""}
            </span>
          )}
        </span>
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden border-t border-amber-300/50 dark:border-amber-800/50"
          >
            <div className="p-3 space-y-2.5">
              {hints.map((hint) => {
                const lvl = Number(hint.level || 1);
                const unlocked = Boolean(hint.is_unlocked);
                const prevUnlocked = lvl <= 1 || unlockedLevels.has(lvl - 1);
                const canAfford = studentXp >= Number(hint.xp_cost || 0);
                const isConfirming = confirmingId === hint.id;
                const isBusy = unlockingId === hint.id;

                return (
                  <div
                    key={hint.id}
                    className={`rounded-xl border p-3 transition-all ${
                      unlocked
                        ? "border-emerald-300/80 bg-background dark:border-emerald-800"
                        : !prevUnlocked
                        ? "border-border/60 bg-muted/50 opacity-60"
                        : "border-border bg-background"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                            unlocked
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
                          }`}
                        >
                          {unlocked ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                          Indice {lvl}
                        </span>
                        <span className="truncate text-xs font-bold text-foreground">
                          {hint.title}
                        </span>
                      </div>

                      {unlocked ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Débloqué
                        </span>
                      ) : !prevUnlocked ? (
                        <span className="text-[11px] font-medium text-muted-foreground">
                          Débloque d’abord l’Indice {lvl - 1}
                        </span>
                      ) : !isConfirming ? (
                        <Button
                          type="button"
                          size="sm"
                          disabled={!canAfford || isBusy}
                          onClick={() => setConfirmingId(hint.id)}
                          className="h-7 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold disabled:opacity-50"
                        >
                          <Lock className="mr-1 h-3 w-3" />
                          Débloquer (-{hint.xp_cost} XP)
                        </Button>
                      ) : null}
                    </div>

                    {!unlocked && prevUnlocked && !canAfford && (
                      <p className="mt-2 text-[11px] text-muted-foreground">
                        XP insuffisants ({studentXp}/{hint.xp_cost} XP). Résous l’énigme ou une quête pour gagner des XP !
                      </p>
                    )}

                    {!unlocked && prevUnlocked && isConfirming && (
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50/90 px-3 py-2 text-xs dark:border-amber-700 dark:bg-amber-950/50">
                        <span className="font-semibold text-amber-950 dark:text-amber-200">
                          Dépenser <strong>{hint.xp_cost} XP</strong> pour l’Indice {lvl} ?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-6 px-2 text-[11px]"
                            disabled={isBusy}
                            onClick={() => setConfirmingId(null)}
                          >
                            Annuler
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            disabled={isBusy}
                            onClick={() => handleConfirmUnlock(hint)}
                            className="h-6 rounded-md bg-amber-600 hover:bg-amber-700 text-white px-2.5 text-[11px] font-bold"
                          >
                            {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : "Confirmer"}
                          </Button>
                        </div>
                      </div>
                    )}

                    {unlocked && hint.content && (
                      <div className="mt-2.5 border-t border-border/60 pt-2">
                        <SimpleMarkdownBlock content={hint.content} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
