import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bug,
  CheckCircle2,
  Loader2,
  Lock,
  Sparkles,
  Trophy,
  Unlock,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import SimpleMarkdownBlock from "./SimpleMarkdownBlock";

/**
 * Student Slide-Over Drawer for the Session "Centre de Débogage" (XP-unlocked debug guides).
 * Only openable when the teacher has enabled Debug Center access for the group/student.
 */
export default function StudentDebugCenterDrawer({
  open,
  onClose,
  sessionTitle,
  orderIndex,
  guides = [],
  studentXp = 0,
  onUnlocked,
}) {
  const [confirmingId, setConfirmingId] = useState(null);
  const [unlockingId, setUnlockingId] = useState(null);

  useEffect(() => {
    if (!open) {
      setConfirmingId(null);
      return undefined;
    }
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleConfirmUnlock = async (guide) => {
    setUnlockingId(guide.id);
    try {
      const res = await academyApi.unlockHelpResource(guide.id);
      const data = res.data?.data;
      toast.success(res.data?.message || "Guide de débogage débloqué !");
      setConfirmingId(null);
      if (onUnlocked && data) {
        onUnlocked(data);
      }
    } catch (err) {
      const msg =
        err.response?.data?.errors?.xp?.[0] ||
        err.response?.data?.message ||
        "Impossible de débloquer ce guide.";
      toast.error(msg);
    } finally {
      setUnlockingId(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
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
            className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-card shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-rose-500/10 px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-sm">
                  <Bug className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    <Sparkles className="h-3 w-3" />
                    Centre de Débogage · Séance #{orderIndex}
                  </div>
                  <h3 className="truncate text-sm font-extrabold">{sessionTitle}</h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 text-xs font-black text-amber-800 dark:text-amber-200">
                  <Trophy className="h-3.5 w-3.5 text-amber-500" />
                  {studentXp} XP
                </span>
                <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Fermer">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="rounded-2xl border border-border/80 bg-muted/35 p-3.5 text-xs text-muted-foreground leading-relaxed">
                Échange quelques points XP pour débloquer des guides de débogage ciblés (comprendre une erreur, corriger un bug) sans jamais gâcher le plaisir de trouver toi-même !
              </div>

              {guides.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
                  Aucun guide de débogage n’a encore été ajouté pour cette séance.
                </div>
              ) : (
                guides.map((g) => {
                  const unlocked = Boolean(g.is_unlocked);
                  const canAfford = studentXp >= Number(g.xp_cost || 0);
                  const isConfirming = confirmingId === g.id;
                  const isBusy = unlockingId === g.id;

                  return (
                    <div
                      key={g.id}
                      className={`rounded-2xl border p-4 transition-all ${
                        unlocked
                          ? "border-emerald-300/80 bg-emerald-50/30 dark:border-emerald-800/70 dark:bg-emerald-950/15"
                          : "border-border bg-background"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                              unlocked
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                            }`}
                          >
                            {unlocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-foreground">{g.title}</h4>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {unlocked ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="h-3 w-3" /> Débloqué · Consultable à volonté
                                </span>
                              ) : (
                                <span>Guide de débogage · Coût : {g.xp_cost} XP</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {!unlocked && !isConfirming && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={!canAfford || isBusy}
                            onClick={() => setConfirmingId(g.id)}
                            className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold disabled:opacity-50"
                          >
                            <Lock className="mr-1.5 h-3.5 w-3.5" />
                            Débloquer (-{g.xp_cost} XP)
                          </Button>
                        )}
                      </div>

                      {!unlocked && !canAfford && (
                        <p className="mt-2.5 rounded-xl bg-muted/60 px-3 py-2 text-[11px] font-medium text-muted-foreground">
                          XP insuffisants ({studentXp}/{g.xp_cost} XP). Résous l’énigme ou une quête pour gagner des XP !
                        </p>
                      )}

                      {/* Mini inline confirmation before spending XP */}
                      {!unlocked && isConfirming && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50/90 p-3 text-xs dark:border-amber-700 dark:bg-amber-950/45">
                          <span className="font-semibold text-amber-950 dark:text-amber-200">
                            Confirmer le déblocage pour <strong>-{g.xp_cost} XP</strong> ?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 text-xs"
                              disabled={isBusy}
                              onClick={() => setConfirmingId(null)}
                            >
                              Annuler
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleConfirmUnlock(g)}
                              className="h-7 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                `Oui, dépenser ${g.xp_cost} XP`
                              )}
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Unlocked Markdown Content (VS Code Dark+ code blocks) */}
                      {unlocked && g.content && (
                        <div className="mt-3 border-t border-border/60 pt-3">
                          <SimpleMarkdownBlock content={g.content} />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-muted/30 px-5 py-3 text-[11px] text-muted-foreground">
              <span>Ta Fiche Mémo de cours reste toujours 100 % gratuite.</span>
              <Button type="button" size="sm" variant="outline" onClick={onClose}>
                Fermer (Échap)
              </Button>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
