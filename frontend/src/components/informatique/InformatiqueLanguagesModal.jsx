import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import InformatiqueApi from "../../services/api/InformatiqueApi";
import { Button } from "../ui/button";

const EDITOR_MODES = [
  { value: "html", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "python", label: "Python" },
  { value: "javascript", label: "JavaScript" },
  { value: "cpp", label: "C / C++" },
  { value: "java", label: "Java" },
  { value: "sql", label: "SQL" },
  { value: "php", label: "PHP" },
  { value: "text", label: "Texte brut" },
];

const EXECUTION_MODES = [
  { value: "browser_preview", label: "Aperçu HTML/CSS (Navigateur)" },
  { value: "browser_js", label: "JavaScript sécurisé (Navigateur)" },
  { value: "piston_api", label: "Exécution distante (Piston API — C, Java, Python...)" },
  { value: "editor_only", label: "Éditeur seul (Sans exécution, Copier uniquement)" },
];

const EXEC_BADGE = {
  browser_preview: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  browser_js: "bg-amber-500/15 text-amber-800 dark:text-amber-300",
  piston_api: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  editor_only: "bg-slate-500/15 text-slate-700 dark:text-slate-300",
};

const PRESETS = [
  {
    name: "JavaScript",
    slug: "javascript",
    editor_mode: "javascript",
    file_extension: ".js",
    execution_mode: "browser_js",
    piston_runtime: "",
    starter_code: `// JavaScript (Console navigateur sécurisée)\nconst nom = "Takwa";\nconsole.log("Bonjour " + nom + " !");\n`,
  },
  {
    name: "C",
    slug: "c",
    editor_mode: "cpp",
    file_extension: ".c",
    execution_mode: "piston_api",
    piston_runtime: "c",
    starter_code: `#include <stdio.h>\n\nint main(void) {\n    printf("Bonjour depuis C !\\n");\n    return 0;\n}\n`,
  },
  {
    name: "C++",
    slug: "cpp",
    editor_mode: "cpp",
    file_extension: ".cpp",
    execution_mode: "piston_api",
    piston_runtime: "cpp",
    starter_code: `#include <iostream>\nusing namespace std;\n\nint main() {\n    cout << "Bonjour depuis C++ !" << endl;\n    return 0;\n}\n`,
  },
  {
    name: "Java",
    slug: "java",
    editor_mode: "java",
    file_extension: ".java",
    execution_mode: "piston_api",
    piston_runtime: "java",
    starter_code: `public class Main {\n    public static void main(String[] args) {\n        System.out.println("Bonjour depuis Java !");\n    }\n}\n`,
  },
  {
    name: "SQL",
    slug: "sql",
    editor_mode: "sql",
    file_extension: ".sql",
    execution_mode: "editor_only",
    piston_runtime: "",
    starter_code: `-- Écris ta requête SQL ici\nSELECT id, nom, note\nFROM eleves\nWHERE note >= 10\nORDER BY note DESC;\n`,
  },
  {
    name: "PHP",
    slug: "php",
    editor_mode: "php",
    file_extension: ".php",
    execution_mode: "piston_api",
    piston_runtime: "php",
    starter_code: `<?php\n$nom = "Takwa";\necho "Bonjour $nom !\\n";\n`,
  },
];

const EMPTY_FORM = {
  id: null,
  name: "",
  slug: "",
  editor_mode: "javascript",
  file_extension: ".js",
  execution_mode: "browser_js",
  piston_runtime: "",
  starter_code: "",
  is_active: true,
  order_index: "",
};

/**
 * Modale CRUD "Gérer les langages" pour le Professeur d'Informatique (et Admin).
 * Permet d'ajouter/modifier/supprimer un langage et de l'activer/désactiver en 1 clic pour les élèves.
 */
