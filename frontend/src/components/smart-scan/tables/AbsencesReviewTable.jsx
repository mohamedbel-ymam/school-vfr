import React from "react";
import { AlertTriangle, Trash2, EyeOff, RotateCcw } from "lucide-react";
import StudentMatchSelect from "../StudentMatchSelect";
import { Button } from "../../ui/button";

const STATUS_META = {
  present: {
    label: "Présent",
    short: "P",
    cls: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
  },
  absent: {
    label: "Absent",
    short: "A",
    cls: "bg-red-100 text-red-800 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
  },
  retard: {
    label: "Retard",
    short: "R",
    cls: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
  },
  absence_justifiee: {
    label: "Justifié",
    short: "J",
    cls: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
  },
  not_marked: {
    label: "Non marqué",
    short: "—",
    cls: "bg-muted text-muted-foreground border-border",
  },
};

const CYCLE_ORDER = ["present", "absent", "retard", "absence_justifiee", "not_marked"];

export default function AbsencesReviewTable({
  rows,
  columns,
  columnSessionMap,
  sessions,
  roster,
  duplicateIds,
  onlyUncertain,
  onChangeColumnSession,
  onUpdateRow,
  onRemoveRow,
}) {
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
        (row.entries || []).some((e) => e.uncertain)
      );
    });

  const cycleCell = (rowIndex, colIndex) => {
    const row = rows[rowIndex];
    const entries = [...(row.entries || [])];
    const existingIdx = entries.findIndex((e) => Number(e.column_index) === Number(colIndex));

    if (existingIdx >= 0) {
      const curr = entries[existingIdx].status || "not_marked";
      const next = CYCLE_ORDER[(CYCLE_ORDER.indexOf(curr) + 1) % CYCLE_ORDER.length];
      entries[existingIdx] = { ...entries[existingIdx], status: next, uncertain: false };
    } else {
      entries.push({
        column_index: colIndex,
        status: "absent",
        uncertain: false,
      });
    }

    onUpdateRow(rowIndex, {
      entries,
      row_uncertain: entries.some((e) => e.uncertain),
    });
  };

  const sessionKey = (s, idx) => (s.id ? `id:${s.id}` : `virtual:${idx}`);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <span>Cliquez sur une cellule pour alterner :</span>
        {CYCLE_ORDER.map((st) => (
          <span key={st} className={`rounded border px-1.5 py-0.5 font-semibold ${STATUS_META[st].cls}`}>
            {STATUS_META[st].short} = {STATUS_META[st].label}
          </span>
        ))}
      </div>

      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="bg-muted/60 text-muted-foreground">
            <tr>
              <th className="p-2.5 font-semibold border-b border-border min-w-[230px]">Élève</th>
              {columns.map((col) => {
                const selectedKey = columnSessionMap[col.column_index] || "";
                return (
                  <th key={col.column_index} className="p-2 font-semibold border-b border-border min-w-[140px]">
                    <div className="text-[11px] font-semibold text-foreground truncate" title={col.label}>
                      {col.label}
                    </div>
                    <select
                      value={selectedKey}
                      onChange={(e) => onChangeColumnSession(col.column_index, e.target.value)}
                      className={`mt-1 w-full rounded border px-1.5 py-1 text-[10px] bg-background ${
                        !selectedKey ? "border-amber-400" : "border-input"
                      }`}
                    >
                      <option value="">-- Ignorer colonne --</option>
                      {sessions.map((s, idx) => (
                        <option key={sessionKey(s, idx)} value={sessionKey(s, idx)}>
                          {s.date} {s.start_time} · {s.subject_name}
                        </option>
                      ))}
                    </select>
                  </th>
                );
              })}
              <th className="p-2.5 font-semibold border-b border-border text-right w-20">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 2} className="p-6 text-center text-muted-foreground">
                  Aucune ligne à afficher avec le filtre actuel.
                </td>
              </tr>
            ) : (
              visibleRows.map(({ row, index }) => {
                const isDup =
                  !row.skip &&
                  row.matched_student_id &&
                  duplicateIds.has(Number(row.matched_student_id));
                const isRed = !row.skip && !row.matched_student_id;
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

                    {columns.map((col) => {
                      const entry = (row.entries || []).find(
                        (e) => Number(e.column_index) === Number(col.column_index)
                      );
                      const status = entry?.status || "not_marked";
                      const meta = STATUS_META[status] || STATUS_META.not_marked;
                      const cellUncertain = Boolean(entry?.uncertain);

                      return (
                        <td key={col.column_index} className="p-2 align-top">
                          <button
                            type="button"
                            disabled={Boolean(row.skip)}
                            onClick={() => cycleCell(index, col.column_index)}
                            className={`w-full rounded-lg border px-2 py-1.5 text-center font-semibold transition hover:opacity-90 ${meta.cls} ${
                              cellUncertain ? "ring-2 ring-amber-400 ring-offset-1" : ""
                            }`}
                            title={
                              entry?.note ||
                              (entry?.raw_mark ? `Symbole lu : ${entry.raw_mark}` : "Cliquez pour modifier")
                            }
                          >
                            <div className="flex items-center justify-center gap-1">
                              <span>{meta.label}</span>
                              {cellUncertain && <AlertTriangle className="h-3 w-3 text-amber-600" />}
                            </div>
                            {entry?.raw_mark && (
                              <div className="text-[10px] font-normal opacity-75">
                                lu : {entry.raw_mark}
                              </div>
                            )}
                          </button>
                        </td>
                      );
                    })}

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
    </div>
  );
}
