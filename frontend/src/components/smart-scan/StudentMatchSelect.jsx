import React from "react";
import { AlertTriangle, CheckCircle2, XCircle, Copy } from "lucide-react";

/**
 * Inline editable student selector showing:
 * - Confidence badge (high = green, medium = orange, low = red)
 * - Exact raw name read on paper
 * - Top 3 AI fuzzy suggestions followed by the complete class roster
 */
export default function StudentMatchSelect({
  row,
  roster,
  isDuplicate = false,
  onChangeStudent,
}) {
  const confidence = row.match_confidence || "low";
  const matchedId = row.matched_student_id ? String(row.matched_student_id) : "";
  const candidates = Array.isArray(row.candidates) ? row.candidates : [];
  const candidateIds = new Set(candidates.map((c) => Number(c.id)));

  const otherStudents = roster.filter((s) => !candidateIds.has(Number(s.id)));

  const badge = (() => {
    if (!matchedId) {
      return {
        label: "Non reconnu",
        cls: "bg-red-100 text-red-700 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
        Icon: XCircle,
      };
    }
    if (isDuplicate) {
      return {
        label: "Doublon élève",
        cls: "bg-orange-100 text-orange-800 border-orange-300 dark:bg-orange-950/60 dark:text-orange-300 dark:border-orange-800",
        Icon: Copy,
      };
    }
    if (confidence === "high") {
      return {
        label: `Sûr (${row.match_score ?? 100}%)`,
        cls: "bg-emerald-100 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
        Icon: CheckCircle2,
      };
    }
    if (confidence === "medium") {
      return {
        label: `À vérifier (${row.match_score ?? 0}%)`,
        cls: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
        Icon: AlertTriangle,
      };
    }
    return {
      label: `Faible (${row.match_score ?? 0}%)`,
      cls: "bg-red-100 text-red-700 border-red-300 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800",
      Icon: XCircle,
    };
  })();

  const BadgeIcon = badge.Icon;

  return (
    <div className="space-y-1 min-w-[210px]">
      <select
        value={matchedId}
        onChange={(e) => {
          const val = e.target.value ? Number(e.target.value) : null;
          onChangeStudent(val);
        }}
        className={`w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium bg-background focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
          !matchedId
            ? "border-red-400 ring-1 ring-red-300/60"
            : isDuplicate || confidence === "medium"
            ? "border-amber-400 ring-1 ring-amber-300/60"
            : "border-input"
        }`}
      >
        <option value="">-- Sélectionner un élève --</option>
        {candidates.length > 0 && (
          <optgroup label="Suggestions IA (rapprochement flou)">
            {candidates.map((c) => (
              <option key={`cand-${c.id}`} value={String(c.id)}>
                {c.full_name} ({c.score}%)
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="Tous les élèves de la classe">
          {otherStudents.map((s) => (
            <option key={`st-${s.id}`} value={String(s.id)}>
              {s.full_name}
            </option>
          ))}
        </optgroup>
      </select>

      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${badge.cls}`}
        >
          <BadgeIcon className="h-3 w-3" />
          {badge.label}
        </span>
        {row.raw_name && (
          <span className="truncate max-w-[180px] text-[11px] text-muted-foreground" title={`Lu sur la feuille : ${row.raw_name}`}>
            Lu : « {row.raw_name} »
          </span>
        )}
      </div>
    </div>
  );
}