export default function InformatiqueLanguagesModal({ open, onClose, onChanged }) {
  const [loading, setLoading] = useState(true);
  const [languages, setLanguages] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const loadLanguages = useCallback(async () => {
    setLoading(true);
    try {
      const res = await InformatiqueApi.listLanguages();
      setLanguages(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de charger les langages.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setForm(EMPTY_FORM);
    loadLanguages();
  }, [open, loadLanguages]);

  if (!open) return null;

  const applyPreset = (preset) => {
    setForm({
      ...EMPTY_FORM,
      ...preset,
      is_active: true,
      order_index: String((languages.length || 0) + 1),
    });
  };

  const startEdit = (lang) => {
    setForm({
      id: lang.id,
      name: lang.name || "",
      slug: lang.slug || "",
      editor_mode: lang.editor_mode || "text",
      file_extension: lang.file_extension || ".txt",
      execution_mode: lang.execution_mode || "editor_only",
      piston_runtime: lang.piston_runtime || "",
      starter_code: lang.starter_code || "",
      is_active: Boolean(lang.is_active),
      order_index: String(lang.order_index ?? 1),
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Le nom du langage est requis.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        slug: form.slug.trim() || undefined,
        editor_mode: form.editor_mode,
        file_extension: form.file_extension.trim() || ".txt",
        execution_mode: form.execution_mode,
        piston_runtime:
          form.execution_mode === "piston_api"
            ? form.piston_runtime.trim() || form.slug.trim() || undefined
            : null,
        starter_code: form.starter_code,
        is_active: Boolean(form.is_active),
        order_index: form.order_index ? Number(form.order_index) : undefined,
      };

      if (form.id) {
        const res = await InformatiqueApi.updateLanguage(form.id, payload);
        toast.success(res?.data?.message || "Langage mis à jour.");
      } else {
        const res = await InformatiqueApi.createLanguage(payload);
        toast.success(res?.data?.message || "Langage ajouté !");
      }

      setForm(EMPTY_FORM);
      await loadLanguages();
      if (onChanged) await onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'enregistrement du langage.");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (lang) => {
    setBusyId(lang.id);
    try {
      const res = await InformatiqueApi.toggleLanguage(lang.id, !lang.is_active);
      toast.success(res?.data?.message || "Visibilité mise à jour.");
      await loadLanguages();
      if (onChanged) await onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de modifier ce langage.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (lang) => {
    if (!window.confirm(`Supprimer le langage « ${lang.name} » ?`)) return;
    setBusyId(lang.id);
    try {
      const res = await InformatiqueApi.deleteLanguage(lang.id);
      toast.success(res?.data?.message || "Langage supprimé.");
      if (form.id === lang.id) setForm(EMPTY_FORM);
      await loadLanguages();
      if (onChanged) await onChanged();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de supprimer ce langage.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <Code2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                Gérer les langages de l&apos;Espace Informatique
              </h3>
              <p className="text-xs text-muted-foreground">
                Ajoutez de nouveaux langages (JavaScript, C, Java, SQL…) et activez-les en 1 clic dans l&apos;éditeur des élèves.
              </p>
            </div>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto p-5">
          {/* Left: Configured Languages List */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-muted-foreground">
                Langages configurés ({languages.length})
              </h4>
              <span className="text-[11px] text-muted-foreground">
                {languages.filter((l) => l.is_active).length} actif(s) côté élève
              </span>
            </div>

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                Chargement...
              </div>
            ) : languages.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                Aucun langage configuré. Utilisez les modèles rapides à droite pour démarrer.
              </div>
            ) : (
              <div className="space-y-2">
                {languages.map((lang) => {
                  const busy = busyId === lang.id;
                  return (
                    <div
                      key={lang.id}
                      className={`rounded-2xl border p-3.5 transition ${
                        form.id === lang.id
                          ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30"
                          : "border-border bg-background"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold">{lang.name}</span>
                            <span className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[10px] font-bold">
                              {lang.file_extension}
                            </span>
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                                EXEC_BADGE[lang.execution_mode] || EXEC_BADGE.editor_only
                              }`}
                            >
                              {lang.execution_mode === "piston_api"
                                ? `Piston (${lang.piston_runtime || lang.slug})`
                                : lang.execution_mode === "browser_preview"
                                ? "Aperçu HTML/CSS"
                                : lang.execution_mode === "browser_js"
                                ? "JS Navigateur"
                                : "Éditeur seul"}
                            </span>
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            slug: <code className="font-mono">{lang.slug}</code> · coloration:{" "}
                            <code className="font-mono">{lang.editor_mode}</code> · ordre #{lang.order_index}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggle(lang)}
                            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[11px] font-bold transition ${
                              lang.is_active
                                ? "border-emerald-400 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:border-emerald-700 dark:text-emerald-300"
                                : "border-border bg-muted/50 text-muted-foreground hover:bg-muted"
                            }`}
                          >
                            {busy ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : lang.is_active ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3" />
                            )}
                            {lang.is_active ? "Actif" : "Masqué"}
                          </button>

                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            onClick={() => startEdit(lang)}
                            title="Modifier"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            disabled={busy}
                            className="h-7 w-7 text-rose-600 hover:text-rose-700"
                            onClick={() => handleDelete(lang)}
                            title="Supprimer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Add / Edit Form + 1-click Presets */}
          <form
            onSubmit={handleSave}
            className="lg:col-span-6 space-y-3 rounded-2xl border border-border bg-muted/20 p-4 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-extrabold flex items-center gap-1.5">
                <Plus className="h-4 w-4 text-indigo-500" />
                {form.id ? `Modifier « ${form.name} »` : "Ajouter un langage"}
              </h4>
              {form.id && (
                <button
                  type="button"
                  onClick={() => setForm(EMPTY_FORM)}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  Annuler édition
                </button>
              )}
            </div>

            {/* 1-click Preset chips */}
            {!form.id && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                  <Sparkles className="h-3 w-3 text-amber-500" />
                  Modèles pré-configurés en 1 clic :
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((p) => {
                    const exists = languages.some((l) => l.slug === p.slug);
                    return (
                      <button
                        key={p.slug}
                        type="button"
                        disabled={exists}
                        onClick={() => applyPreset(p)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                          exists
                            ? "border-border bg-muted/40 text-muted-foreground opacity-50 cursor-not-allowed"
                            : "border-indigo-300/80 bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/20 dark:border-indigo-800 dark:text-indigo-300"
                        }`}
                      >
                        {exists && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                        + {p.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium mb-1">Nom *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ex: JavaScript"
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Slug</label>
                <input
                  type="text"
                  value={form.slug}
                  onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
                  placeholder="javascript"
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Extension *</label>
                <input
                  type="text"
                  required
                  value={form.file_extension}
                  onChange={(e) => setForm((f) => ({ ...f, file_extension: e.target.value }))}
                  placeholder=".js"
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium mb-1">Coloration syntaxique *</label>
                <select
                  value={form.editor_mode}
                  onChange={(e) => setForm((f) => ({ ...f, editor_mode: e.target.value }))}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
                >
                  {EDITOR_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium mb-1">Mode d&apos;exécution *</label>
                <select
                  value={form.execution_mode}
                  onChange={(e) => setForm((f) => ({ ...f, execution_mode: e.target.value }))}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
                >
                  {EXECUTION_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
              {form.execution_mode === "piston_api" && (
                <div>
                  <label className="block text-[11px] font-medium mb-1">Runtime Piston</label>
                  <input
                    type="text"
                    value={form.piston_runtime}
                    onChange={(e) => setForm((f) => ({ ...f, piston_runtime: e.target.value }))}
                    placeholder="c, java, python..."
                    className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] font-medium mb-1">Ordre</label>
                <input
                  type="number"
                  min="1"
                  value={form.order_index}
                  onChange={(e) => setForm((f) => ({ ...f, order_index: e.target.value }))}
                  placeholder="1"
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer pb-1.5">
                <input
                  type="checkbox"
                  checked={Boolean(form.is_active)}
                  onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                />
                Actif pour les élèves
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-medium mb-1">
                Code de départ (`starter_code`)
              </label>
              <textarea
                rows={6}
                value={form.starter_code}
                onChange={(e) => setForm((f) => ({ ...f, starter_code: e.target.value }))}
                placeholder="Code affiché automatiquement lorsque l'élève sélectionne ce langage..."
                className="w-full rounded-lg border border-input bg-background px-2.5 py-2 font-mono text-xs"
              />
            </div>

            <Button type="submit" disabled={saving} className="w-full rounded-xl" size="sm">
              {saving ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="mr-1.5 h-3.5 w-3.5" />
              )}
              {form.id ? "Enregistrer les modifications" : "Ajouter ce langage"}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
