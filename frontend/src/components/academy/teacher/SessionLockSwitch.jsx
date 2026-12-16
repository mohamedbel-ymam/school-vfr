import React from "react";
import { Lock, Unlock, Loader2 } from "lucide-react";

/**
 * Instant tactile toggle switch (🔒 Verrouillée / 🔓 Ouverte) with optimistic visual feedback.
 */
export default function SessionLockSwitch({
  unlocked,
  disabled = false,
  loading = false,
  onToggle,
  compact = false,
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={unlocked}
      disabled={disabled || loading}
      onClick={onToggle}
      className={`group inline-flex items-center gap-2.5 rounded-full border px-2.5 py-1.5 transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-50 ${
        unlocked
          ? "border-emerald-400/70 bg-emerald-500/15 text-emerald-800 hover:bg-emerald-500/20 dark:border-emerald-600/70 dark:text-emerald-200"
          : "border-border bg-muted/70 text-muted-foreground hover:bg-muted dark:border-slate-700"
      }`}
      title={unlocked ? "Cliquer pour verrouiller la séance" : "Cliquer pour déverrouiller la séance"}
    >
      {/* Switch track */}
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 ${
          unlocked ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
        }`}
      >
        <span
          className={`inline-flex h-4 w-4 transform items-center justify-center rounded-full bg-white shadow-sm transition-transform duration-200 ${
            unlocked ? "translate-x-4.5" : "translate-x-0.5"
          }`}
        >
          {loading ? (
            <Loader2 className="h-2.5 w-2.5 animate-spin text-indigo-600" />
          ) : unlocked ? (
            <Unlock className="h-2.5 w-2.5 text-emerald-600" />
          ) : (
            <Lock className="h-2.5 w-2.5 text-slate-500" />
          )}
        </span>
      </span>

      {!compact && (
        <span className="pr-1 text-xs font-bold tracking-tight">
          {unlocked ? "Ouverte" : "Verrouillée"}
        </span>
      )}
    </button>
  );
}
