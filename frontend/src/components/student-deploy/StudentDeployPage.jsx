import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Rocket,
  Globe,
  Upload,
  FileArchive,
  Files,
  Code2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Ban,
  ExternalLink,
  Trash2,
  Loader2,
  ArrowLeft,
  FolderOpen,
  FileCode2,
  Sparkles,
  RefreshCw,
  Lock,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";
import StudentDeployApi from "../../services/api/StudentDeployApi";
import AiAuditReportCard from "./AiAuditReportCard";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { Textarea } from "../ui/textarea";

const STATUS_META = {
  pending_review: {
    label: "En attente de validation prof",
    icon: Clock,
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  published: {
    label: "En ligne sur takwa-projets.com",
    icon: CheckCircle2,
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  rejected: {
    label: "Modifications demandées",
    icon: AlertTriangle,
    cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
  suspended: {
    label: "Site suspendu par l'enseignant",
    icon: Ban,
    cls: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  },
};

function formatBytes(bytes) {
  const n = Number(bytes || 0);
  if (n < 1024) return `${n} o`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} Ko`;
  return `${(n / (1024 * 1024)).toFixed(2)} Mo`;
}

const DEFAULT_HTML = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mon Projet Web</title>
  <link rel="stylesheet" href="style.css" />
</head>
<body>
  <main class="card">
    <h1>Bienvenue sur mon site !</h1>
    <p>Projet réalisé au club informatique.</p>
  </main>
</body>
</html>`;

const DEFAULT_CSS = `body {
  font-family: system-ui, sans-serif;
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, #1e1b4b, #0f172a);
  color: #f8fafc;
}
.card {
  background: rgba(255, 255, 255, 0.08);
  padding: 2rem 2.5rem;
  border-radius: 1.25rem;
  border: 1px solid rgba(255, 255, 255, 0.15);
  text-align: center;
}`;

const DEFAULT_FLASK_APP = `from flask import Flask, render_template

app = Flask(__name__)

@app.route("/")
def home():
    return render_template("index.html", titre="Mon App Flask")

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=8000)
`;

const DEFAULT_FLASK_TEMPLATE = `<!doctype html>
<html lang="fr">
<head>
  <meta charset="UTF-8" />
  <title>{{ titre }}</title>
</head>
<body style="font-family: system-ui, sans-serif; padding: 2rem;">
  <h1>{{ titre }}</h1>
  <p>Application Python Flask déployée sur takwa-projets.com.</p>
</body>
</html>`;

export default function StudentDeployPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [deployment, setDeployment] = useState(null);
  const [deployEnabled, setDeployEnabled] = useState(true);
  const [targetUrl, setTargetUrl] = useState("");
  const [limits, setLimits] = useState({ max_static_mb: 10, max_flask_mb: 15, max_files: 100 });

  // Deploy form state
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectType, setProjectType] = useState("static_web"); // static_web | python_flask
  const [uploadMethod, setUploadMethod] = useState("zip"); // zip | files | editor
  const [archiveFile, setArchiveFile] = useState(null);
  const [multiFiles, setMultiFiles] = useState([]);

  // Quick inline editor state (preloaded from Espace Informatique localStorage if available)
  const [inlineHtml, setInlineHtml] = useState(DEFAULT_HTML);
  const [inlineCss, setInlineCss] = useState(DEFAULT_CSS);
  const [inlineJs, setInlineJs] = useState("");
  const [inlineAppPy, setInlineAppPy] = useState(DEFAULT_FLASK_APP);
  const [inlineTemplateHtml, setInlineTemplateHtml] = useState(DEFAULT_FLASK_TEMPLATE);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [checkingAi, setCheckingAi] = useState(false);

  // Staged file viewer
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedFileContent, setSelectedFileContent] = useState("");
  const [loadingFile, setLoadingFile] = useState(false);

  const loadMyProject = useCallback(async () => {
    setLoading(true);
    try {
      const res = await StudentDeployApi.getMyProject();
      const d = res?.data || {};
      setDeployment(d.data || null);
      if (typeof d.deploy_enabled === "boolean") setDeployEnabled(d.deploy_enabled);
      setTargetUrl(d.target_url || "");
      if (d.limits) setLimits(d.limits);

      if (d.data) {
        setTitle(d.data.title || "");
        setDescription(d.data.description || "");
        setProjectType(d.data.project_type || "static_web");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de charger votre espace de déploiement.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyProject();
  }, [loadMyProject]);

  // Pull drafts saved in Espace Informatique localStorage on demand
  const importFromIdeDrafts = () => {
    if (!user?.id) return;
    const savedHtml = localStorage.getItem(`info_ide_draft_u${user.id}_html`);
    const savedCss = localStorage.getItem(`info_ide_draft_u${user.id}_css`);
    const savedJs = localStorage.getItem(`info_ide_draft_u${user.id}_javascript`);
    const savedPy = localStorage.getItem(`info_ide_draft_u${user.id}_python`);

    let imported = 0;
    if (projectType === "static_web") {
      if (savedHtml && savedHtml.trim()) {
        setInlineHtml(savedHtml);
        imported++;
      }
      if (savedCss && savedCss.trim()) {
        setInlineCss(savedCss);
        imported++;
      }
      if (savedJs && savedJs.trim()) {
        setInlineJs(savedJs);
        imported++;
      }
    } else if (savedPy && savedPy.trim()) {
      setInlineAppPy(savedPy);
      imported++;
    }

    if (imported > 0) {
      setUploadMethod("editor");
      toast.success(`${imported} fichier(s) importé(s) depuis votre Espace Informatique !`);
    } else {
      toast.info("Aucun brouillon trouvé dans votre Espace Informatique pour ce type de projet.");
    }
  };

  const handleDeploy = async (e) => {
    e.preventDefault();
    setSubmitError("");
    if (!title.trim()) {
      const msg = "Veuillez donner un titre à votre projet.";
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    try {
      let res;
      if (uploadMethod === "editor") {
        const inlineFiles = {};
        if (projectType === "static_web") {
          let htmlContent = inlineHtml || "";
          if (inlineCss.trim() && !/style\.css/i.test(htmlContent)) {
            htmlContent = htmlContent.includes("</head>")
              ? htmlContent.replace("</head>", '  <link rel="stylesheet" href="style.css" />\n</head>')
              : `<link rel="stylesheet" href="style.css" />\n${htmlContent}`;
          }
          if (inlineJs.trim() && !/script\.js/i.test(htmlContent)) {
            htmlContent = htmlContent.includes("</body>")
              ? htmlContent.replace("</body>", '  <script src="script.js"></script>\n</body>')
              : `${htmlContent}\n<script src="script.js"></script>`;
          }
          inlineFiles["index.html"] = htmlContent;
          if (inlineCss.trim()) inlineFiles["style.css"] = inlineCss;
          if (inlineJs.trim()) inlineFiles["script.js"] = inlineJs;
        } else {
          inlineFiles["app.py"] = inlineAppPy;
          if (inlineTemplateHtml.trim()) {
            inlineFiles["templates/index.html"] = inlineTemplateHtml;
          }
          inlineFiles["requirements.txt"] = "flask\ngunicorn\n";
        }

        res = await StudentDeployApi.deployInline({
          title: title.trim(),
          description: description.trim() || null,
          project_type: projectType,
          source_mode: "ide_publish",
          inline_files: inlineFiles,
        });
      } else {
        const fd = new FormData();
        fd.append("title", title.trim());
        if (description.trim()) fd.append("description", description.trim());
        fd.append("project_type", projectType);
        fd.append("source_mode", "upload");

        if (uploadMethod === "zip") {
          if (!archiveFile) {
            toast.error("Veuillez sélectionner une archive .zip.");
            setSubmitting(false);
            return;
          }
          fd.append("archive", archiveFile);
        } else {
          if (!multiFiles.length) {
            toast.error("Veuillez sélectionner au moins un fichier.");
            setSubmitting(false);
            return;
          }
          multiFiles.forEach((f) => {
            fd.append("files[]", f);
            fd.append("paths[]", f.webkitRelativePath || f.name);
          });
        }

        res = await StudentDeployApi.deployProject(fd);
      }

      toast.success(res?.data?.message || "Projet envoyé pour validation !");
      setSubmitError("");
      setArchiveFile(null);
      setMultiFiles([]);
      await loadMyProject();
    } catch (err) {
      const errors = err?.response?.data?.errors;
      const firstErr = errors ? Object.values(errors).flat()[0] : null;
      const msg = firstErr || err?.response?.data?.message || "Erreur lors du déploiement.";
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStudentAiCheck = async () => {
    setCheckingAi(true);
    try {
      const res = await StudentDeployApi.aiCheckMyProject();
      if (res?.data?.data) {
        setDeployment(res.data.data);
      }
      toast.success(res?.data?.message || "Vérification IA terminée !");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible d'analyser votre projet pour le moment.");
    } finally {
      setCheckingAi(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Retirer définitivement votre site de takwa-projets.com ?")) return;
    setDeleting(true);
    try {
      const res = await StudentDeployApi.deleteMyProject();
      toast.success(res?.data?.message || "Projet supprimé.");
      setDeployment(null);
      setSelectedFile(null);
      setSelectedFileContent("");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Suppression impossible.");
    } finally {
      setDeleting(false);
    }
  };

  const handleInspectFile = async (path) => {
    setSelectedFile(path);
    setLoadingFile(true);
    try {
      const res = await StudentDeployApi.readMyFile(path);
      setSelectedFileContent(res?.data?.content ?? "");
    } catch (err) {
      setSelectedFileContent("// Aperçu indisponible pour ce fichier (binaire ou trop volumineux).");
    } finally {
      setLoadingFile(false);
    }
  };

  const statusMeta = deployment ? STATUS_META[deployment.status] || STATUS_META.pending_review : null;
  const StatusIcon = statusMeta?.icon || Clock;

  return (
    <div className="min-h-screen bg-background text-foreground p-4 md:p-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link to="/élève/tableau de bord">
                <ArrowLeft className="h-4 w-4 mr-1.5" />
                Tableau de bord
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link to="/informatique/eleve">
                <Code2 className="h-4 w-4 mr-1.5" />
                Espace Informatique
              </Link>
            </Button>
          </div>
          {!deployEnabled && (
            <Badge variant="outline" className="rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1.5 px-3 py-1">
              <Lock className="h-3.5 w-3.5" />
              Espace verrouillé par le professeur
            </Badge>
          )}
        </div>

        {/* Hero Banner */}
        <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950 via-slate-900 to-sky-950 p-6 text-white shadow-lg">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">
                <Rocket className="h-3.5 w-3.5" />
                Hébergement Projets Élèves • Sécurisé
              </div>
              <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                Déployer mon site sur takwa-projets.com
              </h1>
              <p className="text-sm text-slate-300 max-w-2xl">
                Chaque élève inscrit en informatique dispose de son propre sous-domaine personnel.
                Envoyez votre projet (HTML/CSS/JS ou Python Flask) : dès validation par votre professeur, il sera publié en ligne !
              </p>
            </div>

            <div className="rounded-2xl bg-white/10 border border-white/15 p-4 min-w-[260px] space-y-2">
              <div className="text-[11px] uppercase tracking-wider text-sky-300 font-semibold">
                Votre adresse personnelle
              </div>
              <div className="font-mono text-sm font-bold text-white break-all">
                {targetUrl || "Chargement..."}
              </div>
              {deployment?.status === "published" ? (
                <Button asChild size="sm" className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold">
                  <a href={deployment.live_url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                    Ouvrir mon site en ligne
                  </a>
                </Button>
              ) : (
                <div className="text-[11px] text-slate-300">
                  {deployment
                    ? "Visible publiquement après validation du professeur."
                    : "Prêt pour votre premier déploiement."}
                </div>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            Chargement de votre espace...
          </div>
        ) : (
          <>
            {/* Current deployment status card */}
            {deployment && (
              <Card className="rounded-2xl border-border/80">
                <CardContent className="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-bold">{deployment.title}</h2>
                        <Badge variant="outline" className={`gap-1 ${statusMeta?.cls}`}>
                          <StatusIcon className="h-3.5 w-3.5" />
                          {statusMeta?.label}
                        </Badge>
                        <Badge variant="secondary" className="text-[11px]">
                          {deployment.project_type === "python_flask" ? "Python Flask" : "HTML / CSS / JS"}
                        </Badge>
                        <Badge variant="outline" className="text-[11px] font-mono">
                          v{deployment.version}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {deployment.file_count} fichier(s) • {formatBytes(deployment.total_size_bytes)} • Point d'entrée :{" "}
                        <code className="font-mono">{deployment.entry_file}</code>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {deployEnabled && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={checkingAi}
                          onClick={handleStudentAiCheck}
                          className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5"
                        >
                          {checkingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                          Vérifier avec l&apos;IA
                        </Button>
                      )}
                      <Button variant="outline" size="sm" className="rounded-xl" onClick={loadMyProject}>
                        <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                        Actualiser
                      </Button>
                      {deployEnabled && deployment.status !== "published" && (
                        <Button
                          variant="destructive"
                          size="sm"
                          className="rounded-xl"
                          disabled={deleting}
                          onClick={handleDelete}
                        >
                          {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <Trash2 className="h-3.5 w-3.5 mr-1.5" />}
                          Supprimer
                        </Button>
                      )}
                    </div>
                  </div>

                  {deployment.ai_report && (
                    <AiAuditReportCard report={deployment.ai_report} audience="student" />
                  )}

                  {deployment.review_feedback && (
                    <div
                      className={`rounded-xl border p-3.5 text-sm ${
                        deployment.status === "published"
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200"
                          : "border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200"
                      }`}
                    >
                      <div className="font-semibold text-xs uppercase tracking-wide mb-1">
                        Commentaire du professeur
                        {deployment.reviewer ? ` (${deployment.reviewer.firstname} ${deployment.reviewer.lastname})` : ""}
                      </div>
                      <div className="whitespace-pre-line">{deployment.review_feedback}</div>
                    </div>
                  )}

                  {/* File manifest list */}
                  {Array.isArray(deployment.files_manifest) && deployment.files_manifest.length > 0 && (
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                        <FolderOpen className="h-3.5 w-3.5" />
                        Fichiers soumis (cliquez pour vérifier)
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {deployment.files_manifest.map((f) => (
                          <button
                            key={f.path}
                            type="button"
                            onClick={() => handleInspectFile(f.path)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-mono transition ${
                              selectedFile === f.path
                                ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                                : "border-border bg-muted/40 hover:bg-muted"
                            }`}
                          >
                            <FileCode2 className="h-3 w-3" />
                            <span>{f.path}</span>
                            <span className="text-[10px] text-muted-foreground">({formatBytes(f.size)})</span>
                          </button>
                        ))}
                      </div>

                      {selectedFile && (
                        <div className="rounded-xl border border-slate-800 bg-slate-950 text-slate-100 p-3 overflow-x-auto">
                          <div className="text-[11px] font-mono text-sky-400 mb-2">{selectedFile}</div>
                          {loadingFile ? (
                            <div className="text-xs text-slate-400">Chargement…</div>
                          ) : (
                            <pre className="text-xs font-mono leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">
                              {selectedFileContent}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Deploy / Update Form OR Locked Notice (Teacher Lock OR Already Published 1-Project Limit) */}
            {!deployEnabled ? (
              <Card className="rounded-2xl border-amber-500/40 bg-amber-500/5">
                <CardContent className="p-8 text-center space-y-3">
                  <div className="h-12 w-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300 grid place-items-center mx-auto">
                    <Lock className="h-6 w-6" />
                  </div>
                  <h2 className="text-lg font-bold">Déploiement de projets actuellement verrouillé</h2>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto">
                    Votre professeur d&apos;informatique a temporairement fermé l&apos;envoi de projets web.
                    Continuez à préparer votre code dans l&apos;Espace Informatique : le déploiement sera débloqué en séance.
                  </p>
                </CardContent>
              </Card>
            ) : deployment?.status === "published" ? (
              <Card className="rounded-2xl border-emerald-500/40 bg-emerald-500/5">
                <CardContent className="p-8 text-center space-y-3">
                  <div className="h-12 w-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 grid place-items-center mx-auto">
                    <CheckCircle2 className="h-6 w-6" />
                  </div>
                  <h2 className="text-lg font-bold">
                    Projet déjà publié en ligne (1 seul projet autorisé par élève)
                  </h2>
                  <p className="text-sm text-muted-foreground max-w-lg mx-auto">
                    Votre projet <strong>« {deployment.title} »</strong> a été validé et déployé avec succès sur{" "}
                    <span className="font-mono text-indigo-600 dark:text-indigo-400">{deployment.live_url}</span>.
                    Pour déployer un autre projet, demandez d&apos;abord à votre professeur d&apos;informatique de supprimer le projet actuel.
                  </p>
                  <div className="pt-1">
                    <Button asChild size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white">
                      <a href={deployment.live_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                        Ouvrir mon site en ligne
                      </a>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
            <Card className="rounded-2xl border-border/80">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Upload className="h-5 w-5 text-indigo-500" />
                  {deployment ? "Mettre à jour mon projet (nouvelle version)" : "Déployer mon premier projet"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleDeploy} className="space-y-5">
                  {/* Project Type Switcher */}
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">1. Type de projet *</Label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <button
                        type="button"
                        onClick={() => setProjectType("static_web")}
                        className={`text-left rounded-xl border p-3.5 transition ${
                          projectType === "static_web"
                            ? "border-indigo-500 bg-indigo-500/10 ring-1 ring-indigo-500/30"
                            : "border-border hover:bg-muted/40"
                        }`}
                      >
                        <div className="font-bold text-sm">Site Web Statique (HTML / CSS / JS)</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Nécessite un fichier <code>index.html</code> (max {limits.max_static_mb} Mo).
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setProjectType("python_flask")}
                        className={`text-left rounded-xl border p-3.5 transition ${
                          projectType === "python_flask"
                            ? "border-sky-500 bg-sky-500/10 ring-1 ring-sky-500/30"
                            : "border-border hover:bg-muted/40"
                        }`}
                      >
                        <div className="font-bold text-sm">Application Python Flask</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          Nécessite <code>app.py</code> + dossier <code>templates/</code> (conteneur isolé, max {limits.max_flask_mb} Mo).
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label>Titre du projet *</Label>
                      <Input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        placeholder={projectType === "python_flask" ? "Ex : Ma Calculatrice Flask" : "Ex : Mon Portfolio Web"}
                        className="rounded-xl"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Courte description (affichée sur la vitrine)</Label>
                      <Input
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Ce que fait votre projet en une phrase..."
                        className="rounded-xl"
                      />
                    </div>
                  </div>

                  {/* Upload Method Selector */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label className="text-xs font-semibold">2. Méthode d'envoi</Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-xl text-xs gap-1.5"
                        onClick={importFromIdeDrafts}
                      >
                        <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                        Importer mon code de l'Espace Informatique
                      </Button>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: "zip", label: "Archive .zip", icon: FileArchive },
                        { id: "files", label: "Fichiers", icon: Files },
                        { id: "editor", label: "Éditeur direct", icon: Code2 },
                      ].map(({ id, label, icon: Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setUploadMethod(id)}
                          className={`flex items-center justify-center gap-1.5 h-10 rounded-xl border text-xs font-semibold transition ${
                            uploadMethod === id
                              ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                              : "border-border text-muted-foreground hover:bg-muted/40"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Mode 1: ZIP */}
                  {uploadMethod === "zip" && (
                    <div className="rounded-xl border-2 border-dashed border-border bg-muted/20 p-6 text-center space-y-2">
                      <FileArchive className="h-8 w-8 mx-auto text-indigo-500" />
                      <div className="text-sm font-semibold">
                        Importez l'archive <code>.zip</code> de votre projet VS Code
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {projectType === "python_flask"
                          ? "Doit contenir app.py (et optionnellement templates/, static/, requirements.txt). Les dossiers .venv, .git et __pycache__ sont ignorés automatiquement."
                          : "Doit contenir index.html (et vos fichiers CSS, JS, images). Les dossiers .git et node_modules sont ignorés automatiquement."}
                      </p>
                      <Input
                        type="file"
                        accept=".zip,application/zip"
                        onChange={(e) => setArchiveFile(e.target.files?.[0] || null)}
                        className="max-w-sm mx-auto rounded-xl cursor-pointer"
                      />
                      {archiveFile && (
                        <div className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                          Fichier prêt : {archiveFile.name} ({formatBytes(archiveFile.size)})
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode 2: Multiple Files */}
                  {uploadMethod === "files" && (
                    <div className="rounded-xl border-2 border-dashed border-border bg-muted/20 p-6 text-center space-y-2">
                      <Files className="h-8 w-8 mx-auto text-sky-500" />
                      <div className="text-sm font-semibold">Sélectionnez vos fichiers de projet</div>
                      <p className="text-xs text-muted-foreground">
                        Maximum {limits.max_files} fichiers • Fichiers dangereux (.php, .sh, .env) bloqués automatiquement.
                      </p>
                      <Input
                        type="file"
                        multiple
                        onChange={(e) => setMultiFiles(Array.from(e.target.files || []))}
                        className="max-w-sm mx-auto rounded-xl cursor-pointer"
                      />
                      {multiFiles.length > 0 && (
                        <div className="text-xs text-emerald-600 dark:text-emerald-400">
                          {multiFiles.length} fichier(s) sélectionné(s)
                        </div>
                      )}
                    </div>
                  )}

                  {/* Mode 3: Direct Code Editor */}
                  {uploadMethod === "editor" && projectType === "static_web" && (
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label className="text-xs font-mono">index.html *</Label>
                        <Textarea
                          rows={8}
                          value={inlineHtml}
                          onChange={(e) => setInlineHtml(e.target.value)}
                          className="font-mono text-xs bg-slate-950 text-slate-100 rounded-xl"
                        />
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs font-mono">style.css (optionnel)</Label>
                          <Textarea
                            rows={6}
                            value={inlineCss}
                            onChange={(e) => setInlineCss(e.target.value)}
                            className="font-mono text-xs bg-slate-950 text-slate-100 rounded-xl"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs font-mono">script.js (optionnel)</Label>
                          <Textarea
                            rows={6}
                            value={inlineJs}
                            onChange={(e) => setInlineJs(e.target.value)}
                            placeholder="// Votre code JavaScript ici..."
                            className="font-mono text-xs bg-slate-950 text-slate-100 rounded-xl"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {uploadMethod === "editor" && projectType === "python_flask" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <Label className="text-xs font-mono">app.py *</Label>
                        <Textarea
                          rows={10}
                          value={inlineAppPy}
                          onChange={(e) => setInlineAppPy(e.target.value)}
                          className="font-mono text-xs bg-slate-950 text-slate-100 rounded-xl"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-mono">templates/index.html</Label>
                        <Textarea
                          rows={10}
                          value={inlineTemplateHtml}
                          onChange={(e) => setInlineTemplateHtml(e.target.value)}
                          className="font-mono text-xs bg-slate-950 text-slate-100 rounded-xl"
                        />
                      </div>
                    </div>
                  )}

                  {submitError && (
                    <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive">
                      {submitError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                    <p className="text-xs text-muted-foreground">
                      Votre projet sera vérifié par votre professeur d'informatique avant mise en ligne sur{" "}
                      <strong className="font-mono text-foreground">{targetUrl}</strong>.
                    </p>
                    <Button
                      type="submit"
                      disabled={submitting}
                      className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white gap-2"
                    >
                      {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Rocket className="h-4 w-4" />}
                      {deployment ? "Soumettre la mise à jour" : "Envoyer pour validation"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}
