import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Sparkles,
  UploadCloud,
  Camera,
  FileText,
  ClipboardCheck,
  GraduationCap,
  Star,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Filter,
  Plus,
  Save,
  RotateCcw,
  Loader2,
  Smartphone,
  Info,
} from "lucide-react";
import { toast } from "sonner";
import { smartScanApi } from "../../services/api/SmartScanApi";
import { Button } from "../ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import SmartCameraModal from "./SmartCameraModal";
import DocumentPreviewPane from "./DocumentPreviewPane";
import AbsencesReviewTable from "./tables/AbsencesReviewTable";
import GradesReviewTable from "./tables/GradesReviewTable";
import EvaluationsReviewTable from "./tables/EvaluationsReviewTable";

const DOC_TYPES = [
  {
    id: "absences",
    title: "Feuille d'absences",
    subtitle: "Assiduité hebdomadaire par classe ou groupe",
    icon: ClipboardCheck,
    accent: "indigo",
  },
  {
    id: "grades",
    title: "Feuille de notes",
    subtitle: "Contrôles, devoirs, examens (remplace si même date)",
    icon: GraduationCap,
    accent: "emerald",
  },
  {
    id: "evaluations",
    title: "Évaluation professeur",
    subtitle: "Étoiles (1–5) + appréciation visible élève & parent",
    icon: Star,
    accent: "amber",
  },
];

