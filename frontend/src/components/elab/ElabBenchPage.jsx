import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { toast } from "sonner";
import {
  ArrowLeft,
  Play,
  Pause,
  RotateCcw,
  PlusCircle,
  Save,
  Send,
  Trash2,
  BookOpen,
  Table2,
  FileText,
  Award,
  Gauge,
  FlaskConical,
  Lock,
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
import { Card, CardContent } from "../ui/card";
import { useAuth } from "../../context/AuthContext";
import ElabApi from "../../services/api/ElabApi";
import SimulatorViewport from "./simulators/SimulatorRegistry";
import { MathFormula } from "./simulators/math/spatial3d/components/common/MathFormula";
import { DashboardSkeleton, EmptyState } from "../dashboard/DashboardPrimitives";

export default function ElabBenchPage({ mode = "sandbox" }) {
  const { slug, assignmentId } = useParams();
  const { anyRole } = useAuth();
  const isStudent = anyRole(["student"]);
  const hubPath = isStudent
    ? "/élève/elab"
    : anyRole(["admin", "superadmin"])
    ? "/admin/elab"
    : "/enseignant/elab";

  const [loading, setLoading] = useState(true);
  const [restrictedMessage, setRestrictedMessage] = useState("");
  const [experiment, setExperiment] = useState(null);
  const [assignment, setAssignment] = useState(null);
  const [submission, setSubmission] = useState(null);

  // Playback controls
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [resetSignal, setResetSignal] = useState(0);

  // Right panel tabs: 'protocol' | 'data' | 'report'
  const [rightTab, setRightTab] = useState("protocol");

  // Student recorded data & conclusion state
  const [measurements, setMeasurements] = useState([]);
  const [graphPoints, setGraphPoints] = useState([]);
  const [conclusion, setConclusion] = useState("");
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Live telemetry ref from active 60fps simulator (ref prevents 60fps React re-renders)
  const latestTelemetryRef = useRef(null);
  const [axisLabels, setAxisLabels] = useState({ x: "x", y: "y" });
  const [hudVars, setHudVars] = useState({});

  const handleTelemetry = useCallback((payload) => {
    latestTelemetryRef.current = payload;
    if (payload?.xLabel || payload?.yLabel) {
      setAxisLabels((prev) =>
        prev.x === payload.xLabel && prev.y === payload.yLabel
          ? prev
          : { x: payload.xLabel || "x", y: payload.yLabel || "y" }
      );
    }
  }, []);

  // Throttle HUD badge updates cleanly to 4Hz while Canvas runs at 60fps
  useEffect(() => {
    const id = setInterval(() => {
      if (latestTelemetryRef.current?.variables) {
        setHudVars(latestTelemetryRef.current.variables);
      }
    }, 250);
    return () => clearInterval(id);
  }, []);

  // Load either Sandbox experiment or Student Assignment
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        if (mode === "assignment" && assignmentId) {
          const res = await ElabApi.studentGetAssignment(assignmentId);
          if (!alive) return;
          const a = res?.data?.data ?? res?.data;
          setAssignment(a);
          setExperiment(a?.experiment ?? null);
          const sub = a?.my_submission ?? null;
          setSubmission(sub);
          if (sub?.recorded_data) {
            setMeasurements(
              Array.isArray(sub.recorded_data.measurements) ? sub.recorded_data.measurements : []
            );
            setGraphPoints(
              Array.isArray(sub.recorded_data.graph_points) ? sub.recorded_data.graph_points : []
            );
          }
          if (sub?.student_conclusion) {
            setConclusion(sub.student_conclusion);
          }
        } else if (slug) {
          const res = isStudent
            ? await ElabApi.studentSandboxShow(slug)
            : await ElabApi.getExperiment(slug);
          if (!alive) return;
          setExperiment(res?.data?.data ?? res?.data ?? null);
        }
      } catch (err) {
        if (err?.response?.status === 403) {
          setRestrictedMessage(
            err?.response?.data?.message ||
              (isStudent
                ? "L'accès à l'E-Lab Sciences est temporairement restreint par l'administration."
                : "Accès refusé : cette expérience E-Lab n'appartient pas à votre matière.")
          );
        } else {
          toast.error("Impossible de charger cette expérience E-Lab.");
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [mode, slug, assignmentId, isStudent]);

  const isGraded = submission?.status === "graded";

  function handleRecordDataPoint() {
    const tel = latestTelemetryRef.current;
    if (!tel?.measurement) {
      toast.error("Aucune mesure active à enregistrer.");
      return;
    }
    if (measurements.length >= 150) {
      toast.error("Limite de 150 mesures atteinte.");
      return;
    }

    setMeasurements((prev) => [...prev, tel.measurement]);
    if (tel.point && Number.isFinite(tel.point.x) && Number.isFinite(tel.point.y)) {
      setGraphPoints((prev) => [...prev, { x: tel.point.x, y: tel.point.y }]);
    }
    toast.success(`Point #${measurements.length + 1} enregistré dans le tableau !`, {
      id: "elab-record-point",
    });
  }

  function removeMeasurement(idx) {
    setMeasurements((prev) => prev.filter((_, i) => i !== idx));
    setGraphPoints((prev) => prev.filter((_, i) => i !== idx));
  }

  function buildSubmissionPayload() {
    return {
      recorded_data: {
        variables: latestTelemetryRef.current?.variables ?? {},
        measurements,
        graph_points: graphPoints,
      },
      student_conclusion: conclusion,
    };
  }

  async function handleSaveDraft() {
    if (!assignment?.id || isGraded) return;
    setSaving(true);
    try {
      const res = await ElabApi.studentSaveProgress(assignment.id, buildSubmissionPayload());
      setSubmission(res?.data?.data ?? submission);
      toast.success("Brouillon enregistré avec succès.");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitLab() {
    if (!assignment?.id || isGraded) return;
    if (measurements.length === 0) {
      toast.error("Enregistrez au moins un point de mesure avant de soumettre.");
      setRightTab("data");
      return;
    }
    setSubmitting(true);
    try {
      const res = await ElabApi.studentSubmit(assignment.id, buildSubmissionPayload());
      setSubmission(res?.data?.data ?? submission);
      toast.success("Compte-rendu E-Lab soumis au professeur !");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la soumission.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <DashboardSkeleton kpiCount={2} />;
  if (restrictedMessage) {
    return (
      <div className="max-w-xl mx-auto my-10 rounded-3xl border border-amber-500/30 bg-card p-8 text-center shadow-sm space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
          <Lock className="h-7 w-7" />
        </div>
        <h2 className="text-xl font-bold text-foreground">
          {isStudent ? "E-Lab Sciences temporairement restreint" : "Accès non autorisé à cette expérience"}
        </h2>
        <p className="text-sm text-muted-foreground">{restrictedMessage}</p>
        <Button asChild size="sm" className="rounded-xl">
          <Link to={isStudent ? "/élève/tableau de bord" : hubPath}>
            {isStudent ? "Retour au tableau de bord" : "Retour à mon E-Lab"}
          </Link>
        </Button>
      </div>
    );
  }
  if (!experiment) {
    return (
      <EmptyState
        icon={FlaskConical}
        title="Expérience introuvable"
        description="Vérifiez que l'expérience est active ou retournez au catalogue."
        action={
          <Button asChild size="sm">
            <Link to={hubPath}>Retour au Hub E-Lab</Link>
          </Button>
        }
      />
    );
  }

  const effectiveParams =
    assignment?.effective_parameters ?? experiment.default_parameters ?? {};
  const instructions = experiment.instructions || {};
  const tableColumns = measurements.length > 0 ? Object.keys(measurements[0]) : [];

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {/* TOP LAB BENCH TOOLBAR */}
      <div className="rounded-2xl border border-border/70 bg-card/95 p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Button asChild variant="outline" size="icon" className="h-9 w-9 rounded-xl shrink-0">
            <Link to={hubPath} title="Retour au Hub E-Lab">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="secondary" className="text-[10px] uppercase">
                {mode === "assignment" ? `TP Assigné • /${assignment?.max_score ?? 20}` : "Bac à sable libre"}
              </Badge>
              <Badge variant="outline" className="text-[10px]">
                {{
                  math: "Mathématiques",
                  physics: "Physique",
                  chemistry: "Chimie",
                  svt: "Biologie & Géologie",
                }[experiment.subject] || experiment.subject}
              </Badge>
              {experiment.target_level && (
                <Badge variant="outline" className="text-[10px] bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30">
                  {experiment.target_level}
                </Badge>
              )}
              {experiment.course_chapter && (
                <Badge variant="outline" className="text-[10px]">
                  {experiment.course_chapter}
                </Badge>
              )}
              {submission?.status && (
                <Badge className="text-[10px] capitalize">
                  {submission.status === "graded"
                    ? `Noté : ${submission.score}/${assignment?.max_score ?? 20}`
                    : submission.status === "submitted"
                    ? "Soumis"
                    : "En cours"}
                </Badge>
              )}
            </div>
            <h1 className="text-base sm:text-lg font-bold text-foreground truncate mt-0.5">
              {assignment?.title || experiment.title}
            </h1>
          </div>
        </div>

        {/* Simulation Playback Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={playing ? "outline" : "default"}
            className="rounded-xl"
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause className="h-3.5 w-3.5 mr-1.5" /> : <Play className="h-3.5 w-3.5 mr-1.5" />}
            {playing ? "Pause" : "Lancer"}
          </Button>

          <div className="inline-flex items-center rounded-xl border border-border bg-muted/40 p-0.5 text-xs">
            <Gauge className="h-3.5 w-3.5 text-muted-foreground mx-1.5" />
            {[0.25, 0.5, 1].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeed(sp)}
                className={`px-2 py-1 rounded-lg font-mono text-[11px] font-semibold transition-all ${
                  speed === sp
                    ? "bg-background text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="rounded-xl"
            onClick={() => setResetSignal((n) => n + 1)}
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
            Réinitialiser
          </Button>

          <Button
            type="button"
            size="sm"
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
            onClick={handleRecordDataPoint}
            disabled={isGraded}
          >
            <PlusCircle className="h-4 w-4 mr-1.5" />
            Enregistrer un point
          </Button>
        </div>
      </div>

      {/* SPLIT-SCREEN LAB BENCH */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT / MAIN PANEL: 60fps SIMULATOR + LIVE TELEMETRY */}
        <div
          className={
            experiment.simulation_type === "spatial_geometry_3d" ||
            experiment.simulation_type === "analysis_functions_3d"
              ? "lg:col-span-8 space-y-4"
              : "lg:col-span-7 space-y-4"
          }
        >
          <Card className="rounded-2xl border border-border/70 bg-card/95 overflow-hidden">
            <CardContent className="p-4 space-y-4">
              <SimulatorViewport
                simulationType={experiment.simulation_type}
                initialParams={effectiveParams}
                playing={playing}
                speed={speed}
                resetSignal={resetSignal}
                onTelemetry={handleTelemetry}
              />

              {/* Live Telemetry Strip */}
              {Object.keys(hudVars).length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {Object.entries(hudVars)
                    .slice(0, 6)
                    .map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-xl border border-border/60 bg-muted/30 px-2.5 py-1 text-[11px] font-mono"
                      >
                        <span className="text-muted-foreground">{k}: </span>
                        <span className="font-semibold text-foreground">{String(v)}</span>
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* RIGHT PANEL: PROTOCOL, RECORDED DATA TABLE & GRAPH, LAB REPORT */}
        <div
          className={
            experiment.simulation_type === "spatial_geometry_3d" ||
            experiment.simulation_type === "analysis_functions_3d"
              ? "lg:col-span-4"
              : "lg:col-span-5"
          }
        >
          <Card className="rounded-2xl border border-border/70 bg-card/95 overflow-hidden">
            {/* Tab Bar */}
            <div className="border-b border-border/60 p-2 flex gap-1 bg-muted/20">
              {[
                { key: "protocol", label: "Protocole", icon: BookOpen },
                { key: "data", label: `Mesures (${measurements.length})`, icon: Table2 },
                { key: "report", label: "Compte-rendu", icon: FileText },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setRightTab(t.key)}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl py-2 px-2.5 text-xs font-semibold transition-all ${
                      rightTab === t.key
                        ? "bg-background text-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <CardContent className="p-4 sm:p-5 space-y-4">
              {/* TAB 1: PROTOCOL */}
              {rightTab === "protocol" && (
                <div className="space-y-4 text-sm">
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {experiment.description}
                  </p>

                  {(instructions.formula_latex || instructions.formula) && (
                    <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/8 px-3.5 py-2.5 overflow-x-auto">
                      <p className="text-[10px] uppercase tracking-wider font-semibold text-indigo-600 dark:text-indigo-300">
                        Relation clé
                      </p>
                      {instructions.formula_latex ? (
                        <div className="text-sm font-semibold text-foreground mt-1">
                          <MathFormula tex={instructions.formula_latex} />
                        </div>
                      ) : (
                        <p className="font-mono text-sm font-bold text-foreground mt-0.5">
                          {instructions.formula}
                        </p>
                      )}
                    </div>
                  )}

                  {Array.isArray(instructions.objectives) && instructions.objectives.length > 0 && (
                    <div className="space-y-1.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Objectifs
                      </h3>
                      <ul className="list-disc pl-4 space-y-1 text-xs text-foreground/90">
                        {instructions.objectives.map((obj, idx) => (
                          <li key={idx}>{obj}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {Array.isArray(instructions.steps) && instructions.steps.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        Protocole expérimental
                      </h3>
                      <ol className="space-y-2">
                        {instructions.steps.map((step, idx) => (
                          <li
                            key={idx}
                            className="flex items-start gap-2.5 rounded-xl border border-border/60 bg-muted/20 p-2.5 text-xs"
                          >
                            <span className="h-5 w-5 shrink-0 rounded-full bg-primary/15 text-primary font-bold flex items-center justify-center text-[10px]">
                              {idx + 1}
                            </span>
                            <span className="text-foreground/90 leading-relaxed">{step}</span>
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: RECORDED DATA TABLE & LIVE GRAPH */}
              {rightTab === "data" && (
                <div className="space-y-4">
                  {measurements.length === 0 ? (
                    <EmptyState
                      icon={Table2}
                      title="Aucune mesure enregistrée"
                      description='Ajustez les paramètres de simulation puis cliquez sur "Enregistrer un point" pour construire votre tableau et votre graphe.'
                      compact
                      action={
                        <Button size="sm" onClick={handleRecordDataPoint} disabled={isGraded}>
                          <PlusCircle className="h-3.5 w-3.5 mr-1.5" />
                          Enregistrer un point maintenant
                        </Button>
                      }
                    />
                  ) : (
                    <>
                      {/* Live Graph of Recorded Points */}
                      {graphPoints.length >= 2 && (
                        <div className="h-44 w-full rounded-xl border border-border/60 bg-muted/15 p-2">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={graphPoints} margin={{ top: 6, right: 10, left: -16, bottom: 0 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/50" />
                              <XAxis dataKey="x" tick={{ fontSize: 10 }} name={axisLabels.x} />
                              <YAxis tick={{ fontSize: 10 }} name={axisLabels.y} />
                              <Tooltip />
                              <Line type="monotone" dataKey="y" stroke="#10b981" strokeWidth={2.2} dot={{ r: 3 }} />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                      )}

                      {/* Recorded Measurements Table */}
                      <div className="max-h-64 overflow-auto rounded-xl border border-border/70">
                        <table className="w-full text-xs">
                          <thead className="bg-muted/60 text-muted-foreground sticky top-0">
                            <tr>
                              <th className="px-2 py-2 text-left font-semibold">#</th>
                              {tableColumns.map((col) => (
                                <th key={col} className="px-2 py-2 text-left font-semibold whitespace-nowrap">
                                  {col}
                                </th>
                              ))}
                              {!isGraded && <th className="px-2 py-2" />}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border/50">
                            {measurements.map((row, idx) => (
                              <tr key={idx} className="hover:bg-muted/20">
                                <td className="px-2 py-1.5 font-mono text-muted-foreground">{idx + 1}</td>
                                {tableColumns.map((col) => (
                                  <td key={col} className="px-2 py-1.5 font-mono text-foreground">
                                    {String(row[col] ?? "—")}
                                  </td>
                                ))}
                                {!isGraded && (
                                  <td className="px-2 py-1.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() => removeMeasurement(idx)}
                                      className="text-muted-foreground hover:text-rose-500"
                                      title="Supprimer ce point"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {!isGraded && (
                        <div className="flex justify-end">
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="text-xs text-rose-600"
                            onClick={() => {
                              setMeasurements([]);
                              setGraphPoints([]);
                            }}
                          >
                            Effacer toutes les mesures
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* TAB 3: LAB REPORT & SUBMISSION */}
              {rightTab === "report" && (
                <div className="space-y-4">
                  {isGraded && (
                    <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-4 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                          <Award className="h-4 w-4" /> Évaluation du professeur
                        </span>
                        <span className="text-base font-extrabold text-emerald-700 dark:text-emerald-300">
                          {submission.score} / {assignment?.max_score ?? 20}
                        </span>
                      </div>
                      {submission.teacher_feedback && (
                        <p className="text-xs text-foreground/90 leading-relaxed">
                          {submission.teacher_feedback}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-foreground block">
                      Conclusion & interprétation scientifique
                    </label>
                    <textarea
                      rows={7}
                      disabled={isGraded}
                      value={conclusion}
                      onChange={(e) => setConclusion(e.target.value)}
                      placeholder="Analysez vos mesures enregistrées, comparez aux lois théoriques et formulez votre conclusion..."
                      className="w-full rounded-xl border border-border bg-background p-3 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-70"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      {measurements.length} mesure(s) et {graphPoints.length} point(s) graphique(s) seront joints automatiquement à votre compte-rendu.
                    </p>
                  </div>

                  {mode === "assignment" ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="flex-1 rounded-xl"
                        disabled={saving || isGraded}
                        onClick={handleSaveDraft}
                      >
                        <Save className="h-4 w-4 mr-1.5" />
                        {saving ? "Enregistrement…" : "Enregistrer brouillon"}
                      </Button>
                      <Button
                        type="button"
                        className="flex-1 rounded-xl"
                        disabled={submitting || isGraded}
                        onClick={handleSubmitLab}
                      >
                        <Send className="h-4 w-4 mr-1.5" />
                        {submitting ? "Envoi…" : "Soumettre le TP"}
                      </Button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 p-3 text-xs text-muted-foreground">
                      Vous êtes en mode <strong>Bac à sable libre</strong>. Vos mesures restent locales pour votre entraînement. Ouvrez un TP assigné depuis le Hub pour soumettre un compte-rendu noté.
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
