import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Rocket,
  Globe,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  Ban,
  Trash2,
  ExternalLink,
  Clock,
  Code2,
  Loader2,
  RefreshCw,
  ArrowLeft,
  FileCode2,
  Server,
  Sparkles,
  Lock,
  Unlock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";
import StudentDeployApi from "../../services/api/StudentDeployApi";
import AiAuditReportCard, { AiVerdictBadge } from "./AiAuditReportCard";
import SecurityAuditReportCard, { SecurityVerdictBadge } from "./SecurityAuditReportCard";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Card, CardContent } from "../ui/card";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "../ui/dialog";

const STATUS_BADGE = {
  pending_review: {
    label: "En attente",
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  published: {
    label: "En ligne",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  rejected: {
    label: "À corriger",
    cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  suspended: {
    label: "Suspendu",
    cls: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  },
};

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Ko`;
  return `${(n / (1024 * 1024)).toFixed(2)} Mo`;
}

export default function TeacherStudentProjectsPage() {
  const { user } = useAuth();
  const isAdmin = ["admin", "superadmin"].includes(String(user?.role || "").toLowerCase());

  const [loading, setLoading] = useState(true);
  const [projects, setProjects] = useState([]);
  const [counts, setCounts] = useState({ total: 0, pending_review: 0, published: 0, rejected: 0, suspended: 0 });
  const [domain, setDomain] = useState("takwa-projets.com");
  const [deployEnabled, setDeployEnabled] = useState(true);
  const [togglingLock, setTogglingLock] = useState(false);

  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");

  // Review / Preview Modal
  const [activeProject, setActiveProject] = useState(null);
  const [reviewTab, setReviewTab] = useState("preview"); // preview | code
  const [selectedFile, setSelectedFile] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [acting, setActing] = useState(false);
  const [scanningAi, setScanningAi] = useState(false);
  const [scanningSecurity, setScanningSecurity] = useState(false);
  const [overrideDangerConfirmed, setOverrideDangerConfirmed] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    try {
      const res = await StudentDeployApi.listAll({
        status: statusFilter,
        project_type: typeFilter,
        ...(search.trim() ? { q: search.trim() } : {}),
      });
      setProjects(res?.data?.data || []);
      if (res?.data?.counts) setCounts(res.data.counts);
      if (res?.data?.domain) setDomain(res.data.domain);
      if (typeof res?.data?.deploy_enabled === "boolean") {
        setDeployEnabled(res.data.deploy_enabled);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de charger les projets étudiants.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, typeFilter, search]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const openReviewModal = async (proj) => {
    setActiveProject(proj);
    setOverrideDangerConfirmed(false);
    setFeedback(proj.review_feedback || "");
    const defaultTab = proj.project_type === "static_web" ? "preview" : "code";
    setReviewTab(defaultTab);

    const entry = proj.entry_file || (proj.project_type === "python_flask" ? "app.py" : "index.html");
    setSelectedFile(entry);
    await loadFileContent(proj.id, entry);
  };

  const loadFileContent = async (deploymentId, path) => {
    setSelectedFile(path);
    setLoadingFile(true);
    try {
      const res = await StudentDeployApi.readProjectFile(deploymentId, path);
      setFileContent(res?.data?.content ?? "");
    } catch {
      setFileContent("// Aperçu texte indisponible (fichier binaire ou trop volumineux).");
    } finally {
      setLoadingFile(false);
    }
  };

  const handleToggleLock = async () => {
    setTogglingLock(true);
    try {
      const next = !deployEnabled;
      const res = await StudentDeployApi.toggleStudentAccess(next);
      setDeployEnabled(res?.data?.deploy_enabled ?? next);
      toast.success(
        res?.data?.message ||
          (next ? "Projets Web Élèves déverrouillés." : "Projets Web Élèves verrouillés.")
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de modifier le verrouillage.");
    } finally {
      setTogglingLock(false);
    }
  };

  const handleAiScan = async (proj) => {
    setScanningAi(true);
    try {
      const res = await StudentDeployApi.aiScan(proj.id);
      const updated = res?.data?.data;
      if (updated) {
        setActiveProject(updated);
        setProjects((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      }
      toast.success(res?.data?.message || "Audit IA terminé.");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de lancer l'audit IA.");
    } finally {
      setScanningAi(false);
    }
  };

  const handleSecurityScan = async (proj) => {
    setScanningSecurity(true);
    setOverrideDangerConfirmed(false);
    try {
      const res = await StudentDeployApi.securityScan(proj.id);
      const updated = res?.data?.data;
      if (updated) {
        setActiveProject(updated);
        setProjects((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
      }
      const st = res?.data?.report?.security_status;
      if (st === "danger") {
        toast.error("ALERTE SÉCURITÉ SERVEUR détectée ! Consultez le rapport détaillé avant de publier.");
      } else {
        toast.success(res?.data?.message || "Audit Sécurité Serveur terminé.");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de lancer l'audit sécurité serveur.");
    } finally {
      setScanningSecurity(false);
    }
  };

  const handleApprove = async (proj) => {
    setActing(true);
    try {
      const res = await StudentDeployApi.approve(proj.id, feedback.trim());
      toast.success(res?.data?.message || "Projet approuvé et publié !");
      setActiveProject(null);
      await loadProjects();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Échec de la publication.");
    } finally {
      setActing(false);
    }
  };

  const handleReject = async (proj) => {
    if (feedback.trim().length < 3) {
      toast.error("Veuillez indiquer une remarque expliquant à l'élève quoi corriger.");
      return;
    }
    setActing(true);
    try {
      const res = await StudentDeployApi.reject(proj.id, feedback.trim());
      toast.success(res?.data?.message || "Demande de correction envoyée.");
      setActiveProject(null);
      await loadProjects();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Action impossible.");
    } finally {
      setActing(false);
    }
  };

  const handleSuspend = async (proj) => {
    if (!window.confirm(`Suspendre immédiatement le site ${proj.live_url} ?`)) return;
    setActing(true);
    try {
      const res = await StudentDeployApi.suspend(proj.id, feedback.trim() || "Site suspendu par l'enseignant.");
      toast.success(res?.data?.message || "Site suspendu.");
      setActiveProject(null);
      await loadProjects();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de suspendre.");
    } finally {
      setActing(false);
    }
  };

  const handleDelete = async (proj) => {
    if (!window.confirm(`Supprimer définitivement le projet « ${proj.title} » (${proj.live_url}) ?`)) return;
    setActing(true);
    try {
      const res = await StudentDeployApi.remove(proj.id);
      toast.success(res?.data?.message || "Projet supprimé.");
      setActiveProject(null);
      await loadProjects();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Suppression impossible.");
    } finally {
      setActing(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link to={isAdmin ? "/admin/tableau de bord" : "/enseignant/tableau de bord"}>
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Tableau de bord
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link to="/informatique/enseignant">
                <Code2 className="h-4 w-4 mr-1.5" />
                Espace Informatique
              </Link>
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              disabled={togglingLock}
              onClick={handleToggleLock}
              variant={deployEnabled ? "outline" : "destructive"}
              className={`rounded-xl gap-1.5 ${
                deployEnabled
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20"
                  : ""
              }`}
            >
              {togglingLock ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : deployEnabled ? (
                <Unlock className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              {deployEnabled ? "Déploiement Élèves : Ouvert (Verrouiller)" : "Déploiement Élèves : Verrouillé (Ouvrir)"}
            </Button>

            <Button variant="outline" size="sm" className="rounded-xl" onClick={loadProjects}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Actualiser
            </Button>
            <Button asChild size="sm" className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white">
              <Link to={isAdmin ? "/admin/vitrine-projets" : "/enseignant/vitrine-projets"}>
                <Globe className="h-3.5 w-3.5 mr-1.5" />
                Vitrine privée
              </Link>
            </Button>
          </div>
        </div>

        {/* Header */}
        <div className="space-y-1">
          <h1 className="text-2xl font-extrabold flex items-center gap-2.5">
            <Rocket className="h-6 w-6 text-indigo-500" />
            Modération &amp; Déploiement des Projets Élèves ({domain})
          </h1>
          <p className="text-sm text-muted-foreground">
            Prévisualisez les sites HTML/CSS/JS et inspectez le code Python Flask des élèves avant de les publier sur leur sous-domaine isolé.
          </p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { key: "pending_review", label: "En attente", value: counts.pending_review, color: "text-amber-600 dark:text-amber-400" },
            { key: "published", label: "En ligne", value: counts.published, color: "text-emerald-600 dark:text-emerald-400" },
            { key: "rejected", label: "À corriger", value: counts.rejected, color: "text-rose-600 dark:text-rose-400" },
            { key: "suspended", label: "Suspendus", value: counts.suspended, color: "text-slate-500" },
          ].map((k) => (
            <button
              key={k.key}
              type="button"
              onClick={() => setStatusFilter(statusFilter === k.key ? "all" : k.key)}
              className={`text-left rounded-2xl border p-4 transition ${
                statusFilter === k.key ? "border-indigo-500 bg-indigo-500/5" : "border-border bg-card hover:bg-muted/30"
              }`}
            >
              <div className="text-xs text-muted-foreground font-medium">{k.label}</div>
              <div className={`text-2xl font-extrabold mt-1 ${k.color}`}>{k.value}</div>
            </button>
          ))}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher élève, titre ou sous-domaine…"
              className="pl-8 h-9 text-xs rounded-xl"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
          >
            <option value="all">Tous statuts ({counts.total})</option>
            <option value="pending_review">En attente ({counts.pending_review})</option>
            <option value="published">En ligne ({counts.published})</option>
            <option value="rejected">À corriger ({counts.rejected})</option>
            <option value="suspended">Suspendus ({counts.suspended})</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
          >
            <option value="all">Tous types</option>
            <option value="static_web">HTML / CSS / JS</option>
            <option value="python_flask">Python Flask</option>
          </select>
        </div>

        {/* Projects Table */}
        <Card className="rounded-2xl overflow-hidden">
          <CardContent className="p-0">
            {loading ? (
              <div className="p-10 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Chargement…
              </div>
            ) : projects.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                Aucun projet étudiant ne correspond aux filtres actuels.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/45 border-b border-border text-muted-foreground">
                    <tr>
                      <th className="text-left p-3 font-semibold">Élève &amp; Classe</th>
                      <th className="text-left p-3 font-semibold">Projet &amp; Sous-domaine</th>
                      <th className="text-left p-3 font-semibold">Type &amp; Taille</th>
                      <th className="text-left p-3 font-semibold">Audits IA &amp; Sécurité</th>
                      <th className="text-left p-3 font-semibold">Statut</th>
                      <th className="text-right p-3 font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {projects.map((p) => {
                      const st = STATUS_BADGE[p.status] || STATUS_BADGE.pending_review;
                      return (
                        <tr key={p.id} className="hover:bg-muted/25 transition-colors">
                          <td className="p-3">
                            <div className="font-semibold text-foreground">
                              {p.student?.firstname} {p.student?.lastname}
                            </div>
                            <div className="text-[11px] text-muted-foreground">
                              {p.student?.degree?.name || "Informatique"}
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-foreground">{p.title}</div>
                            <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400">
                              {p.slug}.{domain}
                            </div>
                          </td>
                          <td className="p-3 space-y-0.5">
                            <Badge variant="secondary" className="text-[10px]">
                              {p.project_type === "python_flask" ? "Python Flask" : "HTML / CSS / JS"}
                            </Badge>
                            <div className="text-[11px] text-muted-foreground">
                              {p.file_count} fichier(s) • {formatBytes(p.total_size_bytes)} • v{p.version}
                            </div>
                          </td>
                          <td className="p-3 space-y-1">
                            <div>
                              <AiVerdictBadge verdict={p.ai_verdict} score={p.ai_score} />
                            </div>
                            <div>
                              <SecurityVerdictBadge status={p.security_status} score={p.security_score} />
                            </div>
                          </td>
                          <td className="p-3 space-y-1">
                            <Badge variant="outline" className={`text-[11px] ${st.cls}`}>
                              {st.label}
                            </Badge>
                            {p.project_type === "python_flask" && p.assigned_port && (
                              <div className="text-[10px] font-mono text-muted-foreground flex items-center gap-1">
                                <Server className="h-2.5 w-2.5" />
                                port {p.assigned_port} ({p.runtime_status})
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-8 rounded-xl text-xs"
                                onClick={() => openReviewModal(p)}
                              >
                                <Eye className="h-3.5 w-3.5 mr-1" />
                                Inspecter
                              </Button>
                              {p.status === "published" && (
                                <Button asChild size="sm" variant="ghost" className="h-8 rounded-xl text-xs">
                                  <a href={p.live_url} target="_blank" rel="noopener noreferrer" title="Ouvrir le site en ligne">
                                    <ExternalLink className="h-3.5 w-3.5" />
                                  </a>
                                </Button>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={acting}
                                onClick={() => handleDelete(p)}
                                title="Supprimer définitivement ce projet"
                                className="h-8 rounded-xl text-xs border-rose-500/40 text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5 mr-1" />
                                Supprimer
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Inspection / Sandbox Preview / Moderation Dialog */}
      <Dialog open={Boolean(activeProject)} onOpenChange={(open) => !open && setActiveProject(null)}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl">
          {activeProject && (
            <>
              <DialogHeader>
                <DialogTitle className="flex flex-wrap items-center gap-2 text-lg">
                  <span>{activeProject.title}</span>
                  <Badge variant="secondary" className="text-xs">
                    {activeProject.project_type === "python_flask" ? "Python Flask" : "HTML / CSS / JS"}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  Par {activeProject.student?.firstname} {activeProject.student?.lastname} • Sous-domaine cible :{" "}
                  <strong className="font-mono">{activeProject.live_url}</strong>
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                {/* Preview vs Code tabs + AI Scan button */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {activeProject.project_type === "static_web" && (
                      <Button
                        type="button"
                        size="sm"
                        variant={reviewTab === "preview" ? "default" : "outline"}
                        className="rounded-xl text-xs"
                        onClick={() => setReviewTab("preview")}
                      >
                        <Eye className="h-3.5 w-3.5 mr-1.5" />
                        Aperçu visuel (Sandbox)
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={reviewTab === "code" ? "default" : "outline"}
                      className="rounded-xl text-xs"
                      onClick={() => setReviewTab("code")}
                    >
                      <FileCode2 className="h-3.5 w-3.5 mr-1.5" />
                      Inspecter le code ({activeProject.file_count} fichiers)
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      disabled={scanningAi}
                      onClick={() => handleAiScan(activeProject)}
                      className="rounded-xl text-xs bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5"
                    >
                      {scanningAi ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="h-3.5 w-3.5" />
                      )}
                      {activeProject.ai_report ? "Relancer Audit Projet" : "1. Scanner Qualité (IA)"}
                    </Button>

                    <Button
                      type="button"
                      size="sm"
                      disabled={scanningSecurity}
                      onClick={() => handleSecurityScan(activeProject)}
                      className="rounded-xl text-xs bg-rose-600 hover:bg-rose-500 text-white gap-1.5"
                    >
                      {scanningSecurity ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      {activeProject.security_report
                        ? "Relancer Audit Sécurité Serveur"
                        : "2. Audit Sécurité Serveur (Nginx / Docker / IA)"}
                    </Button>
                  </div>
                </div>

                {/* Dedicated Server & Infrastructure Security Audit Card */}
                {activeProject.security_report && (
                  <SecurityAuditReportCard
                    report={activeProject.security_report}
                    onCopyGuidance={(text) => {
                      setFeedback(text);
                      toast.success("Guide d'étapes copié dans la remarque pour l'élève !");
                    }}
                  />
                )}

                {/* AI + Preflight Audit Panel */}
                {activeProject.ai_report && (
                  <AiAuditReportCard
                    report={activeProject.ai_report}
                    audience="teacher"
                    onCopyStudentFeedback={(text) => {
                      setFeedback(text);
                      toast.success("Conseils IA copiés dans la remarque élève.");
                    }}
                  />
                )}

                {/* Sandboxed Iframe Preview for Static Web */}
                {reviewTab === "preview" && activeProject.project_type === "static_web" && (
                  <div className="rounded-xl border border-border overflow-hidden bg-white">
                    <iframe
                      title={`Prévisualisation ${activeProject.slug}`}
                      src={StudentDeployApi.previewUrl(activeProject.id, activeProject.entry_file || "index.html")}
                      sandbox="allow-scripts"
                      className="w-full h-[380px] border-0"
                    />
                  </div>
                )}

                {/* Source Code Tree Inspector */}
                {reviewTab === "code" && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {(activeProject.files_manifest || []).map((f) => (
                        <button
                          key={f.path}
                          type="button"
                          onClick={() => loadFileContent(activeProject.id, f.path)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-mono ${
                            selectedFile === f.path
                              ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                              : "border-border bg-muted/40 hover:bg-muted"
                          }`}
                        >
                          <FileCode2 className="h-3 w-3" />
                          {f.path}
                        </button>
                      ))}
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-950 text-slate-100 p-4 overflow-x-auto">
                      <div className="text-[11px] font-mono text-sky-400 mb-2">{selectedFile}</div>
                      {loadingFile ? (
                        <div className="text-xs text-slate-400">Chargement…</div>
                      ) : (
                        <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                          {fileContent}
                        </pre>
                      )}
                    </div>
                  </div>
                )}

                {/* Feedback + Moderation Actions */}
                <div className="space-y-2 pt-2 border-t border-border">
                  <label className="text-xs font-semibold">
                    Remarque pour l'élève (obligatoire en cas de refus, optionnelle si approuvé)
                  </label>
                  <Textarea
                    rows={2}
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                    placeholder="Ex : Très bon design, bravo ! ou : Merci de corriger le lien CSS avant publication."
                    className="rounded-xl text-sm"
                  />
                </div>

                {/* Danger Override Guard before publishing */}
                {activeProject.security_status === "danger" && (
                  <div className="rounded-xl border border-rose-500/50 bg-rose-500/10 p-3 text-xs text-rose-900 dark:text-rose-100 space-y-2">
                    <div className="font-bold flex items-center gap-1.5">
                      <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0" />
                      Publication déconseillée : l&apos;audit sécurité serveur a détecté un niveau DANGER.
                    </div>
                    <p className="opacity-90">
                      Utilisez « Copier le guide d&apos;étapes → remarque élève » puis « Demander corrections » pour guider l&apos;élève avant le prochain déploiement.
                    </p>
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={overrideDangerConfirmed}
                        onChange={(e) => setOverrideDangerConfirmed(e.target.checked)}
                        className="rounded border-rose-500"
                      />
                      <span>Je confirme avoir vérifié le code manuellement (faux positif) et j&apos;autorise la publication.</span>
                    </label>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2">
                    {activeProject.status === "published" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={acting}
                        onClick={() => handleSuspend(activeProject)}
                        className="rounded-xl text-xs"
                      >
                        <Ban className="h-3.5 w-3.5 mr-1.5" />
                        Suspendre
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={acting}
                      onClick={() => handleDelete(activeProject)}
                      className="rounded-xl text-xs border-rose-500/40 text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                      Supprimer le projet
                    </Button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      disabled={acting}
                      onClick={() => handleReject(activeProject)}
                      className="rounded-xl text-xs"
                    >
                      <XCircle className="h-3.5 w-3.5 mr-1.5" />
                      Demander corrections
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={acting || (activeProject.security_status === "danger" && !overrideDangerConfirmed)}
                      onClick={() => handleApprove(activeProject)}
                      className="rounded-xl text-xs bg-emerald-600 hover:bg-emerald-500 text-white"
                    >
                      {acting ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />}
                      Approuver &amp; Publier en ligne
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
