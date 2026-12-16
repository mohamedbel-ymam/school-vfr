import React from "react";
import { AlertTriangle, Trash2, EyeOff, RotateCcw } from "lucide-react";
import StudentMatchSelect from "../StudentMatchSelect";
import { Button } from "../../ui/button";

export default function GradesReviewTable({
  rows,
  maxScore,
  roster,
  duplicateIds,
  onlyUncertain,
  onUpdateRow,
  onRemoveRow,
}) {
  const effectiveMax = Number(maxScore) > 0 ? Number(maxScore) : 20;

  const isScoreInvalid = (row) => {
    if (row.skip || row.is_absent) return false;
    if (row.score === "" || row.score === null || row.score === undefined) return true;
    const n = Number(row.score);
    return Number.isNaN(n) || n < 0 || n > effectiveMax;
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
        isScoreInvalid(row)
      );
    });

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full border-collapse text-left text-xs">
        <thead className="bg-muted/60 text-muted-foreground">
          <tr>
            <th className="p-2.5 font-semibold border-b border-border min-w-[230px]">Élève</th>
            <th className="p-2.5 font-semibold border-b border-border w-36">Note (/ {effectiveMax})</th>
            <th className="p-2.5 font-semibold border-b border-border w-20 text-center">Abs.</th>
            <th className="p-2.5 font-semibold border-b border-border min-w-[180px]">Commentaire</th>
            <th className="p-2.5 font-semibold border-b border-border text-right w-20">Actions</th>
          </tr>
        </thead>

        <tbody className="divide-y divide-border">
          {visibleRows.length === 0 ? (
            <tr>
              <td colSpan={5} className="p-6 text-center text-muted-foreground">
                Aucune ligne à afficher avec le filtre actuel.
              </td>
            </tr>
          ) : (
            visibleRows.map(({ row, index }) => {
              const invalidScore = isScoreInvalid(row);
              const isDup =
                !row.skip &&
                row.matched_student_id &&
                duplicateIds.has(Number(row.matched_student_id));
              const isRed = !row.skip && (!row.matched_student_id || invalidScore);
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

                  <td className="p-2.5 align-top space-y-1">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        step="0.25"
                        min="0"
                        max={effectiveMax}
                        disabled={Boolean(row.skip || row.is_absent)}
                        value={row.score ?? ""}
                        onChange={(e) =>
                          onUpdateRow(index, {
                            score: e.target.value === "" ? "" : e.target.value,
                            row_uncertain: false,
                          })
                        }
                        placeholder="0.00"
                        className={`w-24 rounded-lg border px-2 py-1.5 text-sm font-semibold bg-background focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                          invalidScore
                            ? "border-red-400 ring-1 ring-red-300/60"
                            : row.row_uncertain
                            ? "border-amber-400 ring-1 ring-amber-300/60"
                            : "border-input"
                        }`}
                      />
                      <span className="text-[11px] text-muted-foreground">/ {effectiveMax}</span>
                    </div>

                    {row.raw_score && (
                      <div className="text-[10px] text-muted-foreground">
                        Lu : <span className="font-mono">{row.raw_score}</span>
                      </div>
                    )}
                    {row.reason && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3 w-3 shrink-0" />
                        <span>{row.reason}</span>
                      </div>
                    )}
                  </td>

                  <td className="p-2.5 align-top text-center">
                    <input
                      type="checkbox"
                      disabled={Boolean(row.skip)}
                      checked={Boolean(row.is_absent)}
                      onChange={(e) =>
                        onUpdateRow(index, {
                          is_absent: e.target.checked,
                          score: e.target.checked ? "" : row.score,
                          row_uncertain: false,
                        })
                      }
                      className="mt-2 h-4 w-4 rounded border-input accent-indigo-600"
                      title="Cocher si l'élève était absent à l'examen (ne sera pas enregistré dans grades)"
                    />
                  </td>

                  <td className="p-2.5 align-top">
                    <input
                      type="text"
                      disabled={Boolean(row.skip)}
                      value={row.comment ?? ""}
                      onChange={(e) => onUpdateRow(index, { comment: e.target.value })}
                      placeholder="Remarque optionnelle..."
                      className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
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
