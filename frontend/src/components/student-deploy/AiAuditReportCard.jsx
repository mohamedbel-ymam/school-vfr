import React from "react";
import {
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  Copy,
  Info,
} from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";

export function AiVerdictBadge({ verdict, score }) {
  if (!verdict) {
    return (
      <Badge variant="outline" className="text-[10px] text-muted-foreground">
        Non scanné
      </Badge>
    );
  }

  const map = {
    ready: {
      label: `Prêt (${score ?? 100}/100)`,
      cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
      Icon: CheckCircle2,
    },
    warning: {
      label: `À vérifier (${score ?? 70}/100)`,
      cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
      Icon: AlertTriangle,
    },
    blocked: {
      label: `Bloquant (${score ?? 30}/100)`,
      cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
      Icon: ShieldAlert,
    },
  };

  const cfg = map[verdict] || map.warning;
  const Icon = cfg.Icon;

  return (
    <Badge variant="outline" className={`text-[10px] gap-1 ${cfg.cls}`}>
      <Icon className="h-3 w-3" />
      {cfg.label}
    </Badge>
  );
}

export default function AiAuditReportCard({
  report,
  audience = "teacher", // "teacher" | "student"
  onCopyStudentFeedback,
}) {
  if (!report) return null;

  const verdictColor =
    report.verdict === "ready"
      ? "border-emerald-500/40 bg-emerald-500/5"
      : report.verdict === "blocked"
      ? "border-rose-500/40 bg-rose-500/5"
      : "border-amber-500/40 bg-amber-500/5";

  const securityBadge =
    report.security_status === "safe"
      ? { label: "Sécurité : OK", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30", Icon: ShieldCheck }
      : report.security_status === "danger"
      ? { label: "Sécurité : Alerte", cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30", Icon: ShieldAlert }
      : { label: "Sécurité : Prudence", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30", Icon: AlertTriangle };

  const SecIcon = securityBadge.Icon;
  const checks = Array.isArray(report.checks) ? report.checks : [];
  const issues = Array.isArray(report.issues) ? report.issues : [];

  return (
    <div className={`rounded-2xl border p-4 space-y-4 ${verdictColor}`}>
      {/* Header summary */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-bold">
              <Sparkles className="h-4 w-4 text-indigo-500" />
              Rapport d&apos;Audit Pré-Déploiement
            </span>
            <AiVerdictBadge verdict={report.verdict} score={report.score} />
            <Badge variant="outline" className={`text-[10px] gap-1 ${securityBadge.cls}`}>
              <SecIcon className="h-3 w-3" />
              {securityBadge.label}
            </Badge>
            <Badge variant="secondary" className="text-[10px] font-mono">
              {report.ai_used ? `IA : ${report.ai_model}` : "Tests techniques locaux"}
            </Badge>
          </div>

          <p className="text-xs text-foreground leading-relaxed">
            {audience === "teacher" ? report.summary_teacher : report.summary_student}
          </p>
        </div>

        {audience === "teacher" && onCopyStudentFeedback && report.summary_student && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-xl text-xs gap-1.5 shrink-0"
            onClick={() => onCopyStudentFeedback(report.summary_student)}
          >
            <Copy className="h-3.5 w-3.5" />
            Copier conseils → remarque élève
          </Button>
        )}
      </div>

      {/* Deterministic Checks Grid */}
      {checks.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {checks.map((c, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-border/70 bg-background/80 px-3 py-2 flex items-start gap-2 text-xs"
            >
              {c.status === "pass" ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : c.status === "warn" ? (
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="h-4 w-4 text-rose-500 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="font-semibold text-foreground">{c.label}</div>
                <div className="text-[11px] text-muted-foreground">{c.detail}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Detailed Issues */}
      {issues.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold text-muted-foreground">
            Points détectés ({issues.length})
          </div>
          <ul className="space-y-2">
            {issues.map((issue, idx) => {
              const cls =
                issue.severity === "error"
                  ? "border-rose-500/30 bg-rose-500/10 text-rose-900 dark:text-rose-100"
                  : issue.severity === "warning"
                  ? "border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-100"
                  : "border-sky-500/30 bg-sky-500/10 text-sky-900 dark:text-sky-100";
              const Icon =
                issue.severity === "error"
                  ? ShieldAlert
                  : issue.severity === "warning"
                  ? AlertTriangle
                  : Info;

              return (
                <li key={idx} className={`rounded-xl border p-2.5 text-xs space-y-1 ${cls}`}>
                  <div className="flex items-start gap-2">
                    <Icon className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <span className="font-mono font-bold mr-1.5">[{issue.file}]</span>
                      <span>{issue.message}</span>
                    </div>
                  </div>
                  {issue.fix && (
                    <div className="pl-5 text-[11px] opacity-90">
                      <strong>Correctif conseillé :</strong> {issue.fix}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
