import React, { useEffect, useState } from "react";
import { X, Save, Brain, Presentation, BookOpen, LifeBuoy, BookMarked } from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import AcademyHelpEditorSection from "./AcademyHelpEditorSection";

export default function AcademySessionEditorModal({ trackId, session, open, onClose, onSaved }) {
  const [tab, setTab] = useState("general");
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState("");
  const [orderIndex, setOrderIndex] = useState("1");
  const [durationMinutes, setDurationMinutes] = useState("90");

  // Logic Riddle (5 min, no code)
  const [riddleTitle, setRiddleTitle] = useState("");
  const [riddlePrompt, setRiddlePrompt] = useState("");
  const [riddleAnswers, setRiddleAnswers] = useState("");
  const [riddleHints, setRiddleHints] = useState("");
  const [riddleExplanation, setRiddleExplanation] = useState("");
  const [riddleXp, setRiddleXp] = useState("30");

  // Private 15-min teacher guide (NEVER visible to students)
  const [guideMarkdown, setGuideMarkdown] = useState("");
  const [guideLiveCode, setGuideLiveCode] = useState("");
  const [guidePitfalls, setGuidePitfalls] = useState("");
  const [guideSteps, setGuideSteps] = useState([]);

  // Student synthetic memo (Markdown)
  const [studentMemo, setStudentMemo] = useState("");

  useEffect(() => {
    if (!open) return;
    setTab("general");
    if (session) {
      setTitle(session.title || "");
      setOrderIndex(String(session.order_index ?? 1));
      setDurationMinutes(String(session.duration_minutes ?? 90));

      const r = session.logic_riddle || {};
      setRiddleTitle(r.title || "");
      setRiddlePrompt(r.question || r.prompt || "");
      setRiddleAnswers(Array.isArray(r.accepted_answers) ? r.accepted_answers.join(", ") : "");
      setRiddleHints(
        Array.isArray(r.hints) && r.hints.length > 0
          ? r.hints.join("\n")
          : r.hint || ""
      );
      setRiddleExplanation(r.explanation || "");
      setRiddleXp(String(r.xp_reward ?? 30));

      const g = session.teacher_guide || {};
      setGuideMarkdown(g.markdown || "");
      setGuideLiveCode(g.live_demo_code || g.live_code_example || "");
      setGuidePitfalls(Array.isArray(g.common_pitfalls) ? g.common_pitfalls.join("\n") : "");
      setGuideSteps(Array.isArray(g.steps) ? g.steps : []);
      setStudentMemo(session.student_memo || "");
    } else {
      setTitle("");
      setOrderIndex("1");
      setDurationMinutes("90");
      setRiddleTitle("");
      setRiddlePrompt("");
      setRiddleAnswers("");
      setRiddleHints("");
      setRiddleExplanation("");
      setRiddleXp("30");
      setGuideMarkdown("");
      setGuideLiveCode("");
      setGuidePitfalls("");
      setGuideSteps([]);
      setStudentMemo("");
    }
  }, [open, session]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Le titre de la séance est requis.");
      return;
    }

    const acceptedAnswers = riddleAnswers
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const hints = riddleHints
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const pitfalls = guidePitfalls
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: title.trim(),
      order_index: Number(orderIndex) || 1,
      duration_minutes: Number(durationMinutes) || 90,
      logic_riddle: riddlePrompt.trim()
        ? {
            title: riddleTitle.trim() || "Énigme logique du jour",
            question: riddlePrompt.trim(),
            prompt: riddlePrompt.trim(),
            accepted_answers: acceptedAnswers,
            hint: hints[0] || null,
            hints,
            explanation: riddleExplanation.trim() || null,
            case_sensitive: false,
            xp_reward: Number(riddleXp) || 30,
            duration_seconds: 300,
          }
        : null,
      teacher_guide:
        guideMarkdown.trim() || guideLiveCode.trim() || pitfalls.length > 0 || guideSteps.length > 0
          ? {
              duration_minutes: 15,
              steps: guideSteps,
              markdown: guideMarkdown.trim(),
              live_demo_code: guideLiveCode,
              live_code_example: guideLiveCode,
              common_pitfalls: pitfalls,
            }
          : null,
      student_memo: studentMemo.trim() || null,
    };

    setSaving(true);
    try {
      if (session?.id) {
        await academyApi.updateSession(session.id, payload);
        toast.success("Séance mise à jour.");
      } else {
        await academyApi.createSession(trackId, payload);
        toast.success("Séance créée !");
      }
      await onSaved();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "Erreur lors de l'enregistrement de la séance.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
          <h3 className="text-base font-bold">
            {session ? `Modifier la séance #${session.order_index}` : "Nouvelle séance d'informatique (1h30)"}
          </h3>
          <Button type="button" variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-1 border-b border-border bg-muted/30 px-5 py-2">
          {[
            { id: "general", label: "Général", Icon: BookOpen },
            { id: "riddle", label: "Énigme Logique (5 min)", Icon: Brain },
            { id: "guide", label: "Support Prof Privé (15 min)", Icon: Presentation },
            { id: "memo", label: "Fiche Mémo Élève", Icon: BookOpen },
            { id: "docs", label: "Documentation (XP)", Icon: BookMarked },
            { id: "debug", label: "Aides & Débogage (XP)", Icon: LifeBuoy },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === id
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === "general" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1">Titre de la séance *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex: Séance 1 — Variables, conditions et premier mini-jeu"
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Ordre dans le parcours</label>
                  <input
                    type="number"
                    min="1"
                    value={orderIndex}
                    onChange={(e) => setOrderIndex(e.target.value)}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Durée (minutes)</label>
                  <input
                    type="number"
                    min="15"
                    max="240"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          )}

          {tab === "riddle" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Titre de l'énigme (sans code)</label>
                  <input
                    type="text"
                    value={riddleTitle}
                    onChange={(e) => setRiddleTitle(e.target.value)}
                    placeholder="Ex: Les 3 interrupteurs"
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Points XP</label>
                  <input
                    type="number"
                    min="5"
                    max="500"
                    value={riddleXp}
                    onChange={(e) => setRiddleXp(e.target.value)}
                    className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Énoncé de l'énigme purement logique</label>
                <textarea
                  rows={4}
                  value={riddlePrompt}
                  onChange={(e) => setRiddlePrompt(e.target.value)}
                  placeholder="Énoncé projeté en début de séance pendant 5 min pour casser la fatigue..."
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">
                  Réponses acceptées (séparées par des virgules — jamais exposées aux élèves)
                </label>
                <input
                  type="text"
                  value={riddleAnswers}
                  onChange={(e) => setRiddleAnswers(e.target.value)}
                  placeholder="Ex: 42, quarante-deux"
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Indices optionnels (1 par ligne)</label>
                <textarea
                  rows={2}
                  value={riddleHints}
                  onChange={(e) => setRiddleHints(e.target.value)}
                  placeholder="Indice 1&#10;Indice 2"
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Explication de la solution (affichée après résolution)</label>
                <textarea
                  rows={2}
                  value={riddleExplanation}
                  onChange={(e) => setRiddleExplanation(e.target.value)}
                  placeholder="Explication logique projetée à la fin des 5 minutes..."
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          {tab === "guide" && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-300 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                Ce support de 15 min est <strong>strictement privé professeur</strong> : il n’est jamais renvoyé dans l’API élève.
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Plan de cours 15 min (Markdown)</label>
                <textarea
                  rows={6}
                  value={guideMarkdown}
                  onChange={(e) => setGuideMarkdown(e.target.value)}
                  placeholder="0-5 min : Accroche...&#10;5-12 min : Démonstration live...&#10;12-15 min : Lancement des quêtes..."
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Exemple à coder en direct</label>
                <textarea
                  rows={5}
                  value={guideLiveCode}
                  onChange={(e) => setGuideLiveCode(e.target.value)}
                  placeholder="# Exemple live coding 15 min"
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Pièges fréquents à signaler (1 par ligne)</label>
                <textarea
                  rows={3}
                  value={guidePitfalls}
                  onChange={(e) => setGuidePitfalls(e.target.value)}
                  placeholder="Oublier la balise fermante&#10;Oublier Ctrl+S"
                  className="w-full rounded-xl border border-input bg-background px-3 py-2 text-xs"
                />
              </div>
            </div>
          )}

          {tab === "memo" && (
            <div>
              <label className="block text-xs font-medium mb-1">
                Fiche Mémo synthétique élève (Markdown — toujours accessible en 1 clic)
              </label>
              <textarea
                rows={10}
                value={studentMemo}
                onChange={(e) => setStudentMemo(e.target.value)}
                placeholder="## L'essentiel à retenir&#10;- Syntaxe clé...&#10;- Erreurs fréquentes..."
                className="w-full rounded-xl border border-input bg-background px-3 py-2 font-mono text-xs"
              />
            </div>
          )}

          {tab === "docs" && (
            session?.id ? (
              <AcademyHelpEditorSection
                type="session_doc"
                sessionId={session.id}
                onChanged={onSaved}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Enregistrez d'abord cette séance pour lui associer des fiches de documentation payantes (XP).
              </div>
            )
          )}

          {tab === "debug" && (
            session?.id ? (
              <AcademyHelpEditorSection
                type="debug_guide"
                sessionId={session.id}
                onChanged={onSaved}
              />
            ) : (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Enregistrez d'abord cette séance pour pouvoir lui associer des guides de débogage à XP.
              </div>
            )
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-border px-5 py-3">
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            Annuler
          </Button>
          <Button type="submit" size="sm" disabled={saving}>
            <Save className="mr-1.5 h-3.5 w-3.5" />
            {saving ? "Enregistrement..." : "Enregistrer la séance"}
          </Button>
        </div>
      </form>
    </div>
  );
}
