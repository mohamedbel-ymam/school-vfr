import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Table2,
  TrendingUp,
  User,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Input } from "../ui/input";
import { Card, CardContent } from "../ui/card";
import ElabApi from "../../services/api/ElabApi";
import {
  DashboardSkeleton,
  EmptyState,
  SectionCard,
} from "../dashboard/DashboardPrimitives";

const STATUS_META = {
  in_progress: { label: "En cours", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" },
  submitted: { label: "Soumis", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  graded: { label: "Noté", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
};

export default function TeacherElabReviewPage() {
  const { assignmentId } = useParams();

  const [loading, setLoading] = useState(true);
  const [assignment, setAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedId, setSelectedId] = useState(null);

  const [score, setScore] = useState("");
  const [feedback, setFeedback] = useState("");
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, sRes] = await Promise.all([
        ElabApi.teacherGetAssignment(assignmentId),
        ElabApi.teacherListSubmissions(assignmentId, { per_page: 100 }),
      ]);
      const a = aRes?.data?.data ?? aRes?.data ?? null;
      const list = Array.isArray(sRes?.data?.data) ? sRes.data.data : [];
      setAssignment(a);
      setSubmissions(list);
      if (list.length > 0) {
        setSelectedId((prev) => prev || list[0].id);
      }
    } catch {
      toast.error("Impossible de charger les copies de ce TP E-Lab.");
    } finally {
      setLoading(false);
    }
  }, [assignmentId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredSubmissions = submissions.filter((s) =>
    filterStatus === "all" ? true : s.status === filterStatus
  );

  const activeSub =
    submissions.find((s) => s.id === selectedId) || filteredSubmissions[0] || null;

  const activeSubId = activeSub?.id ?? null;
  const activeSubScore = activeSub?.score;
  const activeSubFeedback = activeSub?.teacher_feedback;

  useEffect(() => {
    if (!activeSubId) {
      setScore("");
      setFeedback("");
      return;
    }
    setScore(activeSubScore != null ? String(activeSubScore) : "");
    setFeedback(activeSubFeedback || "");
  }, [activeSubId, activeSubScore, activeSubFeedback]);

  async function handleGradeSubmit(e) {
    e.preventDefault();
    if (!activeSub) return;

    const maxScore = Number(assignment?.max_score ?? 20);
    const numScore = Number(score);
    if (Number.isNaN(numScore) || numScore < 0 || numScore > maxScore) {
      toast.error(`La note doit être comprise entre 0 et ${maxScore}.`);
      return;
    }

    setSaving(true);
    try {
      const res = await ElabApi.teacherGradeSubmission(activeSub.id, {
        score: numScore,
        teacher_feedback: feedback.trim(),
      });
      const updated = res?.data?.data;
      setSubmissions((prev) =>
        prev.map((s) =>
          s.id === activeSub.id
            ? {
                ...s,
                score: updated?.score ?? numScore,
                teacher_feedback: updated?.teacher_feedback ?? feedback.trim(),
                status: "graded",
              }
            : s
        )
      );
      toast.success("Note et appréciation enregistrées !");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la notation.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <DashboardSkeleton kpiCount={2} />;

  const recorded = activeSub?.recorded_data || {};
  const measurements = Array.isArray(recorded.measurements) ? recorded.measurements : [];
  const graphPoints = Array.isArray(recorded.graph_points) ? recorded.graph_points : [];
  const variables = recorded.variables && typeof recorded.variables === "object" ? recorded.variables : {};
  const columns = measurements.length > 0 ? Object.keys(measurements[0]) : [];

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      {/* HEADER */}
      <div className="rounded-2xl border border-border/70 bg-card/95 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-xl shrink-0">
            <Link to="/enseignant/elab">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="text-[10px]">
                {assignment?.school_class?.name || "Classe"}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                Barème : /{assignment?.max_score ?? 20}
              </Badge>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-foreground truncate">
              Correction E-Lab — {assignment?.title || "TP"}
            </h1>
          </div>
        </div>

        <div className="inline-flex rounded-xl bg-muted p-1 text-xs">
          {[
            { key: "all", label: `Toutes (${submissions.length})` },
            { key: "submitted", label: "Soumises" },
            { key: "graded", label: "Notées" },
            { key: "in_progress", label: "En cours" },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilterStatus(f.key)}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                filterStatus === f.key
                  ? "bg-background text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {submissions.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Aucune copie reçue pour le moment"
          description="Dès qu'un élève enregistre sa progression ou soumet son TP, sa copie apparaîtra ici."
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT: STUDENT SUBMISSIONS LIST */}
          <Card className="lg:col-span-4 rounded-2xl border border-border/70 bg-card/95 overflow-hidden">
            <div className="px-4 py-3 border-b border-border/60 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Copies élèves ({filteredSubmissions.length})
            </div>
            <div className="divide-y divide-border/50 max-h-[600px] overflow-y-auto">
              {filteredSubmissions.map((sub) => {
                const st = STATUS_META[sub.status] || STATUS_META.in_progress;
                const isSel = activeSub?.id === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedId(sub.id)}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                      isSel ? "bg-primary/8" : "hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 shrink-0 rounded-xl bg-muted flex items-center justify-center text-muted-foreground">
                        <User className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {sub.student?.full_name || `Élève #${sub.student_id}`}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {sub.submitted_at
                            ? `Soumis le ${new Date(sub.submitted_at).toLocaleDateString("fr-FR")}`
                            : "Brouillon enregistré"}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <Badge variant="outline" className={`text-[10px] ${st.cls}`}>
                        {st.label}
                      </Badge>
                      {sub.score != null && (
                        <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                          {sub.score}/{assignment?.max_score ?? 20}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* RIGHT: STUDENT DATA, GRAPH, CONCLUSION + GRADING FORM */}
          {activeSub && (
            <div className="lg:col-span-8 space-y-5">
              {/* RECORDED DATA & GRAPH */}
              <SectionCard
                title={`Données expérimentales — ${activeSub.student?.full_name || "Élève"}`}
                subtitle={`${measurements.length} mesure(s) • ${graphPoints.length} point(s) graphique(s)`}
                icon={TrendingUp}
                accent="sky"
              >
                <div className="space-y-4">
                  {Object.keys(variables).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(variables).map(([k, v]) => (
                        <span
                          key={k}
                          className="rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1 text-[11px] font-mono"
                        >
                          <span className="text-muted-foreground">{k}: </span>
                          <strong className="text-foreground">{String(v)}</strong>
                        </span>
                      ))}
                    </div>
                  )}

                  {graphPoints.length >= 2 && (
                    <div className="h-52 w-full rounded-xl border border-border/60 bg-muted/15 p-2.5">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={graphPoints} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/50" />
                          <XAxis dataKey="x" tick={{ fontSize: 10 }} />
                          <YAxis tick={{ fontSize: 10 }} />
                          <Tooltip />
                          <Line type="monotone" dataKey="y" stroke="#6366f1" strokeWidth={2.4} dot={{ r: 3.5 }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}

                  {measurements.length > 0 ? (
                    <div className="max-h-56 overflow-auto rounded-xl border border-border/70">
                      <table className="w-full text-xs">
                        <thead className="bg-muted/60 text-muted-foreground sticky top-0">
                          <tr>
                            <th className="px-2.5 py-2 text-left font-semibold">#</th>
                            {columns.map((c) => (
                              <th key={c} className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">
                                {c}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/50">
                          {measurements.map((row, idx) => (
                            <tr key={idx}>
                              <td className="px-2.5 py-1.5 font-mono text-muted-foreground">{idx + 1}</td>
                              {columns.map((c) => (
                                <td key={c} className="px-2.5 py-1.5 font-mono text-foreground">
                                  {String(row[c] ?? "—")}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyState icon={Table2} title="Aucune mesure tabulaire enregistrée" compact />
                  )}
                </div>
              </SectionCard>

              {/* STUDENT CONCLUSION */}
              <SectionCard
                title="Conclusion de l'élève"
                icon={FileText}
                accent="indigo"
              >
                {activeSub.student_conclusion ? (
                  <p className="text-sm text-foreground/90 whitespace-pre-line leading-relaxed">
                    {activeSub.student_conclusion}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground italic">
                    Aucune conclusion rédigée par l'élève.
                  </p>
                )}
              </SectionCard>

              {/* TEACHER GRADING & FEEDBACK FORM */}
              <SectionCard
                title="Notation & appréciation pédagogique"
                subtitle={`Note sur ${assignment?.max_score ?? 20}`}
                icon={Award}
                accent="emerald"
              >
                <form onSubmit={handleGradeSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-foreground">
                        Note (/ {assignment?.max_score ?? 20})
                      </label>
                      <Input
                        type="number"
                        step="0.25"
                        min={0}
                        max={assignment?.max_score ?? 20}
                        required
                        value={score}
                        onChange={(e) => setScore(e.target.value)}
                        placeholder={`0 - ${assignment?.max_score ?? 20}`}
                        className="rounded-xl font-mono"
                      />
                    </div>

                    <div className="sm:col-span-2 flex justify-end">
                      <Button type="submit" disabled={saving} className="rounded-xl">
                        <CheckCircle2 className="h-4 w-4 mr-1.5" />
                        {saving ? "Enregistrement…" : "Enregistrer la note"}
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-foreground">
                      Commentaire / Feedback enseignant
                    </label>
                    <textarea
                      rows={3}
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      placeholder="Points forts de la démarche expérimentale, axes d'amélioration..."
                      className="w-full rounded-xl border border-border bg-background p-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                </form>
              </SectionCard>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
