import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  Crown,
  Lightbulb,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldAlert,
  Trophy,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "../../../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../../ui/card";

const TIER_META = {
  essentiel: {
    label: "Essentiel",
    cls: "border-emerald-300 bg-emerald-500/10 text-emerald-700 dark:border-emerald-700 dark:text-emerald-300",
    Icon: CheckCircle2,
  },
  avance: {
    label: "Avancé",
    cls: "border-violet-300 bg-violet-500/10 text-violet-700 dark:border-violet-700 dark:text-violet-300",
    Icon: Zap,
  },
  boss: {
    label: "Défi Boss",
    cls: "border-amber-400 bg-amber-500/15 text-amber-800 dark:border-amber-600 dark:text-amber-300",
    Icon: Crown,
  },
};

const QUICK_FEEDBACKS = [
  "Presque ! Relis bien la consigne.",
  "Vérifie la fermeture de tes balises / parenthèses.",
  "Ajoute le cas limite demandé puis renvoie.",
];

const QUICK_FRAUD_REASONS = [
  "Copier-coller du code d'un camarade.",
  "Code généré par IA sans compréhension.",
  "Travail recopié / fraude constatée en classe.",
];

/**
 * Onglet 3 — File de Validation Rapide (1 clic Valider +XP, Renvoyer avec délai 5 min, ou Fraude -2× XP).
 */
