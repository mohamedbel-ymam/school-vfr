import React, { useCallback, useEffect, useState } from "react";
import {
  BookMarked,
  Eye,
  EyeOff,
  LifeBuoy,
  Lightbulb,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import SimpleMarkdownBlock from "./SimpleMarkdownBlock";

const DEFAULT_HINT_XP = { 1: 10, 2: 15, 3: 20 };

/**
 * Reusable CRUD editor for `academy_help_resources`:
 * - type="debug_guide" : Session-level Debug Center guides (attached to `sessionId`)
 * - type="session_doc" : Paid targeted documentation cards for the session's tasks (attached to `sessionId`)
 * - type="task_hint"   : Progressive task hints Level 1/2/3 (attached to `taskId`)
 *
 * NOTE: Intentionally uses `<div>` instead of `<form>` so it can be embedded inside
 * modal forms without causing nested HTML form submissions.
 */
export default function AcademyHelpEditorSection({
  type = "debug_guide",
  sessionId,
  taskId = null,
  onChanged,
}) {
  const isHint = type === "task_hint";
  const isDoc = type === "session_doc";

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [preview, setPreview] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [level, setLevel] = useState(1);
  const [xpCost, setXpCost] = useState(isDoc ? 15 : 10);
  const [content, setContent] = useState("");

  const resetForm = useCallback(
    (existingItems = items) => {
      setEditingId(null);
      setTitle("");
      setPreview(false);
      if (isHint) {
        const nextLevel = Math.min(3, (existingItems?.length || 0) + 1);
        setLevel(nextLevel);
        setXpCost(DEFAULT_HINT_XP[nextLevel] ?? 15);
      } else {
        setLevel(1);
        setXpCost(isDoc ? 15 : 10);
      }
      setContent("");
    },
    [isHint, isDoc, items]
  );

  const fetchItems = useCallback(async () => {
    if (!sessionId) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await academyApi.getSessionHelpResources(sessionId);
      const list = isHint
        ? (res.data?.task_hints || []).filter(
            (h) => Number(h.academy_session_task_id) === Number(taskId)
          )
        : isDoc
        ? res.data?.session_docs || []
        : res.data?.debug_guides || [];
      setItems(list);
      if (!editingId) {
        if (isHint) {
          const nextLevel = Math.min(3, list.length + 1);
          setLevel(nextLevel);
          setXpCost(DEFAULT_HINT_XP[nextLevel] ?? 15);
        } else {
          setXpCost(isDoc ? 15 : 10);
        }
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Impossible de charger les ressources d'aide."
      );
    } finally {
      setLoading(false);
    }
  }, [sessionId, taskId, isHint, isDoc, editingId]);

  useEffect(() => {
    setEditingId(null);
    setTitle("");
    setContent("");
    setPreview(false);
    fetchItems();
  }, [sessionId, taskId, type]); // eslint-disable-line react-hooks/exhaustive-deps

  const startEdit = (item) => {
    setEditingId(item.id);
    setTitle(item.title || "");
    setLevel(Number(item.level || 1));
    setXpCost(Number(item.xp_cost ?? (isDoc ? 15 : 10)));
    setContent(item.content || "");
    setPreview(false);
  };

  const handleSave = async () => {
    if (!title.trim() || !content.trim()) {
      toast.error("Renseignez le titre et le contenu Markdown.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        type,
        title: title.trim(),
        content: content.trim(),
        level: isHint ? Number(level) || 1 : 1,
        xp_cost: Math.max(0, Number(xpCost) || 0),
        academy_session_id: isHint ? undefined : Number(sessionId),
        academy_session_task_id: isHint ? Number(taskId) : undefined,
      };

      if (editingId) {
        await academyApi.updateHelpResource(editingId, payload);
        toast.success(
          isHint
            ? "Indice mis à jour."
            : isDoc
            ? "Fiche de documentation mise à jour."
            : "Guide de débogage mis à jour."
        );
      } else {
        await academyApi.createHelpResource(payload);
        toast.success(
          isHint
            ? "Indice progressif ajouté !"
            : isDoc
            ? "Fiche de documentation (XP) ajoutée !"
            : "Guide de débogage ajouté !"
        );
      }

      setEditingId(null);
      setTitle("");
      setContent("");
      setPreview(false);
      await fetchItems();
      if (onChanged) await onChanged();
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Erreur lors de l'enregistrement de l'aide."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Supprimer « ${item.title} » ?`)) return;
    setDeletingId(item.id);
    try {
      await academyApi.deleteHelpResource(item.id);
      toast.success("Ressource supprimée.");
      if (editingId === item.id) {
        resetForm();
      }
      await fetchItems();
      if (onChanged) await onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de supprimer cette ressource.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-3.5">
      <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200/80 bg-indigo-50/70 px-3 py-2 text-[11px] text-indigo-900 dark:border-indigo-900/70 dark:bg-indigo-950/35 dark:text-indigo-200">
        {isHint ? (
          <Lightbulb className="h-4 w-4 shrink-0 mt-0.5 text-amber-500" />
        ) : isDoc ? (
          <BookMarked className="h-4 w-4 shrink-0 mt-0.5 text-sky-600 dark:text-sky-400" />
        ) : (
          <LifeBuoy className="h-4 w-4 shrink-0 mt-0.5 text-indigo-500" />
        )}
        <div>
          {isHint ? (
            <>
              <strong>Indices progressifs à XP</strong> : l'élève débloque l'Indice 1 avant le 2, puis le 3 (sans copier-coller la solution). Fermés par défaut jusqu'à votre ouverture en <em>Mode Séance</em>.
            </>
          ) : isDoc ? (
            <>
              <strong>Documentation ciblée de la séance (payante en XP)</strong> : fiches de syntaxe et d'utilisation adaptées aux quêtes (ex : balise <code>&lt;a&gt;</code> et attribut <code>href</code>). L'élève paie avec son crédit XP pour les consulter, dans l'Académie et l'Espace Informatique.
            </>
          ) : (
            <>
              <strong>Centre de Débogage de la séance</strong> : guides d'erreurs fréquentes payables en XP. Masqué par défaut tant que vous ne l'ouvrez pas pour le groupe en <em>Mode Séance</em>.
            </>
          )}
        </div>
      </div>

      {/* Existing items list */}
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-5 text-xs text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
          Chargement des ressources...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
          {isHint
            ? "Aucun indice configuré pour cette tâche. Ajoutez l'Indice 1 ci-dessous."
            : isDoc
            ? "Aucune fiche de documentation ciblée pour cette séance. Ajoutez-en une ci-dessous."
            : "Aucun guide de débogage configuré pour cette séance. Ajoutez votre premier guide ci-dessous."}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div
              key={item.id}
              className={`flex items-start justify-between gap-2.5 rounded-xl border p-3 transition ${
                editingId === item.id
                  ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30"
                  : "border-border bg-background"
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {isHint && (
                    <span className="rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-violet-700 dark:text-violet-300">
                      Indice {item.level}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
                    <Trophy className="h-2.5 w-2.5" /> -{item.xp_cost} XP
                  </span>
                  <span className="text-xs font-bold text-foreground truncate">
                    {item.title}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground line-clamp-2 font-mono">
                  {item.content}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => startEdit(item)}
                  title="Modifier"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={deletingId === item.id}
                  className="h-7 w-7 text-red-600 hover:text-red-700"
                  onClick={() => handleDelete(item)}
                  title="Supprimer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Inline Add / Edit Box (NOT a <form> to avoid nested forms) */}
      <div className="rounded-xl border border-border bg-muted/25 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-extrabold flex items-center gap-1.5">
            <Plus className="h-3.5 w-3.5 text-indigo-500" />
            {editingId
              ? isHint
                ? "Modifier l'indice"
                : isDoc
                ? "Modifier la fiche de documentation"
                : "Modifier le guide de débogage"
              : isHint
              ? "Ajouter un indice progressif"
              : isDoc
              ? "Ajouter une fiche de documentation (XP)"
              : "Ajouter un guide de débogage"}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreview((p) => !p)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-background px-2 py-1 text-[10px] font-semibold text-muted-foreground hover:text-foreground"
            >
              {preview ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
              {preview ? "Éditer" : "Aperçu"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={() => resetForm()}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 hover:underline"
              >
                <X className="h-3 w-3" /> Annuler
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <div className={isHint ? "sm:col-span-6" : "sm:col-span-9"}>
            <label className="block text-[11px] font-medium mb-1">Titre *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isHint
                  ? "Ex: Indice 1 : Découper la logique en 3 cas"
                  : isDoc
                  ? "Ex: Balise <a> : créer des liens & usages de href"
                  : "Ex: Comprendre IndentationError en Python"
              }
              className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
            />
          </div>

          {isHint && (
            <div className="sm:col-span-3">
              <label className="block text-[11px] font-medium mb-1">Niveau *</label>
              <select
                value={level}
                onChange={(e) => {
                  const lvl = Number(e.target.value);
                  setLevel(lvl);
                  if (!editingId && DEFAULT_HINT_XP[lvl]) {
                    setXpCost(DEFAULT_HINT_XP[lvl]);
                  }
                }}
                className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
              >
                <option value={1}>Niveau 1</option>
                <option value={2}>Niveau 2</option>
                <option value={3}>Niveau 3</option>
              </select>
            </div>
          )}

          <div className="sm:col-span-3">
            <label className="block text-[11px] font-medium mb-1">Coût XP *</label>
            <input
              type="number"
              min="0"
              max="500"
              step="5"
              value={xpCost}
              onChange={(e) => setXpCost(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs font-bold"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium mb-1">
            Contenu Markdown (blocs ```python ou ```html supportés) *
          </label>
          {preview ? (
            <div className="min-h-[100px] rounded-xl border border-border bg-background p-3">
              {content.trim() ? (
                <SimpleMarkdownBlock content={content} />
              ) : (
                <p className="text-xs italic text-muted-foreground">Aucun contenu à prévisualiser.</p>
              )}
            </div>
          ) : (
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                isHint
                  ? "Donne une piste méthodologique sans copier-coller la solution complète..."
                  : isDoc
                  ? "### Syntaxe de la balise <a>\n```html\n<a href=\"https://exemple.com\">Texte du lien</a>\n```"
                  : "### Pourquoi cette erreur arrive ?\nExplique la cause et montre un mini exemple corrigé :\n```python\nif age >= 18:\n    print(\"Majeur\")\n```"
              }
              className="w-full rounded-lg border border-input bg-background px-2.5 py-2 font-mono text-xs"
            />
          )}
        </div>

        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            disabled={saving}
            onClick={handleSave}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white"
          >
            {saving ? (
              <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="mr-1.5 h-3.5 w-3.5" />
            )}
            {editingId
              ? "Mettre à jour"
              : isHint
              ? "Ajouter l'indice"
              : isDoc
              ? "Ajouter la fiche doc"
              : "Ajouter le guide"}
          </Button>
        </div>
      </div>
    </div>
  );
}