function getIsoWeek(date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function SmartScanPage() {
  // Reference context from backend
  const [ctxLoading, setCtxLoading] = useState(true);
  const [providerInfo, setProviderInfo] = useState({ provider: "gemini", gemini_configured: false, model: "" });
  const [degrees, setDegrees] = useState([]);
  const [groups, setGroups] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [previewSessions, setPreviewSessions] = useState([]);

  // Step 1 form state
  const [docType, setDocType] = useState("absences");
  const [degreeId, setDegreeId] = useState("");
  const [groupId, setGroupId] = useState("");

  // Absences params
  const [weekNumber, setWeekNumber] = useState(String(getIsoWeek(new Date())));
  const [year, setYear] = useState(String(new Date().getFullYear()));

  // Grades params
  const [subjectId, setSubjectId] = useState("");
  const [term, setTerm] = useState("S1");
  const [examType, setExamType] = useState("Devoir");
  const [examTitle, setExamTitle] = useState("");
  const [maxScore, setMaxScore] = useState("20");
  const [gradedAt, setGradedAt] = useState(todayIso());

  // Evaluations params
  const [raterRole, setRaterRole] = useState("teacher");
  const [teacherId, setTeacherId] = useState("");
  const [ratedAt, setRatedAt] = useState(todayIso());

  // File & camera state
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const fileInputRef = useRef(null);
  const mobileCameraInputRef = useRef(null);

  // Step 2 interactive review state
  const [scanData, setScanData] = useState(null);
  const [rows, setRows] = useState([]);
  const [columnSessionMap, setColumnSessionMap] = useState({});
  const [onlyUncertain, setOnlyUncertain] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [commitSuccess, setCommitSuccess] = useState(null);

  // Cleanup preview object URL
  useEffect(() => {
    return () => {
      if (previewUrl) {
        try {
          URL.revokeObjectURL(previewUrl);
        } catch {}
      }
    };
  }, [previewUrl]);

  // Initial context load
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await smartScanApi.getContext();
        if (!mounted) return;
        const d = res.data || {};
        setProviderInfo({
          provider: d.provider || "gemini",
          gemini_configured: Boolean(d.gemini_configured),
          model: d.model || "",
        });
        setDegrees(d.degrees || []);
        setGroups(d.groups || []);
        setSubjects(d.subjects || []);
        setTeachers(d.teachers || []);

        if ((d.degrees || []).length > 0) {
          setDegreeId(String(d.degrees[0].id));
        }
        if ((d.subjects || []).length > 0) {
          setSubjectId(String(d.subjects[0].id));
        }
        if ((d.teachers || []).length > 0) {
          setTeacherId(String(d.teachers[0].id));
        }
      } catch (err) {
        console.error(err);
        toast.error("Impossible de charger le contexte du Scan Intelligent.");
      } finally {
        if (mounted) setCtxLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Reload read-only weekly sessions preview when absences params change
  useEffect(() => {
    if (docType !== "absences" || !degreeId) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await smartScanApi.getContext({
          degree_id: degreeId,
          group_id: groupId || undefined,
          week_number: weekNumber || undefined,
          year: year || undefined,
        });
        if (!cancelled) {
          setPreviewSessions(res.data?.sessions || []);
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [docType, degreeId, groupId, weekNumber, year]);

  const filteredGroups = useMemo(() => {
    if (!degreeId) return [];
    return groups.filter((g) => String(g.degree_id) === String(degreeId));
  }, [groups, degreeId]);

  const handleSelectFile = (selected) => {
    if (!selected) return;
    const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(selected.type)) {
      toast.error("Format non supporté. Choisissez JPG, PNG, WEBP ou PDF.");
      return;
    }
    if (previewUrl) {
      try {
        URL.revokeObjectURL(previewUrl);
      } catch {}
    }
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setCommitSuccess(null);
  };

  const handleAnalyze = async () => {
    if (!degreeId) {
      toast.error("Veuillez sélectionner une classe / un niveau.");
      return;
    }
    if (!file) {
      toast.error("Veuillez importer une image/PDF ou prendre une photo.");
      return;
    }

    setAnalyzing(true);
    setUploadProgress(0);
    setCommitSuccess(null);

    const fd = new FormData();
    fd.append("document_type", docType);
    fd.append("file", file);
    fd.append("degree_id", degreeId);
    if (groupId) fd.append("group_id", groupId);

    if (docType === "absences") {
      if (weekNumber) fd.append("week_number", weekNumber);
      if (year) fd.append("year", year);
    } else if (docType === "grades") {
      if (subjectId) fd.append("subject_id", subjectId);
      fd.append("term", term);
      fd.append("exam_type", examType);
      if (examTitle) fd.append("title", examTitle);
      if (maxScore) fd.append("max_score", maxScore);
      if (gradedAt) fd.append("graded_at", gradedAt);
      if (teacherId) fd.append("teacher_id", teacherId);
    } else if (docType === "evaluations") {
      fd.append("rater_role", raterRole);
      if (raterRole === "teacher" && teacherId) fd.append("teacher_id", teacherId);
      fd.append("term", term);
      if (ratedAt) fd.append("rated_at", ratedAt);
    }

    try {
      const res = await smartScanApi.analyze(fd, setUploadProgress);
      const data = res.data?.data;
      if (!data) {
        throw new Error(res.data?.message || "Réponse d'analyse invalide.");
      }

      setScanData(data);
      setRows((data.rows || []).map((r, i) => ({ ...r, _key: `r-${Date.now()}-${i}`, skip: false })));

      // Pre-fill header metadata if Vision detected values and user left fields blank
      if (data.document_type === "grades") {
        if (!examTitle && data.meta?.detected_title) setExamTitle(data.meta.detected_title);
        if (data.meta?.detected_exam_type && !examType) setExamType(data.meta.detected_exam_type);
        if (data.meta?.detected_date) setGradedAt(data.meta.detected_date);
        if (data.meta?.detected_max_score) setMaxScore(String(data.meta.detected_max_score));
      } else if (data.document_type === "evaluations") {
        if (data.meta?.detected_date) setRatedAt(data.meta.detected_date);
      } else if (data.document_type === "absences") {
        // Initialize column -> session mapping
        const cols = data.meta?.columns || [];
        const sess = data.sessions || [];
        const map = {};
        cols.forEach((col, idx) => {
          if (col.session_id) {
            map[col.column_index] = `id:${col.session_id}`;
          } else if (sess[idx]) {
            map[col.column_index] = sess[idx].id ? `id:${sess[idx].id}` : `virtual:${idx}`;
          } else {
            map[col.column_index] = "";
          }
        });
        setColumnSessionMap(map);
      }

      toast.success("Document analysé ! Vérifiez les données avant d'enregistrer.");
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || err.message || "Erreur lors de l'analyse du document.";
      toast.error(msg);
    } finally {
      setAnalyzing(false);
    }
  };

  const updateRow = (index, patch) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  };

  const removeRow = (index) => {
    setRows((prev) => prev.filter((_, i) => i !== index));
  };

  const addBlankRow = () => {
    const newRow = {
      _key: `manual-${Date.now()}`,
      row_index: rows.length + 1,
      raw_name: "Ajout manuel",
      matched_student_id: null,
      match_confidence: "low",
      match_score: 0,
      candidates: [],
      row_uncertain: false,
      skip: false,
    };

    if (scanData?.document_type === "absences") {
      const cols = scanData.meta?.columns || [];
      newRow.entries = cols.map((c) => ({
        column_index: c.column_index,
        column_label: c.label,
        status: "present",
        uncertain: false,
      }));
    } else if (scanData?.document_type === "grades") {
      newRow.score = "";
      newRow.max_score = Number(maxScore) || 20;
      newRow.is_absent = false;
      newRow.comment = "";
    } else {
      newRow.stars = 4;
      newRow.comment = "";
      newRow.criteria = [];
    }

    setRows((prev) => [...prev, newRow]);
  };

  // Duplicate matched students among active rows
  const duplicateIds = useMemo(() => {
    const counts = new Map();
    rows.forEach((r) => {
      if (r.skip || !r.matched_student_id) return;
      const id = Number(r.matched_student_id);
      counts.set(id, (counts.get(id) || 0) + 1);
    });
    const dups = new Set();
    counts.forEach((c, id) => {
      if (c > 1) dups.add(id);
    });
    return dups;
  }, [rows]);

  // Live validation summary
  const reviewStats = useMemo(() => {
    const active = rows.filter((r) => !r.skip);
    const missingStudent = active.filter((r) => !r.matched_student_id).length;
    const uncertain = active.filter(
      (r) =>
        r.row_uncertain ||
        r.match_confidence === "medium" ||
        (r.matched_student_id && duplicateIds.has(Number(r.matched_student_id))) ||
        (r.entries || []).some((e) => e.uncertain)
    ).length;

    let invalidValues = 0;
    if (scanData?.document_type === "grades") {
      const maxVal = Number(maxScore) > 0 ? Number(maxScore) : 20;
      invalidValues = active.filter((r) => {
        if (r.is_absent) return false;
        if (r.score === "" || r.score === null || r.score === undefined) return true;
        const n = Number(r.score);
        return Number.isNaN(n) || n < 0 || n > maxVal;
      }).length;
    } else if (scanData?.document_type === "evaluations") {
      invalidValues = active.filter((r) => {
        const s = Number(r.stars);
        return !Number.isInteger(s) || s < 1 || s > 5;
      }).length;
    }

    return {
      total: rows.length,
      active: active.length,
      missingStudent,
      uncertain,
      invalidValues,
      duplicates: duplicateIds.size,
      canCommit: active.length > 0 && missingStudent === 0 && invalidValues === 0,
    };
  }, [rows, duplicateIds, scanData, maxScore]);

  const handleCommit = async () => {
    if (!scanData) return;

    const activeRows = rows.filter((r) => !r.skip);
    if (activeRows.length === 0) {
      toast.error("Aucune ligne active à enregistrer.");
      return;
    }

    if (reviewStats.missingStudent > 0) {
      toast.error("Associez un élève à chaque ligne rouge (ou ignorez la ligne) avant d'enregistrer.");
      return;
    }

    setCommitting(true);
    try {
      let res;

      if (scanData.document_type === "absences") {
        const sessions = scanData.sessions || [];
        const records = [];

        activeRows.forEach((row) => {
          (row.entries || []).forEach((entry) => {
            if (!entry.status || entry.status === "not_marked") return;
            const mappedKey = columnSessionMap[entry.column_index];
            if (!mappedKey) return;

            if (mappedKey.startsWith("id:")) {
              records.push({
                student_id: Number(row.matched_student_id),
                session_id: Number(mappedKey.slice(3)),
                status: entry.status,
              });
            } else if (mappedKey.startsWith("virtual:")) {
              const sIdx = Number(mappedKey.slice(8));
              const s = sessions[sIdx];
              if (s) {
                records.push({
                  student_id: Number(row.matched_student_id),
                  session_date: s.date,
                  start_time: s.start_time,
                  end_time: s.end_time,
                  subject_id: s.subject_id,
                  teacher_id: s.teacher_id,
                  timetable_id: s.timetable_id,
                  title: s.subject_name,
                  status: entry.status,
                });
              }
            }
          });
        });

        if (records.length === 0) {
          toast.error("Aucune colonne n'est associée à une séance de la semaine ou aucun statut n'est marqué.");
          setCommitting(false);
          return;
        }

        res = await smartScanApi.commitAbsences({
          degree_id: Number(scanData.context.degree_id),
          group_id: scanData.context.group_id ? Number(scanData.context.group_id) : null,
          week_number: Number(scanData.context.week_number || weekNumber),
          year: Number(scanData.context.year || year),
          records,
        });
      } else if (scanData.document_type === "grades") {
        if (!subjectId) {
          toast.error("Sélectionnez une matière avant d'enregistrer les notes.");
          setCommitting(false);
          return;
        }

        const gradeRows = activeRows
          .filter((r) => !r.is_absent)
          .map((r) => ({
            student_id: Number(r.matched_student_id),
            score: Number(r.score),
            max_score: Number(maxScore) || 20,
            is_absent: false,
            comment: r.comment || null,
          }));

        if (gradeRows.length === 0) {
          toast.error("Toutes les lignes sont marquées absentes — aucune note à enregistrer.");
          setCommitting(false);
          return;
        }

        res = await smartScanApi.commitGrades({
          degree_id: Number(scanData.context.degree_id),
          subject_id: Number(subjectId),
          teacher_id: teacherId ? Number(teacherId) : null,
          term,
          exam_type: examType || "Exam",
          title: examTitle || null,
          max_score: Number(maxScore) || 20,
          graded_at: gradedAt || todayIso(),
          rows: gradeRows,
        });
      } else {
        if (raterRole === "teacher" && !teacherId) {
          toast.error("Sélectionnez le professeur évaluateur avant d'enregistrer.");
          setCommitting(false);
          return;
        }

        res = await smartScanApi.commitEvaluations({
          degree_id: Number(scanData.context.degree_id),
          rater_role: raterRole,
          teacher_id: raterRole === "teacher" ? Number(teacherId) : null,
          term,
          rated_at: ratedAt || todayIso(),
          rows: activeRows.map((r) => ({
            student_id: Number(r.matched_student_id),
            stars: Number(r.stars),
            comment: r.comment || null,
          })),
        });
      }

      const msg = res.data?.message || "Données enregistrées avec succès !";
      toast.success(msg);
      setCommitSuccess({ message: msg, stats: res.data?.stats || {} });
    } catch (err) {
      console.error(err);
      const msg = err.response?.data?.message || "Erreur lors de l'enregistrement en base de données.";
      toast.error(msg);
    } finally {
      setCommitting(false);
    }
  };

  const resetAll = () => {
    setScanData(null);
    setRows([]);
    setColumnSessionMap({});
    setCommitSuccess(null);
    setOnlyUncertain(false);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
                Scan Intelligent (IA Vision)
              </h1>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Numérisez vos feuilles papier (absences, notes, évaluations profs), vérifiez le tableau puis enregistrez en 1 clic.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              providerInfo.provider === "mock"
                ? "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300"
                : providerInfo.gemini_configured
                ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                : "border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300"
            }`}
          >
            <Info className="h-3.5 w-3.5" />
            {providerInfo.provider === "mock"
              ? "Driver : Simulation (Mock)"
              : providerInfo.gemini_configured
              ? `Gemini Vision (${providerInfo.model})`
              : "GEMINI_API_KEY non configurée"}
          </span>

          {scanData && (
            <Button type="button" variant="outline" size="sm" onClick={resetAll}>
              <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
              Nouveau scan
            </Button>
          )}
        </div>
      </div>

      {/* Commit Success Banner */}
      {commitSuccess && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50/80 p-4 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <div>
              <p className="text-sm font-semibold">{commitSuccess.message}</p>
              <p className="text-xs opacity-80">
                Les données sont désormais synchronisées dans la base (et visibles dans les espaces concernés).
              </p>
            </div>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={resetAll}>
            Scanner un autre document
          </Button>
        </div>
      )}

      {/* STEP 1: DOCUMENT TYPE + CONTEXT + UPLOAD/CAMERA */}
      {!scanData ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Type + Context */}
          <div className="lg:col-span-7 space-y-5">
            <Card className="rounded-2xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">1. Type de document papier</CardTitle>
                <CardDescription>
                  Choisissez la nature de la feuille à analyser. Aucune donnée n’est enregistrée avant votre validation.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {DOC_TYPES.map((item) => {
                  const Icon = item.icon;
                  const active = docType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setDocType(item.id)}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        active
                          ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/30 dark:bg-indigo-950/40"
                          : "border-border hover:bg-muted/50"
                      }`}
                    >
                      <Icon
                        className={`h-5 w-5 mb-2 ${
                          active ? "text-indigo-600 dark:text-indigo-400" : "text-muted-foreground"
                        }`}
                      />
                      <div className="text-sm font-semibold">{item.title}</div>
                      <div className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                        {item.subtitle}
                      </div>
                    </button>
                  );
                })}
              </CardContent>
            </Card>

            <Card className="rounded-2xl">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">2. Classe & contexte cible</CardTitle>
                <CardDescription>
                  Sert au rapprochement intelligent (fuzzy matching) des noms d’élèves dans votre base.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {ctxLoading ? (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Chargement des classes, matières et enseignants...
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium mb-1">Classe / Niveau *</label>
                        <select
                          value={degreeId}
                          onChange={(e) => {
                            setDegreeId(e.target.value);
                            setGroupId("");
                          }}
                          className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                        >
                          <option value="">-- Choisir une classe --</option>
                          {degrees.map((d) => (
                            <option key={d.id} value={String(d.id)}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium mb-1">Groupe (optionnel)</label>
                        <select
                          value={groupId}
                          onChange={(e) => setGroupId(e.target.value)}
                          disabled={filteredGroups.length === 0}
                          className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm disabled:opacity-50"
                        >
                          <option value="">Toute la classe</option>
                          {filteredGroups.map((g) => (
                            <option key={g.id} value={String(g.id)}>
                              {g.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {docType === "absences" && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border">
                        <div>
                          <label className="block text-xs font-medium mb-1">Semaine ISO</label>
                          <input
                            type="number"
                            min="1"
                            max="53"
                            value={weekNumber}
                            onChange={(e) => setWeekNumber(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Année</label>
                          <input
                            type="number"
                            min="2020"
                            max="2035"
                            value={year}
                            onChange={(e) => setYear(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="flex items-end">
                          <div className="w-full rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                            Séances trouvées :{" "}
                            <strong className="text-foreground">{previewSessions.length}</strong>
                          </div>
                        </div>
                      </div>
                    )}

                    {docType === "grades" && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-border">
                        <div>
                          <label className="block text-xs font-medium mb-1">Matière *</label>
                          <select
                            value={subjectId}
                            onChange={(e) => setSubjectId(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          >
                            <option value="">-- Matière --</option>
                            {subjects.map((s) => (
                              <option key={s.id} value={String(s.id)}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Semestre</label>
                          <select
                            value={term}
                            onChange={(e) => setTerm(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          >
                            <option value="S1">S1</option>
                            <option value="S2">S2</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Barème max</label>
                          <input
                            type="number"
                            min="1"
                            max="1000"
                            value={maxScore}
                            onChange={(e) => setMaxScore(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Type d’évaluation</label>
                          <input
                            type="text"
                            value={examType}
                            onChange={(e) => setExamType(e.target.value)}
                            placeholder="Devoir, Exam, DS..."
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Titre (optionnel)</label>
                          <input
                            type="text"
                            value={examTitle}
                            onChange={(e) => setExamTitle(e.target.value)}
                            placeholder="Ex: Contrôle n°1"
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Date de l’examen</label>
                          <input
                            type="date"
                            value={gradedAt}
                            onChange={(e) => setGradedAt(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          />
                        </div>
                        <div className="sm:col-span-3">
                          <label className="block text-xs font-medium mb-1">Enseignant (optionnel)</label>
                          <select
                            value={teacherId}
                            onChange={(e) => setTeacherId(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          >
                            <option value="">-- Non précisé --</option>
                            {teachers.map((t) => (
                              <option key={t.id} value={String(t.id)}>
                                {t.full_name}
                                {t.subject_name ? ` (${t.subject_name})` : ""}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    {docType === "evaluations" && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border">
                        <div>
                          <label className="block text-xs font-medium mb-1">Évalué par *</label>
                          <select
                            value={raterRole}
                            onChange={(e) => setRaterRole(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          >
                            <option value="teacher">Un enseignant (recommandé)</option>
                            <option value="admin">Direction / Administration</option>
                          </select>
                        </div>

                        {raterRole === "teacher" && (
                          <div>
                            <label className="block text-xs font-medium mb-1">Professeur évaluateur *</label>
                            <select
                              value={teacherId}
                              onChange={(e) => setTeacherId(e.target.value)}
                              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                            >
                              <option value="">-- Choisir le professeur --</option>
                              {teachers.map((t) => (
                                <option key={t.id} value={String(t.id)}>
                                  {t.full_name}
                                  {t.subject_name ? ` — ${t.subject_name}` : ""}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-medium mb-1">Semestre</label>
                          <select
                            value={term}
                            onChange={(e) => setTerm(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          >
                            <option value="S1">S1</option>
                            <option value="S2">S2</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium mb-1">Date de la fiche</label>
                          <input
                            type="date"
                            value={ratedAt}
                            onChange={(e) => setRatedAt(e.target.value)}
                            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
                          />
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right: Capture / Upload */}
          <div className="lg:col-span-5">
            <Card className="rounded-2xl h-full flex flex-col">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">3. Photo ou document scanné</CardTitle>
                <CardDescription>
                  Prenez une photo nette depuis la caméra ou importez un fichier JPG, PNG, WEBP ou PDF.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between space-y-4">
                <div
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    if (e.dataTransfer.files?.[0]) {
                      handleSelectFile(e.dataTransfer.files[0]);
                    }
                  }}
                  className={`relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition min-h-[240px] ${
                    dragActive
                      ? "border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30"
                      : "border-border bg-muted/20 hover:bg-muted/40"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={(e) => handleSelectFile(e.target.files?.[0])}
                  />
                  <input
                    ref={mobileCameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => handleSelectFile(e.target.files?.[0])}
                  />

                  {file ? (
                    <div className="w-full space-y-3">
                      {file.type === "application/pdf" ? (
                        <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-2xl bg-red-100 text-red-600 dark:bg-red-950/60">
                          <FileText className="h-10 w-10" />
                        </div>
                      ) : (
                        <img
                          src={previewUrl}
                          alt="Aperçu"
                          className="mx-auto max-h-52 rounded-xl border border-border object-contain shadow-xs"
                        />
                      )}
                      <div className="text-xs font-medium truncate">{file.name}</div>
                      <div className="flex flex-wrap justify-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          Changer le fichier
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setCameraOpen(true)}
                        >
                          <Camera className="mr-1.5 h-3.5 w-3.5" />
                          Reprendre photo
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <UploadCloud className="mx-auto h-10 w-10 text-indigo-500" />
                      <div>
                        <p className="text-sm font-medium">Glissez-déposez la feuille ici</p>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          JPG, PNG, WEBP ou PDF (jusqu’à 12 Mo)
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <UploadCloud className="mr-1.5 h-3.5 w-3.5" />
                          Importer un fichier
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setCameraOpen(true)}
                        >
                          <Camera className="mr-1.5 h-3.5 w-3.5" />
                          Caméra live
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="sm:hidden"
                          onClick={() => mobileCameraInputRef.current?.click()}
                        >
                          <Smartphone className="mr-1.5 h-3.5 w-3.5" />
                          Photo mobile
                        </Button>
                      </div>
                    </div>
                  )}
                </div>

                {analyzing && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Analyse IA Vision + rapprochement des élèves...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full bg-indigo-600 transition-all duration-300"
                        style={{ width: `${Math.max(15, uploadProgress)}%` }}
                      />
                    </div>
                  </div>
                )}

                <Button
                  type="button"
                  size="lg"
                  className="w-full rounded-xl"
                  disabled={!file || !degreeId || analyzing}
                  onClick={handleAnalyze}
                >
                  {analyzing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Extraction IA en cours...
                    </>
                  ) : (
                    <>
                      <Sparkles className="mr-2 h-4 w-4" />
                      Analyser le document
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        /* STEP 2: INTERACTIVE VALIDATION WORKSPACE */
        <div className="space-y-4">
          {/* Warnings */}
          {Array.isArray(scanData.warnings) && scanData.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 space-y-1">
              {scanData.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {/* Review Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-lg bg-muted px-2.5 py-1 font-semibold">
                {scanData.context?.degree_name}
                {scanData.context?.group_name ? ` · ${scanData.context.group_name}` : ""}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                {reviewStats.active} ligne(s) active(s)
              </span>
              {reviewStats.uncertain > 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 font-semibold text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {reviewStats.uncertain} à vérifier
                </span>
              )}
              {(reviewStats.missingStudent > 0 || reviewStats.invalidValues > 0) && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-red-100 px-2.5 py-1 font-semibold text-red-800 dark:bg-red-950/50 dark:text-red-300">
                  <XCircle className="h-3.5 w-3.5" />
                  {reviewStats.missingStudent + reviewStats.invalidValues} erreur(s) bloquante(s)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={onlyUncertain ? "default" : "outline"}
                size="sm"
                onClick={() => setOnlyUncertain((v) => !v)}
              >
                <Filter className="mr-1.5 h-3.5 w-3.5" />
                {onlyUncertain ? "Tout afficher" : "Incertitudes uniquement"}
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={addBlankRow}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Ajouter une ligne
              </Button>
            </div>
          </div>

          {/* Editable commit metadata strip for Grades / Evaluations */}
          {scanData.document_type === "grades" && (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 rounded-2xl border border-border bg-card p-3">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Matière *</label>
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                >
                  <option value="">-- Matière --</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Semestre</label>
                <select
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                >
                  <option value="S1">S1</option>
                  <option value="S2">S2</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Type</label>
                <input
                  type="text"
                  value={examType}
                  onChange={(e) => setExamType(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Titre</label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="Contrôle n°1"
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Barème</label>
                <input
                  type="number"
                  min="1"
                  value={maxScore}
                  onChange={(e) => setMaxScore(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Date</label>
                <input
                  type="date"
                  value={gradedAt}
                  onChange={(e) => setGradedAt(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          {scanData.document_type === "evaluations" && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 rounded-2xl border border-border bg-card p-3">
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Évalué par</label>
                <select
                  value={raterRole}
                  onChange={(e) => setRaterRole(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                >
                  <option value="teacher">Enseignant</option>
                  <option value="admin">Direction</option>
                </select>
              </div>
              {raterRole === "teacher" && (
                <div>
                  <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Professeur *</label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                  >
                    <option value="">-- Sélectionner --</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={String(t.id)}>
                        {t.full_name}
                        {t.subject_name ? ` — ${t.subject_name}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Semestre</label>
                <select
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                >
                  <option value="S1">S1</option>
                  <option value="S2">S2</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-semibold uppercase text-muted-foreground mb-1">Date</label>
                <input
                  type="date"
                  value={ratedAt}
                  onChange={(e) => setRatedAt(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-2 py-1.5 text-xs"
                />
              </div>
            </div>
          )}

          {/* Split-Screen: Left Preview + Right Editable Table */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-4">
              <DocumentPreviewPane file={file} previewUrl={previewUrl} />
            </div>

            <div className="lg:col-span-7 space-y-4">
              {scanData.document_type === "absences" && (
                <AbsencesReviewTable
                  rows={rows}
                  columns={scanData.meta?.columns || []}
                  columnSessionMap={columnSessionMap}
                  sessions={scanData.sessions || []}
                  roster={scanData.roster || []}
                  duplicateIds={duplicateIds}
                  onlyUncertain={onlyUncertain}
                  onChangeColumnSession={(colIdx, val) =>
                    setColumnSessionMap((prev) => ({ ...prev, [colIdx]: val }))
                  }
                  onUpdateRow={updateRow}
                  onRemoveRow={removeRow}
                />
              )}

              {scanData.document_type === "grades" && (
                <GradesReviewTable
                  rows={rows}
                  maxScore={maxScore}
                  roster={scanData.roster || []}
                  duplicateIds={duplicateIds}
                  onlyUncertain={onlyUncertain}
                  onUpdateRow={updateRow}
                  onRemoveRow={removeRow}
                />
              )}

              {scanData.document_type === "evaluations" && (
                <EvaluationsReviewTable
                  rows={rows}
                  roster={scanData.roster || []}
                  duplicateIds={duplicateIds}
                  onlyUncertain={onlyUncertain}
                  onUpdateRow={updateRow}
                  onRemoveRow={removeRow}
                />
              )}

              {/* Final Confirmation Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs">
                <div className="text-xs text-muted-foreground">
                  {reviewStats.canCommit ? (
                    <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                      Prêt à enregistrer {reviewStats.active} ligne(s) dans une transaction sécurisée (les doublons même date seront remplacés).
                    </span>
                  ) : (
                    <span className="text-red-600 dark:text-red-400 font-medium">
                      Corrigez les champs en rouge (élève non reconnu ou valeur invalide) ou ignorez les lignes concernées.
                    </span>
                  )}
                </div>

                <Button
                  type="button"
                  size="lg"
                  disabled={!reviewStats.canCommit || committing}
                  onClick={handleCommit}
                  className="rounded-xl"
                >
                  {committing ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Confirmer et enregistrer
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      <SmartCameraModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={handleSelectFile}
      />
    </div>
  );
}