export default function ValidationQueueTab({
  queue,
  reviewingId,
  onValidate,
  onReject,
  onFraud,
  onLiftFraud,
}) {
  const [rejectingId, setRejectingId] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [fraudId, setFraudId] = useState(null);
  const [fraudReason, setFraudReason] = useState("");
  const [fraudBaseXp, setFraudBaseXp] = useState(50);

  const handleConfirmReject = async (sub) => {
    if (!feedback.trim()) {
      toast.error("Saisissez un court commentaire pour guider l'élève.");
      return;
    }
    const ok = await onReject(sub, feedback.trim());
    if (ok) {
      setRejectingId(null);
      setFeedback("");
    }
  };

  const handleConfirmFraud = async (sub) => {
    if (!onFraud) return;
    if (!fraudReason.trim()) {
      toast.error("Indiquez le motif de la fraude pour l'historique et l'élève.");
      return;
    }
    const base = Math.max(1, Number(fraudBaseXp) || Number(sub.task_xp) || 50);
    const ok = await onFraud(sub, fraudReason.trim(), base);
    if (ok) {
      setFraudId(null);
      setFraudReason("");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Main Pending Queue (FIFO) */}
      <div className="lg:col-span-8 space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-extrabold flex items-center gap-2">
            <span>File d'attente ({queue.pending_count})</span>
            {queue.pending_count > 0 && (
              <span className="inline-flex h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
            )}
          </h2>
          <span className="text-[11px] text-muted-foreground">
            Ordre d'arrivée (FIFO) · Auto-actualisé toutes les 4s
          </span>
        </div>

        {queue.pending.length === 0 ? (
          <Card className="rounded-3xl border-dashed">
            <CardContent className="p-12 text-center space-y-2">
              <CheckCircle2 className="mx-auto h-9 w-9 text-emerald-500/70" />
              <p className="text-sm font-bold">File vide — tous les élèves sont à jour !</p>
              <p className="text-xs text-muted-foreground">
                Dès qu’un élève clique sur « Soumettre au professeur », sa carte apparaît ici instantanément.
              </p>
            </CardContent>
          </Card>
        ) : (
          <AnimatePresence>
            {queue.pending.map((sub) => {
              const tier = TIER_META[sub.task_tier] || TIER_META.essentiel;
              const TierIcon = tier.Icon;
              const isRejecting = rejectingId === sub.id;
              const isFraudOpen = fraudId === sub.id;
              const isBusy = reviewingId === sub.id;
              const previewPenalty = Math.max(1, Number(fraudBaseXp) || Number(sub.task_xp) || 50) * 2;

              return (
                <motion.div
                  key={sub.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 30, scale: 0.96 }}
                  className={`rounded-3xl border bg-card p-4 sm:p-5 shadow-xs space-y-3 ${
                    sub.task_tier === "boss"
                      ? "border-amber-400/80 dark:border-amber-600/70"
                      : "border-indigo-200/80 dark:border-indigo-900/80"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm sm:text-base font-extrabold">{sub.student_name}</span>
                        {sub.group_name && (
                          <span className="rounded-lg bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {sub.group_name}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                          <Clock className="h-3 w-3" /> {sub.submitted_time}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[10px] font-extrabold uppercase ${tier.cls}`}
                        >
                          <TierIcon className="h-3 w-3" /> {tier.label}
                        </span>
                        <span className="text-xs sm:text-sm font-bold text-foreground">
                          {sub.task_title}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-0.5 text-xs font-black text-amber-700 dark:text-amber-300">
                          <Trophy className="h-3 w-3" /> +{sub.task_xp} XP
                        </span>
                        {Number(sub.hints_used_count || 0) > 0 && (
                          <span
                            title="Nombre d'indices débloqués en XP par l'élève sur cette tâche"
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-300/80 bg-violet-500/10 px-2 py-0.5 text-[11px] font-bold text-violet-700 dark:border-violet-700/70 dark:text-violet-300"
                          >
                            <Lightbulb className="h-3 w-3" /> {sub.hints_used_count}{" "}
                            {Number(sub.hints_used_count) > 1 ? "aides" : "aide"}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* 1-Click Action Buttons */}
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => onValidate(sub)}
                        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs"
                      >
                        <CheckCircle2 className="mr-1.5 h-4 w-4" />
                        Valider (+{sub.task_xp} XP)
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        variant={isRejecting ? "secondary" : "outline"}
                        disabled={isBusy}
                        onClick={() => {
                          setFraudId(null);
                          setRejectingId(isRejecting ? null : sub.id);
                          setFeedback("");
                        }}
                        className="rounded-xl"
                      >
                        <MessageSquare className="mr-1.5 h-3.5 w-3.5" />
                        Renvoyer
                      </Button>

                      {onFraud && (
                        <Button
                          type="button"
                          size="sm"
                          variant={isFraudOpen ? "destructive" : "outline"}
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingId(null);
                            if (isFraudOpen) {
                              setFraudId(null);
                            } else {
                              setFraudId(sub.id);
                              setFraudBaseXp(Number(sub.task_xp) || 50);
                              setFraudReason(QUICK_FRAUD_REASONS[0]);
                            }
                          }}
                          className={`rounded-xl font-bold ${
                            !isFraudOpen
                              ? "border-red-300 text-red-700 hover:bg-red-50 hover:text-red-800 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/40"
                              : ""
                          }`}
                        >
                          <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                          Fraude (-{Number(sub.task_xp || 0) * 2} XP)
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Student Submission Code / Render Preview */}
                  {sub.submission_text ? (
                    <pre className="max-h-52 overflow-auto rounded-2xl border border-[#2D2D30] bg-[#1E1E1E] p-3.5 font-mono text-xs text-[#D4D4D4] whitespace-pre-wrap leading-relaxed">
                      {sub.submission_text}
                    </pre>
                  ) : (
                    <div className="rounded-xl bg-muted/40 px-3 py-2 text-xs italic text-muted-foreground">
                      Demande de vérification directe sur poste (aucun code collé).
                    </div>
                  )}

                  {/* Quick Feedback Drawer */}
                  <AnimatePresence>
                    {isRejecting && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden space-y-2 pt-1"
                      >
                        <div className="flex flex-wrap gap-1.5">
                          {QUICK_FEEDBACKS.map((chip) => (
                            <button
                              key={chip}
                              type="button"
                              onClick={() => setFeedback(chip)}
                              className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] hover:bg-muted transition"
                            >
                              {chip}
                            </button>
                          ))}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <input
                            type="text"
                            value={feedback}
                            onChange={(e) => setFeedback(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleConfirmReject(sub);
                              }
                            }}
                            placeholder="Votre commentaire de correction (l'élève attendra 5 min avant de renvoyer)..."
                            className="flex-1 min-w-[220px] rounded-xl border border-input bg-background px-3 py-2 text-xs"
                          />
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={isBusy}
                            onClick={() => handleConfirmReject(sub)}
                            className="rounded-xl"
                          >
                            <Send className="mr-1.5 h-3.5 w-3.5" />
                            Renvoyer (délai 5 min)
                          </Button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Fraud Sanction Drawer (×2 XP, negative balance allowed) */}
                  <AnimatePresence>
                    {isFraudOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="overflow-hidden"
                      >
                        <div className="rounded-2xl border-2 border-red-400/80 bg-red-50/90 p-3.5 space-y-2.5 dark:border-red-800 dark:bg-red-950/40">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-extrabold text-red-800 dark:text-red-200">
                              <ShieldAlert className="h-4 w-4" />
                              Sanction Fraude — Retrait immédiat ×2 XP (solde négatif autorisé)
                            </span>
                            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-black text-white">
                              -{previewPenalty} XP
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            {QUICK_FRAUD_REASONS.map((chip) => (
                              <button
                                key={chip}
                                type="button"
                                onClick={() => setFraudReason(chip)}
                                className="rounded-full border border-red-300 bg-background px-2.5 py-1 text-[11px] text-red-900 hover:bg-red-100/70 dark:border-red-800 dark:text-red-200 transition"
                              >
                                {chip}
                              </button>
                            ))}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <div className="flex items-center gap-1.5">
                              <label className="text-[11px] font-bold text-red-900 dark:text-red-200">
                                XP de base :
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="2000"
                                value={fraudBaseXp}
                                onChange={(e) => setFraudBaseXp(e.target.value)}
                                className="w-20 rounded-xl border border-red-300 bg-background px-2.5 py-1.5 text-xs font-extrabold text-center dark:border-red-800"
                              />
                            </div>
                            <input
                              type="text"
                              value={fraudReason}
                              onChange={(e) => setFraudReason(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleConfirmFraud(sub);
                                }
                              }}
                              placeholder="Motif de la fraude..."
                              className="flex-1 min-w-[200px] rounded-xl border border-red-300 bg-background px-3 py-1.5 text-xs dark:border-red-800"
                            />
                            <Button
                              type="button"
                              size="sm"
                              variant="destructive"
                              disabled={isBusy}
                              onClick={() => handleConfirmFraud(sub)}
                              className="rounded-xl font-extrabold"
                            >
                              <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
                              Sanctionner (-{previewPenalty} XP)
                            </Button>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              );
            })}
          </AnimatePresence>
        )}
      </div>

      {/* Recent Validations Sidebar */}
      <Card className="lg:col-span-4 rounded-3xl border-border/80 shadow-sm">
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-extrabold">Dernières validations</CardTitle>
          <CardDescription className="text-xs">Historique de cette séance</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 max-h-[540px] overflow-y-auto">
          {queue.recent_reviewed.length === 0 ? (
            <p className="text-xs text-muted-foreground py-6 text-center">
              Aucune quête validée pour l'instant.
            </p>
          ) : (
            queue.recent_reviewed.map((sub) => (
              <div
                key={sub.id}
                className={`rounded-2xl border p-3 text-xs space-y-1 ${
                  sub.is_fraud
                    ? "border-red-300/80 bg-red-50/40 dark:border-red-900 dark:bg-red-950/20"
                    : "border-border/70 bg-background"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold truncate">{sub.student_name}</span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                      sub.status === "validated"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : sub.is_fraud
                        ? "bg-red-600 text-white"
                        : "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                    }`}
                  >
                    {sub.status === "validated"
                      ? `+${sub.xp_awarded} XP ✅`
                      : sub.is_fraud
                      ? `Fraude -${sub.fraud_penalty_xp} XP`
                      : "À corriger"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] text-muted-foreground truncate">{sub.task_title}</div>
                  {Number(sub.hints_used_count || 0) > 0 && (
                    <span className="shrink-0 inline-flex items-center gap-0.5 rounded-md bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-bold text-violet-700 dark:text-violet-300">
                      <Lightbulb className="h-2.5 w-2.5" /> {sub.hints_used_count}
                    </span>
                  )}
                </div>
                {sub.teacher_feedback && (
                  <div className="text-[11px] italic text-muted-foreground">« {sub.teacher_feedback} »</div>
                )}
                {sub.is_fraud && onLiftFraud && (
                  <div className="pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={reviewingId === sub.id}
                      onClick={() => onLiftFraud(sub)}
                      className="h-7 w-full rounded-lg border-emerald-400/70 bg-emerald-500/10 text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/20 dark:border-emerald-700 dark:text-emerald-300"
                    >
                      <RotateCcw className="mr-1.5 h-3 w-3" />
                      Lever la fraude (+{sub.fraud_penalty_xp || 0} XP)
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
