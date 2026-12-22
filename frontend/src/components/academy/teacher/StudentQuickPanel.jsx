import React from "react";
import { Search, ShieldAlert, ShieldCheck, SlidersHorizontal, Trophy, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../ui/card";

/**
 * Evolutive "Gestion Individuelle" panel listing ONLY approved Informatique students
 * in the selected degree/group, with instant search and 1-click access to per-student overrides.
 */
export default function StudentQuickPanel({
  students,
  sessionsCount,
  search,
  onSearchChange,
  onSelectStudent,
}) {
  const restrictedCount = students.filter((s) => s.academy_restricted).length;

  return (
    <Card className="rounded-3xl border-border/80 shadow-sm overflow-hidden">
      <CardHeader className="pb-3 bg-muted/25 border-b border-border/60">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-sm sm:text-base font-extrabold flex items-center gap-2">
              <Users className="h-4 w-4 text-indigo-500" />
              Gestion Individuelle ({students.length})
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              Élèves inscrits et validés en informatique. Cliquez pour débloquer une séance bonus ou restreindre l’accès.
            </CardDescription>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="h-3 w-3" /> {students.length - restrictedCount} actif(s)
          </span>
          {restrictedCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-500/15 px-2.5 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
              <ShieldAlert className="h-3 w-3" /> {restrictedCount} restreint(s)
            </span>
          )}
        </div>

        <div className="relative mt-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Rechercher un élève par nom ou groupe..."
            className="w-full rounded-xl border border-input bg-background pl-9 pr-3 py-2 text-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
          />
        </div>
      </CardHeader>

      <CardContent className="p-3 space-y-2 max-h-[620px] overflow-y-auto">
        {students.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
            Aucun élève inscrit et validé dans l’espace informatique pour cette sélection.
          </div>
        ) : (
          students.map((st) => {
            const unlockedCount = Object.values(st.session_states || {}).filter((x) => x.unlocked).length;
            const overridesCount = Object.values(st.session_states || {}).filter(
              (x) => x.override !== null
            ).length;

            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStudent(st.id)}
                className={`group w-full rounded-2xl border p-3 text-left transition-all duration-150 hover:shadow-sm ${
                  st.academy_restricted
                    ? "border-red-300/80 bg-red-50/50 hover:border-red-400 dark:border-red-900 dark:bg-red-950/20"
                    : "border-border/80 bg-background hover:border-indigo-400/80 hover:bg-indigo-50/20 dark:hover:bg-indigo-950/20"
                }`}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs sm:text-sm font-bold text-foreground">
                        {st.full_name}
                      </span>
                      {st.academy_restricted && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-red-500/15 px-1.5 py-0.5 text-[10px] font-bold text-red-700 dark:text-red-300">
                          <ShieldAlert className="h-2.5 w-2.5" /> Restreint
                        </span>
                      )}
                    </div>

                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span>{st.group_name || st.degree_name || "Sans groupe"}</span>
                      <span>·</span>
                      <span className="font-medium text-foreground/80">
                        {unlockedCount}/{sessionsCount} ouvertes
                      </span>
                      {overridesCount > 0 && (
                        <span className="rounded bg-indigo-500/15 px-1.5 py-0.2 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                          {overridesCount} à la carte
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-black ${
                        Number(st.academy_xp_points) < 0
                          ? "bg-red-500/15 text-red-700 dark:text-red-300"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                      }`}
                    >
                      <Trophy className="h-3 w-3" /> {st.academy_xp_points}
                    </span>
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-muted/60 text-muted-foreground group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </CardContent>
    </Card>
  );
}
