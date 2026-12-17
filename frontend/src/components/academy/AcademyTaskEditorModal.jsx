import React, { useState } from "react";
import { X, Plus, Trash2, Pencil, Flame, Zap, CheckCircle2, Trophy, Save, Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import AcademyHelpEditorSection from "./AcademyHelpEditorSection";

const TIERS = [
  {
    id: "essentiel",
    label: "Essentiel",
    defaultXp: 20,
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800",
    Icon: CheckCircle2,
  },
  {
    id: "avance",
    label: "Avancé",
    defaultXp: 40,
    badge: "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800",
    Icon: Zap,
  },
  {
    id: "boss",
    label: "Défi Boss",
    defaultXp: 80,
    badge: "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800",
    Icon: Flame,
  },
];

const EMPTY_FORM = {
  id: null,
  title: "",
  description: "",
  tier: "essentiel",
  xp_reward: 20,
  starter_hint: "",
};

export default function AcademyTaskEditorModal({ session, open, onClose, onChanged }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  if (!open || !session) return null;

  const tasks = session.tasks || [];

  const startNewWithTier = (tierId) => {
    const t = TIERS.find((x) => x.id === tierId) || TIERS[0];
    setForm({
      ...EMPTY_FORM,
      tier: t.id,
      xp_reward: t.defaultXp,
    });
  };

  const startEdit = (task) => {
    setForm({
      id: task.id,
      title: task.title || "",
      description: task.description || "",
      tier: task.tier || "essentiel",
      xp_reward: task.xp_reward ?? 20,
      starter_hint: task.starter_hint || "",
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      toast.error("Renseignez le titre et l'énoncé de la tâche.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        tier: form.tier,
        xp_reward: Number(form.xp_reward) || 20,
        starter_hint: form.starter_hint.trim() || null,
      };

      if (form.id) {
        await academyApi.updateTask(form.id, payload);
        toast.success("Tâche mise à jour.");
      } else {
        await academyApi.createTask(session.id, payload);
        toast.success("Tâche ajoutée à la séance !");
      }

      setForm(EMPTY_FORM);
      await onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors de l'enregistrement de la tâche.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (task) => {
    if (!window.confirm(`Supprimer la tâche « ${task.title} » ?`)) return;
    try {
      await academyApi.deleteTask(task.id);
      toast.success("Tâche supprimée.");
      if (form.id === task.id) setForm(EMPTY_FORM);
      await onChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "Impossible de supprimer cette tâche.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold">
              Tâches pratiques — Séance #{session.order_index} : {session.title}
            </h3>
            <p className="text-xs text-muted-foreground">
              Ajoutez autant de tâches que souhaité par palier (Essentiel → Avancé → Défis Boss illimités).
            </p>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 overflow-y-auto p-5">
          {/* Left: Existing tasks list grouped by tier */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {TIERS.map((t) => (
                <Button
                  key={t.id}
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => startNewWithTier(t.id)}
                  className="text-xs"
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  + {t.label} ({t.defaultXp} XP)
                </Button>
              ))}
            </div>

            {tasks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                Aucune tâche pratique dans cette séance. Utilisez le formulaire à droite pour créer les paliers Essentiel, Avancé et Défis Boss.
              </div>
            ) : (
              <div className="space-y-2.5">
                {TIERS.map((tier) => {
                  const tierTasks = tasks.filter((x) => x.tier === tier.id);
                  if (tierTasks.length === 0) return null;
                  const TierIcon = tier.Icon;
                  return (
                    <div key={tier.id} className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <TierIcon className="h-3.5 w-3.5" />
                        <span>
                          {tier.label} ({tierTasks.length})
                        </span>
                      </div>
                      {tierTasks.map((task) => (
                        <div
                          key={task.id}
                          className={`flex items-start justify-between gap-3 rounded-xl border p-3 transition ${
                            form.id === task.id
                              ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30"
                              : "border-border bg-background"
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold ${tier.badge}`}>
                                {tier.label}
                              </span>
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                <Trophy className="h-3 w-3" /> +{task.xp_reward} XP
                              </span>
                              {Array.isArray(task.hints) && task.hints.length > 0 && (
                                <span
                                  title={`${task.hints.length} indice(s) progressif(s) configuré(s)`}
                                  className="inline-flex items-center gap-0.5 rounded-md bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300"
                                >
                                  <Lightbulb className="h-2.5 w-2.5" /> {task.hints.length}
                                </span>
                              )}
                              <span className="text-xs font-semibold">{task.title}</span>
                            </div>
                            <p className="text-xs text-muted-foreground whitespace-pre-line line-clamp-2">
                              {task.description}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => startEdit(task)}
                              title="Modifier"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-red-600 hover:text-red-700"
                              onClick={() => handleDelete(task)}
                              title="Supprimer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Add/Edit task form + Progressive XP Hints section */}
          <div className="lg:col-span-5 space-y-4 h-fit">
          <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold">
                {form.id ? "Modifier la tâche" : "Nouvelle tâche pratique"}
              </h4>
              {form.id && (
                <button
                  type="button"
                  className="text-xs text-indigo-600 hover:underline"
                  onClick={() => setForm(EMPTY_FORM)}
                >
                  Annuler édition
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium mb-1">Palier *</label>
                <select
                  value={form.tier}
                  onChange={(e) => {
                    const nextTier = e.target.value;
                    const t = TIERS.find((x) => x.id === nextTier);
                    setForm((prev) => ({
                      ...prev,
                      tier: nextTier,
                      xp_reward: prev.id ? prev.xp_reward : t?.defaultXp ?? prev.xp_reward,
                    }));
                  }}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
                >
                  {TIERS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Récompense XP *</label>
                <input
                  type="number"
                  min="5"
                  max="1000"
                  step="5"
                  value={form.xp_reward}
                  onChange={(e) => setForm((prev) => ({ ...prev, xp_reward: e.target.value }))}
                  className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs font-semibold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Titre de la quête *</label>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Ex: Créer un générateur de mot de passe"
                className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Consigne / Description *</label>
              <textarea
                rows={4}
                required
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Décrivez clairement l'objectif, le résultat attendu et les bonus éventuels..."
                className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Indice de démarrage (optionnel)</label>
              <input
                type="text"
                value={form.starter_hint}
                onChange={(e) => setForm((prev) => ({ ...prev, starter_hint: e.target.value }))}
                placeholder="Ex: Pensez à utiliser une boucle for..."
                className="w-full rounded-lg border border-input bg-background px-2.5 py-1.5 text-xs"
              />
            </div>

            <Button type="submit" disabled={saving} className="w-full rounded-xl" size="sm">
              <Save className="mr-1.5 h-3.5 w-3.5" />
              {saving ? "Enregistrement..." : form.id ? "Enregistrer les modifications" : "Ajouter la tâche"}
            </Button>
          </form>

          {/* Progressive XP Hints Manager for the selected task */}
          <div className="rounded-xl border border-border bg-muted/15 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold">
              <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
              Aides & Indices progressifs (XP)
            </div>
            {form.id ? (
              <AcademyHelpEditorSection
                type="task_hint"
                sessionId={session.id}
                taskId={form.id}
                onChanged={onChanged}
              />
            ) : (
              <p className="text-[11px] text-muted-foreground">
                Cliquez sur l'icône ✏️ d'une tâche existante (ou créez-la d'abord) pour configurer ses indices progressifs à XP (Niveau 1, 2, 3).
              </p>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
}
