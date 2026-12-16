import React from "react";
import { AlertTriangle, Star, Trash2, EyeOff, RotateCcw } from "lucide-react";
import StudentMatchSelect from "../StudentMatchSelect";
import { Button } from "../../ui/button";

export default function EvaluationsReviewTable({
  rows,
  roster,
  duplicateIds,
  onlyUncertain,
  onUpdateRow,
  onRemoveRow,
}) {
  const isStarsInvalid = (row) => {
    if (row.skip) return false;
    const s = Number(row.stars);
    return !Number.isInteger(s) || s < 1 || s > 5;
  };

  const visibleRows = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => {
      if (!onlyUncertain) return true;
      const isDup = row.matched_student_id && duplicateIds.has(Number(row.matched_student_id));
      return (
        !row.matched_student_id ||
        row.match_confidence !== "high" ||
        row.row_uncertain ||
        isDup ||
        isStarsInvalid(row)
      );
    });

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-muted/60 text-muted-foreground">
          <tr>
            <th className="p-2.5 font-semibold border-b border-border min-w-[230px]">Élève</th>
            <th className="p-2.5 font-semibold border-b border-border w-44">Étoiles (1 à 5)</th>
            <th className="p-2.5 font-semibold border-b border-border min-w-[240px]">
              Appréciation (visible élève & parent)
            </th>
            <th className="p-2.5 font-semibold border-b border-border text-right w-20">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-border">
          {visibleRows.length === 0 ? (
            <tr>
              <td colSpan={4} className="p-6 text-center text-muted-foreground">
                Aucune ligne à afficher avec le filtre actuel.
              </td>
            </tr>
          ) : (
            visibleRows.map(({ row, index }) => {
              const invalidStars = isStarsInvalid(row);
              const isDup =
                !row.skip &&
                row.matched_student_id &&
                duplicateIds.has(Number(row.matched_student_id));
              const isRed = !row.skip && (!row.matched_student_id || invalidStars);
              const isAmber =
                !row.skip &&
                !isRed &&
                (isDup || row.match_confidence === "medium" || row.row_uncertain);

              const rowBg = row.skip
                ? "bg-muted/40 opacity-55"
                : isRed
                ? "bg-red-50/70 dark:bg-red-950/20"
                : isAmber
                ? "bg-amber-50/60 dark:bg-amber-950/20"
                : "";

              const currentStars = Number(row.stars) || 0;

              return (
                <tr key={row._key || index} className={rowBg}>
                  <td className="p-2.5 align-top">
                    <StudentMatchSelect
                      row={row}
                      roster={roster}
                      isDuplicate={Boolean(isDup)}
                      onChangeStudent={(studentId) =>
                        onUpdateRow(index, {
                          matched_student_id: studentId,
                          match_confidence: studentId ? "high" : "low",
                          match_score: studentId ? 100 : 0,
                        })
                      }
                    />
                  </td>

                  <td className="p-2.5 align-top space-y-1.5">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          disabled={Boolean(row.skip)}
                          onClick={() => onUpdateRow(index, { stars: n, row_uncertain: false })}
                          className="p-0.5 transition-transform hover:scale-110"
                          title={`${n} étoile(s)`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              n <= currentStars
                                ? "fill-amber-400 text-amber-500"
                                : "text-muted-foreground/40"
                            }`}
                          />
                        </button>
                      ))}
                      <span className="ml-1.5 text-xs font-bold text-foreground">
                        {currentStars > 0 ? `${currentStars}/5` : "—"}
                      </span>
                    </div>

                    {row.raw_rating && (
                      <div className="text-[10px] text-muted-foreground">
                        Lu : <span className="font-mono">{row.raw_rating}</span>
                      </div>
                    )}
                    {row.reason && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>{row.reason}</span>
                      </div>
                    )}
                  </td>

                  <td className="p-2.5 align-top space-y-1.5">
                    <textarea
                      rows={2}
                      disabled={Boolean(row.skip)}
                      value={row.comment ?? ""}
                      onChange={(e) => onUpdateRow(index, { comment: e.target.value })}
                      placeholder="Appréciation du professeur (affichée à l'élève et au parent)..."
                      className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    {Array.isArray(row.criteria) && row.criteria.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {row.criteria.map((c, ci) => (
                          <span
                            key={ci}
                            className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground"
                          >
                            {c.label} : <strong>{c.value}</strong>
                          </span>
                        ))}
                      </div>
                    )}
                  </td>

                  <td className="p-2.5 align-top text-right">
                    <div className="inline-flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        title={row.skip ? "Réactiver la ligne" : "Ignorer cette ligne"}
                        onClick={() => onUpdateRow(index, { skip: !row.skip })}
                      >
                        {row.skip ? <RotateCcw className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-600 hover:text-red-700"
                        title="Supprimer la ligne"
                        onClick={() => onRemoveRow(index)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
