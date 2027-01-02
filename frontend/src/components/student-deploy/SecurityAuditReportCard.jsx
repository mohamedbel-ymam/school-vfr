import React from "react";
import {
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Server,
  Copy,
  CheckCircle2,
  ListChecks,
  FileWarning,
  Wrench,
} from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";

export function SecurityVerdictBadge({ status, score }) {
  if (!status) {
    return (
      <Badge variant="outline" className="text-[10px] text-muted-foreground">
        Sécurité : non auditée
      </Badge>
    );
  }

  const map = {
    safe: {
      label: `Serveur sûr (${score ?? 100}/100)`,
      cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
      Icon: ShieldCheck,
    },
    caution: {
      label: `Prudence (${score ?? 70}/100)`,
      cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
      Icon: AlertTriangle,
    },
    danger: {
      label: `DANGER SERVEUR (${score ?? 25}/100)`,
      cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/40 font-bold",
      Icon: ShieldAlert,
    },
  };

  const cfg = map[status] || map.caution;
  const Icon = cfg.Icon;

  return (
    <Badge variant="outline" className={`text-[10px] gap-1 ${cfg.cls}`}>
      <Icon className="h-3 w-3" />
      {cfg.label}
    </Badge>
  );
}

export default function SecurityAuditReportCard({ report, onCopyGuidance }) {
  if (!report) return null;

  const status = report.security_status || "caution";
  const wrapperCls =
    status === "safe"
      ? "border-emerald-500/40 bg-emerald-500/5"
      : status === "danger"
      ? "border-rose-500/50 bg-rose-500/10"
      : "border-amber-500/40 bg-amber-500/5";

  const infraChecks = Array.isArray(report.infra_checks) ? report.infra_checks : [];
  const pillars = Array.isArray(report.pillars) ? report.pillars : [];
  const findings = Array.isArray(report.findings) ? report.findings : [];
  const checklist = Array.isArray(report.next_deploy_checklist) ? report.next_deploy_checklist : [];

  return (
    <div className={`rounded-2xl border p-4 space-y-4 ${wrapperCls}`}>
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold">
              <Server className="h-4 w-4 text-rose-500" />
              Audit Sécurité Serveur, Nginx &amp; Docker
            </span>
            <SecurityVerdictBadge status={status} score={report.security_score} />
            <Badge variant="secondary" className="text-[10px] font-mono">
              {report.ai_used ? `IA Sécurité : ${report.ai_model}` : "Scanner déterministe local"}
            </Badge>
          </div>
          <p className="text-xs text-foreground leading-relaxed">{report.summary_teacher}</p>
        </div>

        {onCopyGuidance && report.teacher_guidance_message && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-8 rounded-xl text-xs gap-1.5 shrink-0 border-indigo-500/40 bg-background hover:bg-indigo-500/10"
            onClick={() => onCopyGuidance(report.teacher_guidance_message)}
          >
            <Copy className="h-3.5 w-3.5" />
            Copier le guide d&apos;étapes → remarque élève
          </Button>
        )}
      </div>

      {/* 1. Real VPS / Nginx / Docker Isolation Checks */}
      {infraChecks.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            1. Vérifications d&apos;isolation Serveur / Nginx / Docker
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {infraChecks.map((c, idx) => (
              <div
                key={c.id || idx}
                className="rounded-xl border border-border/70 bg-background/85 px-3 py-2 flex items-start gap-2 text-xs"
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
        </div>
      )}

      {/* 2. 5 Security Pillars */}
      {pillars.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
            2. Bilan sur les 5 axes de risque serveur
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {pillars.map((p, idx) => (
              <div
                key={p.key || idx}
                className="rounded-xl border border-border/70 bg-background/85 px-3 py-2 space-y-0.5 text-xs"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-semibold text-foreground truncate">{p.label}</span>
                  <span
                    className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-md ${
                      p.status === "pass"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : p.status === "warn"
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                    }`}
                  >
                    {p.status === "pass" ? "OK" : p.status === "warn" ? "Vigilance" : "Risque"}
                  </span>
                </div>
                <div className="text-[11px] text-muted-foreground">{p.detail}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. Explicit Problems + Server Impact + Step-by-Step Student Guidance */}
      {findings.length > 0 ? (
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <FileWarning className="h-3.5 w-3.5 text-rose-500" />
            3. Problèmes détectés &amp; étapes exactes pour guider l&apos;élève ({findings.length})
          </div>
          <div className="space-y-2.5">
            {findings.map((f, idx) => {
              const cardCls =
                f.severity === "danger"
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-950 dark:text-rose-100"
                  : f.severity === "caution"
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-100"
                  : "border-sky-500/30 bg-sky-500/10 text-sky-950 dark:text-sky-100";

              return (
                <div key={idx} className={`rounded-xl border p-3 text-xs space-y-2 ${cardCls}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="outline" className="text-[10px] font-mono bg-background/70">
                        {f.file}
                        {f.line ? ` : ligne ${f.line}` : ""}
                      </Badge>
                      <span className="font-bold">{f.category}</span>
                    </div>
                    <Badge variant="secondary" className="text-[10px]">
                      {f.source === "gemini_appsec" ? "Détecté par IA AppSec" : "Détecté par Scanner local"}
                    </Badge>
                  </div>

                  <div className="space-y-1">
                    <div>
                      <strong>Problème exact :</strong> {f.what_happened}
                    </div>
                    {f.server_impact && (
                      <div className="opacity-95">
                        <strong>Impact serveur / Nginx / Docker :</strong> {f.server_impact}
                      </div>
                    )}
                  </div>

                  {Array.isArray(f.student_steps) && f.student_steps.length > 0 && (
                    <div className="rounded-lg bg-background/75 border border-border/60 p-2.5 space-y-1 text-foreground">
                      <div className="text-[11px] font-bold flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                        <Wrench className="h-3 w-3" />
                        Comment guider l&apos;élève pour le prochain déploiement :
                      </div>
                      <ol className="list-decimal pl-4 space-y-0.5 text-[11px]">
                        {f.student_steps.map((step, sIdx) => (
                          <li key={sIdx}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Aucune faille de sécurité ni menace pour le serveur détectée dans les fichiers soumis.</span>
        </div>
      )}

      {/* 4. Next Deploy Checklist */}
      {checklist.length > 0 && (
        <div className="rounded-xl border border-border/70 bg-background/85 p-3 space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
            <ListChecks className="h-3.5 w-3.5" />
            Checklist de vérification pour le prochain déploiement de l&apos;élève
          </div>
          <ol className="list-decimal pl-4 space-y-1 text-xs text-foreground">
            {checklist.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
