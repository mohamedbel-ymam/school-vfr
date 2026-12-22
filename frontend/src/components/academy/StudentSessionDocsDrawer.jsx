import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookMarked,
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
 * Student Slide-Over Drawer for Paid Targeted Session Documentation (`session_doc`).
 * Displays syntax & usage cards matching the session's quests (e.g. HTML <a> tag, Python loops...).
 * NOT free: students spend XP from their balance to unlock each card (F12-safe on backend).
 */
export default function StudentSessionDocsDrawer({
  open,
  onClose,
  sessionTitle,
  orderIndex,
  docs = [],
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

  const handleConfirmUnlock = async (doc) => {
    setUnlockingId(doc.id);
    try {
      const res = await academyApi.unlockHelpResource(doc.id);
      const data = res.data?.data;
      toast.success(res.data?.message || "Documentation débloquée !");
      setConfirmingId(null);
      if (onUnlocked && data) {
        onUnlocked(data);
      }
    } catch (err) {
      const msg =
        err.response?.data?.errors?.xp?.[0] ||
        err.response?.data?.message ||
        "Impossible de débloquer cette documentation.";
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
            <div className="flex items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-indigo-500/15 via-sky-500/10 to-cyan-500/10 px-5 py-4">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-600 text-white shadow-sm">
                  <BookMarked className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    <Sparkles className="h-3 w-3" />
                    Documentation ciblée · Séance #{orderIndex}
                  </div>
                  <h3 className="truncate text-sm font-extrabold">{sessionTitle}</h3>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-black ${
                    studentXp < 0
                      ? "border-red-400/60 bg-red-500/15 text-red-700 dark:text-red-300"
                      : "border-amber-400/50 bg-amber-500/15 text-amber-800 dark:text-amber-200"
                  }`}
                >
                  <Trophy className="h-3.5 w-3.5" />
                  {studentXp} XP
                </span>
                <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Fermer">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="rounded-2xl border border-indigo-200/70 bg-indigo-50/50 p-3.5 text-xs text-indigo-950 leading-relaxed dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
                Ces fiches montrent exactement <strong>comment écrire les balises, propriétés et fonctions</strong> utiles pour tes quêtes du jour (avec leurs cas d&apos;utilisation). Chaque fiche se débloque avec ton crédit XP et reste ensuite consultable à vie !
              </div>

              {docs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border p-10 text-center text-xs text-muted-foreground">
                  Aucune fiche de documentation ciblée n&apos;est encore disponible pour cette séance.
                </div>
              ) : (
                docs.map((doc) => {
                  const unlocked = Boolean(doc.is_unlocked);
                  const cost = Number(doc.xp_cost || 0);
                  const canAfford = studentXp >= cost;
                  const isConfirming = confirmingId === doc.id;
                  const isBusy = unlockingId === doc.id;

                  return (
                    <div
                      key={doc.id}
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
                                : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                            }`}
                          >
                            {unlocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                          </span>
                          <div className="min-w-0">
                            <h4 className="text-sm font-bold text-foreground">{doc.title}</h4>
                            <div className="mt-0.5 text-[11px] text-muted-foreground">
                              {unlocked ? (
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="h-3 w-3" /> Débloquée · Consultable à volonté
                                </span>
                              ) : (
                                <span>Documentation syntaxe & usages · Coût : {cost} XP</span>
                              )}
                            </div>
                          </div>
                        </div>

                        {!unlocked && !isConfirming && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={!canAfford || isBusy}
                            onClick={() => setConfirmingId(doc.id)}
                            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold disabled:opacity-50"
                          >
                            <Lock className="mr-1.5 h-3.5 w-3.5" />
                            Débloquer (-{cost} XP)
                          </Button>
                        )}
                      </div>

                      {!unlocked && !canAfford && (
                        <p className="mt-2.5 rounded-xl bg-muted/60 px-3 py-2 text-[11px] font-medium text-muted-foreground">
                          {studentXp < 0
                            ? `Ton solde XP est négatif (${studentXp} XP). Valide des quêtes pour repasser au-dessus de ${cost} XP !`
                            : `XP insuffisants (${studentXp}/${cost} XP). Résous l'énigme ou une quête pour gagner des XP !`}
                        </p>
                      )}

                      {/* Mini inline confirmation before spending XP */}
                      {!unlocked && isConfirming && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-300 bg-indigo-50/90 p-3 text-xs dark:border-indigo-700 dark:bg-indigo-950/45">
                          <span className="font-semibold text-indigo-950 dark:text-indigo-200">
                            Dépenser <strong>{cost} XP</strong> pour ouvrir cette documentation ?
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
                              onClick={() => handleConfirmUnlock(doc)}
                              className="h-7 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                `Oui, dépenser ${cost} XP`
                              )}
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Unlocked Markdown Content (VS Code Dark+ code blocks) */}
                      {unlocked && doc.content && (
                        <div className="mt-3 border-t border-border/60 pt-3">
                          <SimpleMarkdownBlock content={doc.content} />
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-muted/30 px-5 py-3 text-[11px] text-muted-foreground">
              <span>Astuce : chaque fiche débloquée reste ouverte aussi dans l&apos;Espace Informatique.</span>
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
