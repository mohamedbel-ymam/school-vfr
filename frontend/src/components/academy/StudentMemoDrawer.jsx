import React, { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BookOpen, Sparkles, X } from "lucide-react";
import { Button } from "../ui/button";
import SimpleMarkdownBlock from "./SimpleMarkdownBlock";

/**
 * Floating quick-access button + smooth slide-over Drawer for the Session's Student Memo.
 * Keeps the quest workspace clean while making the cheat sheet reachable in 1 click from anywhere.
 */
export default function StudentMemoDrawer({ open, onOpen, onClose, sessionTitle, orderIndex, content }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!content) return null;

  return (
    <>
      {/* Floating quick-access pill (bottom-right) */}
      {!open && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: 16, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.97 }}
          onClick={onOpen}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-2xl border border-sky-400/40 bg-gradient-to-r from-sky-600 to-indigo-600 px-4 py-3 text-xs sm:text-sm font-bold text-white shadow-xl shadow-indigo-900/25 hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-sky-400"
        >
          <BookOpen className="h-4 w-4" />
          <span>Fiche Mémo</span>
          <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[10px] font-semibold">
            1 clic
          </span>
        </motion.button>
      )}

      {/* Slide-over Drawer */}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onClose}
              className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            />

            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 300 }}
              className="relative z-10 flex h-full w-full max-w-xl flex-col border-l border-border bg-card shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-border bg-gradient-to-r from-sky-500/10 to-indigo-500/10 px-5 py-4">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-600 text-white shadow-sm">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                      <Sparkles className="h-3 w-3" />
                      Fiche Mémo Synthétique · Séance #{orderIndex}
                    </div>
                    <h3 className="truncate text-sm font-bold">{sessionTitle}</h3>
                  </div>
                </div>

                <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Fermer la fiche mémo">
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                <SimpleMarkdownBlock content={content} />
              </div>

              <div className="flex items-center justify-between border-t border-border bg-muted/30 px-5 py-3 text-[11px] text-muted-foreground">
                <span>Astuce : utilise le bouton « Copier » sur chaque bloc de code.</span>
                <Button type="button" size="sm" variant="outline" onClick={onClose}>
                  Fermer (Échap)
                </Button>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
