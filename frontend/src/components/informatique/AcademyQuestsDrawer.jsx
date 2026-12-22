import React, { useEffect, useState } from "react";
import {
  BookMarked,
  BookOpen,
  CheckCircle2,
  Crown,
  ExternalLink,
  Gamepad2,
  Loader2,
  Lock,
  Trophy,
  Unlock,
  X,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { academyApi } from "../../services/api/AcademyApi";
import { Button } from "../ui/button";
import SimpleMarkdownBlock from "../academy/SimpleMarkdownBlock";

const TIER_BADGE = {
  essentiel: {
    label: "Essentiel",
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
    Icon: CheckCircle2,
  },
  avance: {
    label: "Avancé",
    cls: "bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30",
    Icon: Zap,
  },
  boss: {
    label: "Boss",
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40",
    Icon: Crown,
  },
};

/**
 * Tiroir latéral rapide permettant à l'élève de consulter l'énoncé de ses quêtes,
 * la Fiche Mémo ET la Documentation ciblée payante en XP directement depuis
 * l'Espace Informatique sans quitter l'éditeur ni perdre son travail.
 */
export default function AcademyQuestsDrawer({ open, onClose }) {
  const [loadingTracks, setLoadingTracks] = useState(false);
  const [tracks, setTracks] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [loadingSession, setLoadingSession] = useState(false);
  const [sessionData, setSessionData] = useState(null);
  const [studentXp, setStudentXp] = useState(0);
  const [viewMode, setViewMode] = useState("quests"); // quests | docs | memo
  const [confirmDocId, setConfirmDocId] = useState(null);
  const [unlockingDocId, setUnlockingDocId] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    setLoadingTracks(true);
    academyApi
      .studentTracks()
      .then((res) => {
        if (!alive) return;
        const list = res.data?.tracks || [];
        setTracks(list);
        if (res.data?.level_stats?.xp_points !== undefined) {
          setStudentXp(Number(res.data.level_stats.xp_points));
        }

        // Auto-select first unlocked session if none selected yet
        if (!selectedSessionId) {
          for (const t of list) {
            const firstUnlocked = (t.sessions || []).find((s) => s.unlocked);
            if (firstUnlocked) {
              setSelectedSessionId(firstUnlocked.id);
              break;
            }
          }
        }
      })
      .catch(() => {
        if (alive) setTracks([]);
      })
      .finally(() => {
        if (alive) setLoadingTracks(false);
      });
    return () => {
      alive = false;
    };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !selectedSessionId) return undefined;
    let alive = true;
    setLoadingSession(true);
    setConfirmDocId(null);
    academyApi
      .studentSession(selectedSessionId)
      .then((res) => {
        if (!alive) return;
        setSessionData(res.data?.session || null);
        if (res.data?.level_stats?.xp_points !== undefined) {
          setStudentXp(Number(res.data.level_stats.xp_points));
        }
      })
      .catch(() => {
        if (alive) setSessionData(null);
      })
      .finally(() => {
        if (alive) setLoadingSession(false);
      });
    return () => {
      alive = false;
    };
  }, [open, selectedSessionId]);

  const handleUnlockDoc = async (doc) => {
    setUnlockingDocId(doc.id);
    try {
      const res = await academyApi.unlockHelpResource(doc.id);
      const data = res.data?.data;
      toast.success(res.data?.message || "Documentation débloquée !");
      setConfirmDocId(null);
      if (data?.level_stats?.xp_points !== undefined) {
        setStudentXp(Number(data.level_stats.xp_points));
      }
      if (data?.resource) {
        setSessionData((prev) =>
          prev
            ? {
                ...prev,
                session_docs: (prev.session_docs || []).map((d) =>
                  d.id === data.resource.id ? data.resource : d
                ),
              }
            : prev
        );
      }
    } catch (err) {
      const msg =
        err.response?.data?.errors?.xp?.[0] ||
        err.response?.data?.message ||
        "Impossible de débloquer cette documentation.";
      toast.error(msg);
    } finally {
      setUnlockingDocId(null);
    }
  };

  if (!open) return null;

  const unlockedSessions = tracks.flatMap((t) =>
    (t.sessions || [])
      .filter((s) => s.unlocked)
      .map((s) => ({ ...s, trackTitle: t.title }))
  );

  const sessionDocs = sessionData?.session_docs || [];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-border bg-gradient-to-r from-indigo-950 to-slate-900 px-4 py-3.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/25 border border-indigo-400/30">
              <Gamepad2 className="h-4 w-4 text-indigo-200" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold truncate">
                Quêtes & Docs — Académie Pratique
              </h3>
              <p className="text-[11px] text-indigo-200/80 truncate">
                Lis ta consigne ou achète une fiche de syntaxe (XP) sans quitter l&apos;éditeur !
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-black ${
                studentXp < 0
                  ? "bg-red-500/30 text-red-200 border border-red-400/40"
                  : "bg-amber-400/20 text-amber-200 border border-amber-400/30"
              }`}
              title="Ton solde XP actuel"
            >
              <Trophy className="h-3 w-3" />
              {studentXp} XP
            </span>
            <a
              href="/élève/academie"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1.5 text-[11px] font-bold text-white transition"
              title="Ouvrir l'Académie dans un nouvel onglet pour soumettre"
            >
              <ExternalLink className="h-3 w-3" />
            </a>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onClose}
              className="h-8 w-8 text-white hover:bg-white/15"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Session Selector + Quests/Docs/Memo toggle */}
        <div className="border-b border-border bg-muted/30 px-4 py-2.5 space-y-2">
          {loadingTracks ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
              Chargement des séances déverrouillées...
            </div>
          ) : unlockedSessions.length === 0 ? (
            <div className="flex items-center gap-2 text-xs text-muted-foreground py-1">
              <Lock className="h-3.5 w-3.5" />
              Aucune séance de l&apos;Académie n&apos;est encore déverrouillée par ton professeur.
            </div>
          ) : (
            <>
              <select
                value={selectedSessionId || ""}
                onChange={(e) => setSelectedSessionId(Number(e.target.value))}
                className="w-full rounded-xl border border-input bg-background px-3 py-1.5 text-xs font-semibold"
              >
                {unlockedSessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    [{s.trackTitle}] #{s.order_index} — {s.title}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => setViewMode("quests")}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                    viewMode === "quests"
                      ? "bg-indigo-600 text-white"
                      : "bg-background border border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Trophy className="h-3.5 w-3.5" />
                  Quêtes ({sessionData?.tasks?.length || 0})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("docs")}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                    viewMode === "docs"
                      ? "bg-indigo-600 text-white"
                      : "bg-background border border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <BookMarked className="h-3.5 w-3.5" />
                  Docs ({sessionDocs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("memo")}
                  className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                    viewMode === "memo"
                      ? "bg-indigo-600 text-white"
                      : "bg-background border border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Mémo
                </button>
              </div>
            </>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loadingSession ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              Chargement de la séance...
            </div>
          ) : !sessionData ? (
            <p className="text-center text-xs text-muted-foreground py-8">
              Sélectionne une séance ouverte pour afficher ses consignes.
            </p>
          ) : viewMode === "memo" ? (
            sessionData.student_memo ? (
              <SimpleMarkdownBlock content={sessionData.student_memo} />
            ) : (
              <p className="text-xs text-muted-foreground text-center py-8">
                Aucune fiche mémo pour cette séance.
              </p>
            )
          ) : viewMode === "docs" ? (
            sessionDocs.length === 0 ? (
              <p className="text-xs text-muted-foreground text-center py-8">
                Aucune documentation ciblée pour cette séance.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/60 p-2.5 text-[11px] text-indigo-950 dark:border-indigo-900/60 dark:bg-indigo-950/30 dark:text-indigo-200">
                  Documentation ciblée sur les balises et fonctions de la séance (payante avec ton crédit XP).
                </div>
                {sessionDocs.map((doc) => {
                  const unlocked = Boolean(doc.is_unlocked);
                  const cost = Number(doc.xp_cost || 0);
                  const canAfford = studentXp >= cost;
                  const isConfirming = confirmDocId === doc.id;
                  const isBusy = unlockingDocId === doc.id;

                  return (
                    <div
                      key={doc.id}
                      className={`rounded-2xl border p-3.5 space-y-2.5 ${
                        unlocked
                          ? "border-emerald-300/80 bg-emerald-50/25 dark:border-emerald-800/70 dark:bg-emerald-950/15"
                          : "border-border bg-background"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 min-w-0">
                          <span
                            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                              unlocked
                                ? "bg-emerald-500/15 text-emerald-600"
                                : "bg-indigo-500/15 text-indigo-600"
                            }`}
                          >
                            {unlocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-foreground">{doc.title}</div>
                            <div className="text-[10px] text-muted-foreground">
                              {unlocked ? "Débloquée" : `Coût : ${cost} XP`}
                            </div>
                          </div>
                        </div>

                        {!unlocked && !isConfirming && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={!canAfford || isBusy}
                            onClick={() => setConfirmDocId(doc.id)}
                            className="h-7 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold disabled:opacity-50"
                          >
                            -{cost} XP
                          </Button>
                        )}
                      </div>

                      {!unlocked && !canAfford && (
                        <p className="text-[11px] text-muted-foreground">
                          XP insuffisants ({studentXp}/{cost} XP).
                        </p>
                      )}

                      {!unlocked && isConfirming && (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-300 bg-indigo-50/80 p-2 text-[11px] dark:border-indigo-700 dark:bg-indigo-950/40">
                          <span className="font-semibold">Dépenser {cost} XP ?</span>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-6 px-2 text-[11px]"
                              onClick={() => setConfirmDocId(null)}
                            >
                              Non
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={isBusy}
                              onClick={() => handleUnlockDoc(doc)}
                              className="h-6 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold"
                            >
                              {isBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : "Oui"}
                            </Button>
                          </div>
                        </div>
                      )}

                      {unlocked && doc.content && (
                        <div className="border-t border-border/60 pt-2.5">
                          <SimpleMarkdownBlock content={doc.content} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            (sessionData.tasks || []).map((task) => {
              const tier = TIER_BADGE[task.tier] || TIER_BADGE.essentiel;
              const TierIcon = tier.Icon;
              const status = task.submission?.status || "todo";

              return (
                <div
                  key={task.id}
                  className={`rounded-2xl border p-3.5 space-y-2 bg-background ${
                    task.tier === "boss"
                      ? "border-amber-400/70 dark:border-amber-600/60"
                      : "border-border"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold uppercase ${tier.cls}`}
                      >
                        <TierIcon className="h-2.5 w-2.5" />
                        {tier.label}
                      </span>
                      <span className="text-[11px] font-black text-amber-600 dark:text-amber-400">
                        +{task.xp_reward} XP
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        status === "validated"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : status === "pending_review"
                          ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                          : status === "needs_revision"
                          ? "bg-amber-500/20 text-amber-800 dark:text-amber-300"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {status === "validated"
                        ? "Validé ✅"
                        : status === "pending_review"
                        ? "En attente"
                        : status === "needs_revision"
                        ? "À corriger"
                        : "À faire"}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-foreground">{task.title}</div>
                  <p className="text-xs text-muted-foreground whitespace-pre-line leading-relaxed">
                    {task.description}
                  </p>
                </div>
              );
            })
          )}
        </div>

        {/* Footer tip */}
        <div className="border-t border-border bg-muted/25 px-4 py-2.5 text-[11px] text-muted-foreground flex items-center justify-between gap-2">
          <span>Astuce : clique sur « Copier le code » puis colle-le dans ta quête.</span>
          <a
            href="/élève/academie"
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            Soumettre ↗
          </a>
        </div>
      </div>
    </div>
  );
}
