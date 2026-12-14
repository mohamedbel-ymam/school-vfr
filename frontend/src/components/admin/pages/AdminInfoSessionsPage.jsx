import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Terminal,
  KeyRound,
  RefreshCw,
  Ban,
  Copy,
  Check,
  ShieldCheck,
  UserCheck,
  UserX,
  Users,
  MessageSquare,
  CalendarClock,
  Send,
  Upload,
  Plus,
  Trash2,
  ArrowRightLeft,
  AlertTriangle,
  Clock,
  Search,
  ExternalLink,
  Play,
  Pause,
  Loader2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { AdminInfoSessionApi } from "@/services/api/InfoSessionApi.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TIME_IN_TEXT_REGEX = /\b([01]?\d|2[0-3])\s*([hH:])\s*([0-5]\d)?\b/;

function formatCountdown(sec) {
  const s = Math.max(0, Number(sec) || 0);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function formatCodeSpaced(code) {
  if (!code) return "------";
  return code.length === 6 ? `${code.slice(0, 3)} ${code.slice(3)}` : code;
}

/* ============================================================================
 * LIVE 60-SECOND ROLLING CODE BANNER
 * ============================================================================ */
function RollingCodeWidget() {
  const [codeData, setCodeData] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [singleUse, setSingleUse] = useState(false);
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);
  const [copied, setCopied] = useState(false);
  const autoRotateLockRef = useRef(false);

  const fetchActiveCode = useCallback(async (opts = {}) => {
    try {
      const res = await AdminInfoSessionApi.getCurrentCode({ single_use: opts.singleUse ?? singleUse });
      const data = res?.data?.data || null;
      setCodeData(data);
      setSecondsLeft(Number(data?.seconds_remaining ?? 0));
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de charger le code temporaire.");
    } finally {
      setLoading(false);
      autoRotateLockRef.current = false;
    }
  }, [singleUse]);

  useEffect(() => {
    fetchActiveCode();
  }, [fetchActiveCode]);

  // Countdown tick + auto-refresh every 60s when expired
  useEffect(() => {
    if (!codeData?.expires_at || codeData?.revoked_at) return;
    const tick = () => {
      const diff = Math.max(0, Math.ceil((new Date(codeData.expires_at).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
      if (diff === 0 && !autoRotateLockRef.current) {
        autoRotateLockRef.current = true;
        fetchActiveCode();
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [codeData?.expires_at, codeData?.revoked_at, fetchActiveCode]);

  const handleRotate = async (nextSingleUse = singleUse) => {
    setRotating(true);
    try {
      const res = await AdminInfoSessionApi.rotateCode({ single_use: nextSingleUse });
      const data = res?.data?.data || null;
      setCodeData(data);
      setSecondsLeft(Number(data?.seconds_remaining ?? 60));
      toast.success("Nouveau code d'accès généré (60 secondes).");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la génération du code.");
    } finally {
      setRotating(false);
    }
  };

  const handleRevoke = async () => {
    if (!codeData?.id) return;
    try {
      const res = await AdminInfoSessionApi.revokeCode(codeData.id);
      setCodeData(res?.data?.data || null);
      setSecondsLeft(0);
      toast.warning("Code révoqué immédiatement.");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la révocation.");
    }
  };

  const handleCopyCode = async () => {
    if (!codeData?.code) return;
    try {
      await navigator.clipboard.writeText(codeData.code);
      setCopied(true);
      toast.success("Code copié dans le presse-papiers.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copie impossible.");
    }
  };

  const handleCopyPublicLink = async () => {
    const url = `${window.location.origin}/seance-informatique`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Lien public /seance-informatique copié.");
    } catch {
      toast.error("Copie impossible.");
    }
  };

  const ttl = Number(codeData?.ttl_seconds || 60);
  const progressPct = Math.max(0, Math.min(100, (secondsLeft / ttl) * 100));
  const isRevoked = Boolean(codeData?.revoked_at);

  return (
    <div className="rounded-3xl border border-indigo-500/25 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 text-white p-6 shadow-lg">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 gap-1.5">
              <KeyRound className="h-3.5 w-3.5" /> Code Tournant 60s
            </Badge>
            <Badge className="bg-white/10 text-slate-200 border border-white/15">
              Utilisations : {codeData?.used_count ?? 0}
            </Badge>
            {codeData?.single_use && (
              <Badge className="bg-amber-500/20 text-amber-200 border border-amber-400/30">
                Usage unique actif
              </Badge>
            )}
          </div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight">
            Code d'accès — Page publique « Séance d'informatique »
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
            Projetez ou dictez ce code aux étudiants autorisés. Il expire automatiquement toutes les{" "}
            <strong>{ttl} secondes</strong> (+{codeData?.grace_seconds ?? 5}s de tolérance réseau).
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={singleUse}
                onChange={(e) => {
                  const next = e.target.checked;
                  setSingleUse(next);
                  handleRotate(next);
                }}
                className="rounded border-white/30 bg-white/10"
              />
              Révoquer automatiquement après 1 utilisation (usage unique)
            </label>
            <button
              type="button"
              onClick={handleCopyPublicLink}
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200 underline underline-offset-2"
            >
              Copier le lien public <ExternalLink className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Code Display + Countdown + Actions */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
          <div className="rounded-2xl bg-black/40 border border-white/15 px-6 py-4 min-w-[230px] text-center space-y-2">
            {loading ? (
              <div className="py-3 flex justify-center">
                <Loader2 className="h-7 w-7 animate-spin text-indigo-400" />
              </div>
            ) : isRevoked ? (
              <div className="space-y-1">
                <div className="font-mono text-2xl font-extrabold tracking-widest text-rose-400 line-through">
                  {formatCodeSpaced(codeData?.code)}
                </div>
                <div className="text-xs font-semibold text-rose-300">CODE RÉVOQUÉ</div>
              </div>
            ) : (
              <>
                <div className="font-mono text-3xl sm:text-4xl font-extrabold tracking-[0.2em] text-emerald-300">
                  {formatCodeSpaced(codeData?.code)}
                </div>
                <div className="flex items-center justify-center gap-2 text-xs text-slate-300">
                  <Clock className="h-3.5 w-3.5 text-amber-300" />
                  <span>
                    Renouvellement dans <strong className="font-mono text-white">{formatCountdown(secondsLeft)}</strong>
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-700 ${
                      secondsLeft > 15 ? "bg-emerald-400" : "bg-amber-400"
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </>
            )}
          </div>

          <div className="flex sm:flex-col gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleCopyCode}
              disabled={!codeData?.code || isRevoked}
              className="rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 gap-1.5"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
              Copier
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => handleRotate(singleUse)}
              disabled={rotating}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5"
            >
              <RefreshCw className={`h-4 w-4 ${rotating ? "animate-spin" : ""}`} />
              Nouveau code
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={handleRevoke}
              disabled={!codeData?.id || isRevoked}
              className="rounded-xl gap-1.5"
            >
              <Ban className="h-4 w-4" />
              Révoquer
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * MAIN ADMIN PAGE
 * ============================================================================ */
export default function AdminInfoSessionsPage() {
  const [activeTab, setActiveTab] = useState("enrollments");
  const [degrees, setDegrees] = useState([]);

  // Tab 1: Enrollments
  const [enrollments, setEnrollments] = useState([]);
  const [enrollmentCounts, setEnrollmentCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [enrollmentFilter, setEnrollmentFilter] = useState("pending");
  const [loadingEnrollments, setLoadingEnrollments] = useState(false);
  const [processingEnrollmentId, setProcessingEnrollmentId] = useState(null);
  const [lastApprovalInfo, setLastApprovalInfo] = useState(null);

  // Tab 2: Private Whitelist
  const [whitelist, setWhitelist] = useState([]);
  const [whitelistCounts, setWhitelistCounts] = useState({ total: 0, available: 0, pending: 0, approved: 0 });
  const [whitelistStatus, setWhitelistStatus] = useState("all");
  const [whitelistSearch, setWhitelistSearch] = useState("");
  const [loadingWhitelist, setLoadingWhitelist] = useState(false);
  const [singleForm, setSingleForm] = useState({ last_name: "", first_name: "", degree_id: "" });
  const [bulkLines, setBulkLines] = useState("");
  const [bulkDegreeId, setBulkDegreeId] = useState("");
  const [savingWhitelist, setSavingWhitelist] = useState(false);

  // Tab 3: Groups (max 12 / degree)
  const [groups, setGroups] = useState([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [groupDegreeFilter, setGroupDegreeFilter] = useState("");
  const [newGroupForm, setNewGroupForm] = useState({ degree_id: "", name: "" });
  const [movingStudentId, setMovingStudentId] = useState(null);

  // Tab 4: SMS
  const [smsDriver, setSmsDriver] = useState("log");
  const [smsManual, setSmsManual] = useState({
    group_id: "",
    session_date: "",
    session_time: "14h30",
    message: "Bonjour {prenom}, rappel : votre séance d'informatique ({groupe}) aura lieu à {heure}. Merci d'être ponctuel(le). — Établissement Takwa",
  });
  const [sendingManualSms, setSendingManualSms] = useState(false);
  const [smsScheduleForm, setSmsScheduleForm] = useState({
    group_id: "",
    session_date: "",
    session_time: "14h30",
    send_at: "",
    message_template: "Bonjour {prenom}, rappel : votre séance d'informatique ({groupe}) est prévue le {date} à {heure}. — Établissement Takwa",
    auto_enabled: true,
  });
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [schedules, setSchedules] = useState([]);
  const [smsLogs, setSmsLogs] = useState([]);
  const [loadingSms, setLoadingSms] = useState(false);

  /* ------------------------- LOADERS ------------------------- */
  const loadEnrollments = useCallback(async () => {
    setLoadingEnrollments(true);
    try {
      const res = await AdminInfoSessionApi.listEnrollments({ status: enrollmentFilter });
      setEnrollments(res?.data?.data || []);
      setEnrollmentCounts(res?.data?.counts || { pending: 0, approved: 0, rejected: 0 });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur chargement des demandes.");
    } finally {
      setLoadingEnrollments(false);
    }
  }, [enrollmentFilter]);

  const loadWhitelist = useCallback(async () => {
    setLoadingWhitelist(true);
    try {
      const res = await AdminInfoSessionApi.listWhitelist({
        status: whitelistStatus,
        q: whitelistSearch.trim() || undefined,
      });
      setWhitelist(res?.data?.data || []);
      setWhitelistCounts(res?.data?.counts || { total: 0, available: 0, pending: 0, approved: 0 });
      if (Array.isArray(res?.data?.degrees)) {
        setDegrees(res.data.degrees);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur chargement de la liste blanche.");
    } finally {
      setLoadingWhitelist(false);
    }
  }, [whitelistStatus, whitelistSearch]);

  const loadGroups = useCallback(async () => {
    setLoadingGroups(true);
    try {
      const res = await AdminInfoSessionApi.listGroups({
        degree_id: groupDegreeFilter || undefined,
      });
      setGroups(res?.data?.data || []);
      if (Array.isArray(res?.data?.degrees) && degrees.length === 0) {
        setDegrees(res.data.degrees);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur chargement des groupes.");
    } finally {
      setLoadingGroups(false);
    }
  }, [groupDegreeFilter, degrees.length]);

  const loadSmsData = useCallback(async () => {
    setLoadingSms(true);
    try {
      const [schedRes, logsRes] = await Promise.all([
        AdminInfoSessionApi.listSmsSchedules(),
        AdminInfoSessionApi.listSmsLogs(),
      ]);
      setSchedules(schedRes?.data?.data || []);
      setSmsLogs(logsRes?.data?.data || []);
      setSmsDriver(schedRes?.data?.driver || logsRes?.data?.driver || "log");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur chargement du module SMS.");
    } finally {
      setLoadingSms(false);
    }
  }, []);

  useEffect(() => {
    loadWhitelist();
    loadGroups();
  }, []); // initial degrees + groups

  useEffect(() => {
    loadEnrollments();
  }, [loadEnrollments]);

  useEffect(() => {
    if (activeTab === "whitelist") loadWhitelist();
    if (activeTab === "groups") loadGroups();
    if (activeTab === "sms") {
      loadGroups();
      loadSmsData();
    }
  }, [activeTab, loadWhitelist, loadGroups, loadSmsData]);

  /* ------------------------- HANDLERS ------------------------- */
  const handleApprove = async (enrollment) => {
    setProcessingEnrollmentId(enrollment.id);
    try {
      const res = await AdminInfoSessionApi.approveEnrollment(enrollment.id);
      toast.success(res?.data?.message || "Inscription validée !");
      setLastApprovalInfo(res?.data?.data || null);
      await Promise.all([loadEnrollments(), loadWhitelist(), loadGroups()]);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de valider cette demande.");
    } finally {
      setProcessingEnrollmentId(null);
    }
  };

  const handleReject = async (enrollment) => {
    const reason = window.prompt(
      `Motif du refus pour ${enrollment.first_name} ${enrollment.last_name} (optionnel) :`,
      ""
    );
    if (reason === null) return; // cancelled

    setProcessingEnrollmentId(enrollment.id);
    try {
      const res = await AdminInfoSessionApi.rejectEnrollment(enrollment.id, reason);
      toast.info(res?.data?.message || "Demande refusée.");
      await Promise.all([loadEnrollments(), loadWhitelist()]);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de refuser cette demande.");
    } finally {
      setProcessingEnrollmentId(null);
    }
  };

  const handleAddSingleWhitelist = async (e) => {
    e.preventDefault();
    setSavingWhitelist(true);
    try {
      await AdminInfoSessionApi.addWhitelistEntry({
        last_name: singleForm.last_name.trim(),
        first_name: singleForm.first_name.trim(),
        degree_id: singleForm.degree_id ? Number(singleForm.degree_id) : null,
      });
      toast.success("Étudiant ajouté à la liste blanche privée.");
      setSingleForm({ last_name: "", first_name: "", degree_id: "" });
      await loadWhitelist();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Doublon ou erreur lors de l'ajout.");
    } finally {
      setSavingWhitelist(false);
    }
  };

  const handleBulkWhitelist = async (e) => {
    e.preventDefault();
    if (!bulkLines.trim()) return;
    setSavingWhitelist(true);
    try {
      const res = await AdminInfoSessionApi.addWhitelistEntry({
        bulk_lines: bulkLines,
        degree_id: bulkDegreeId ? Number(bulkDegreeId) : null,
      });
      toast.success(res?.data?.message || "Import effectué.");
      setBulkLines("");
      await loadWhitelist();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'import groupé.");
    } finally {
      setSavingWhitelist(false);
    }
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSavingWhitelist(true);
    try {
      const res = await AdminInfoSessionApi.uploadWhitelistCsv(file, bulkDegreeId);
      toast.success(res?.data?.message || "Fichier CSV importé.");
      await loadWhitelist();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'import CSV.");
    } finally {
      setSavingWhitelist(false);
      e.target.value = "";
    }
  };

  const handleDeleteWhitelist = async (entry) => {
    if (!window.confirm(`Retirer ${entry.full_name} de la liste blanche ?`)) return;
    try {
      await AdminInfoSessionApi.deleteWhitelistEntry(entry.id);
      toast.success("Entrée supprimée.");
      await loadWhitelist();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Suppression impossible.");
    }
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupForm.degree_id) {
      toast.error("Sélectionnez un niveau.");
      return;
    }
    try {
      const res = await AdminInfoSessionApi.createGroup({
        degree_id: Number(newGroupForm.degree_id),
        name: newGroupForm.name.trim() || null,
        max_capacity: 12,
      });
      toast.success(res?.data?.message || "Groupe créé.");
      setNewGroupForm({ degree_id: "", name: "" });
      await loadGroups();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur création groupe.");
    }
  };

  const handleMoveStudent = async (studentId, targetGroupId) => {
    if (!targetGroupId) return;
    setMovingStudentId(studentId);
    try {
      const res = await AdminInfoSessionApi.moveStudent(studentId, targetGroupId);
      toast.success(res?.data?.message || "Étudiant déplacé avec succès.");
      await loadGroups();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Déplacement refusé (vérifiez niveau et capacité max 12).");
    } finally {
      setMovingStudentId(null);
    }
  };

  // Manual SMS preview & time check
  const manualSmsPreview = useMemo(() => {
    const selectedGroup = groups.find((g) => String(g.id) === String(smsManual.group_id));
    return smsManual.message
      .replaceAll("{prenom}", "Youssef")
      .replaceAll("{nom}", "Youssef Alami")
      .replaceAll("{groupe}", selectedGroup?.name || "Groupe 1")
      .replaceAll("{niveau}", selectedGroup?.degree?.name || "Niveau")
      .replaceAll("{heure}", smsManual.session_time || "")
      .replaceAll("{date}", smsManual.session_date || "");
  }, [smsManual, groups]);

  const manualMessageHasTime = useMemo(
    () => TIME_IN_TEXT_REGEX.test(manualSmsPreview),
    [manualSmsPreview]
  );

  const handleSendManualSms = async (e) => {
    e.preventDefault();
    if (!smsManual.group_id) {
      toast.error("Sélectionnez le groupe destinataire.");
      return;
    }
    if (!manualMessageHasTime) {
      toast.error("L'heure de la séance doit impérativement figurer dans le SMS (ex. 14h30 ou {heure}).");
      return;
    }

    setSendingManualSms(true);
    try {
      const res = await AdminInfoSessionApi.sendManualSms({
        group_id: Number(smsManual.group_id),
        session_time: smsManual.session_time.trim(),
        session_date: smsManual.session_date || null,
        message: smsManual.message,
      });
      toast.success(res?.data?.message || "SMS traités.");
      await loadSmsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'envoi SMS.");
    } finally {
      setSendingManualSms(false);
    }
  };

  const handleSetDayBeforeAt18 = () => {
    if (!smsScheduleForm.session_date) {
      toast.info("Choisissez d'abord la date de la séance.");
      return;
    }
    const d = new Date(`${smsScheduleForm.session_date}T18:00:00`);
    d.setDate(d.getDate() - 1);
    const pad = (n) => String(n).padStart(2, "0");
    const formatted = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T18:00`;
    setSmsScheduleForm((p) => ({ ...p, send_at: formatted }));
  };

  const handleCreateSchedule = async (e) => {
    e.preventDefault();
    if (!smsScheduleForm.group_id || !smsScheduleForm.session_date || !smsScheduleForm.send_at) {
      toast.error("Remplissez le groupe, la date de séance et la date d'envoi.");
      return;
    }
    setSavingSchedule(true);
    try {
      const res = await AdminInfoSessionApi.createSmsSchedule({
        group_id: Number(smsScheduleForm.group_id),
        session_date: smsScheduleForm.session_date,
        session_time: smsScheduleForm.session_time.trim(),
        send_at: smsScheduleForm.send_at,
        message_template: smsScheduleForm.message_template,
        auto_enabled: smsScheduleForm.auto_enabled,
      });
      toast.success(res?.data?.message || "Programmation SMS enregistrée.");
      await loadSmsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la programmation SMS.");
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleToggleSchedule = async (sched) => {
    try {
      const res = await AdminInfoSessionApi.toggleSmsSchedule(sched.id, !sched.auto_enabled);
      toast.success(res?.data?.message || "Statut mis à jour.");
      await loadSmsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Action impossible.");
    }
  };

  const handleDeleteSchedule = async (sched) => {
    try {
      await AdminInfoSessionApi.deleteSmsSchedule(sched.id);
      toast.success("Programmation supprimée.");
      await loadSmsData();
    } catch (err) {
      toast.error("Suppression impossible.");
    }
  };

  const handleDispatchDueNow = async () => {
    try {
      const res = await AdminInfoSessionApi.dispatchDueSms();
      toast.success(res?.data?.message || "Exécution terminée.");
      await loadSmsData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'exécution.");
    }
  };

  // Group groups by degree_id for clean visual display
  const groupsByDegree = useMemo(() => {
    const map = new Map();
    groups.forEach((g) => {
      const key = g.degree_id;
      if (!map.has(key)) {
        map.set(key, {
          degree_id: g.degree_id,
          degree_name: g.degree?.name || `Niveau #${g.degree_id}`,
          items: [],
        });
      }
      map.get(key).items.push(g);
    });
    return Array.from(map.values());
  }, [groups]);

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <Terminal className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              Séances d'Informatique — Inscriptions, Groupes (12) & SMS
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Code tournant 60s, liste blanche privée, validation des comptes, groupes de 12 par niveau et alertes SMS.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 py-1.5 px-3">
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            En attente : <strong>{enrollmentCounts.pending}</strong>
          </Badge>
          <Badge variant="outline" className="gap-1.5 py-1.5 px-3">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Liste blanche : <strong>{whitelistCounts.total}</strong>
          </Badge>
        </div>
      </div>

      {/* Persistent 60s Rolling Code Banner */}
      <RollingCodeWidget />

      {/* Last approval alert (e.g. displays generated parent password once if a new parent user was created) */}
      {lastApprovalInfo && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-emerald-900 dark:text-emerald-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" />
              Compte activé et affecté au groupe : {lastApprovalInfo.group?.name}
            </div>
            {lastApprovalInfo.parent_created && lastApprovalInfo.parent_temp_password && (
              <div>
                Un compte Parent a été créé automatiquement ({lastApprovalInfo.enrollment?.parent_email}) — Mot de passe
                temporaire :{" "}
                <code className="px-1.5 py-0.5 rounded bg-black/15 font-mono font-bold">
                  {lastApprovalInfo.parent_temp_password}
                </code>
              </div>
            )}
          </div>
          <Button size="sm" variant="ghost" onClick={() => setLastApprovalInfo(null)}>
            Fermer
          </Button>
        </div>
      )}

      {/* Main 4 Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid grid-cols-2 lg:grid-cols-4 h-auto p-1 rounded-2xl bg-muted/60">
          <TabsTrigger value="enrollments" className="rounded-xl py-2.5 gap-2">
            <UserCheck className="h-4 w-4" />
            Validation ({enrollmentCounts.pending})
          </TabsTrigger>
          <TabsTrigger value="whitelist" className="rounded-xl py-2.5 gap-2">
            <ShieldCheck className="h-4 w-4" />
            Liste blanche ({whitelistCounts.total})
          </TabsTrigger>
          <TabsTrigger value="groups" className="rounded-xl py-2.5 gap-2">
            <Users className="h-4 w-4" />
            Groupes de 12 ({groups.length})
          </TabsTrigger>
          <TabsTrigger value="sms" className="rounded-xl py-2.5 gap-2">
            <MessageSquare className="h-4 w-4" />
            Notifications SMS
          </TabsTrigger>
        </TabsList>

        {/* ================= TAB 1: PENDING ENROLLMENTS ================= */}
        <TabsContent value="enrollments" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              {[
                { key: "pending", label: `En attente (${enrollmentCounts.pending})` },
                { key: "approved", label: `Validées (${enrollmentCounts.approved})` },
                { key: "rejected", label: `Refusées (${enrollmentCounts.rejected})` },
                { key: "all", label: "Toutes" },
              ].map((f) => (
                <Button
                  key={f.key}
                  size="sm"
                  variant={enrollmentFilter === f.key ? "default" : "outline"}
                  onClick={() => setEnrollmentFilter(f.key)}
                  className="rounded-xl"
                >
                  {f.label}
                </Button>
              ))}
            </div>
            <Button size="sm" variant="outline" onClick={loadEnrollments} className="rounded-xl gap-1.5">
              <RefreshCw className={`h-3.5 w-3.5 ${loadingEnrollments ? "animate-spin" : ""}`} /> Actualiser
            </Button>
          </div>

          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            {loadingEnrollments ? (
              <div className="p-8 text-center text-sm text-muted-foreground">Chargement des demandes...</div>
            ) : enrollments.length === 0 ? (
              <div className="p-10 text-center text-sm text-muted-foreground">
                Aucune demande dans cette catégorie.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {enrollments.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-muted/30 transition-colors"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-base text-foreground">
                          {item.first_name} {item.last_name}
                        </span>
                        <Badge variant="secondary">{item.degree?.name || "—"}</Badge>
                        {item.allowed_student && (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1">
                            <ShieldCheck className="h-3 w-3" /> Liste blanche vérifiée ({item.allowed_student.full_name})
                          </Badge>
                        )}
                        {item.status === "approved" && item.assigned_group && (
                          <Badge className="bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30">
                            {item.assigned_group.name}
                          </Badge>
                        )}
                        {item.status === "rejected" && (
                          <Badge variant="destructive">Refusée</Badge>
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground flex flex-wrap gap-x-4 gap-y-1">
                        <span>Email : <strong className="font-mono text-foreground">{item.email}</strong></span>
                        <span>Tél : <strong className="text-foreground">{item.phone}</strong></span>
                        <span>Parent : <strong className="text-foreground">{item.parent_name}</strong> ({item.parent_email})</span>
                      </div>
                      {item.admin_notes && (
                        <div className="text-xs italic text-muted-foreground">Note admin : {item.admin_notes}</div>
                      )}
                    </div>

                    {item.status === "pending" && (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          onClick={() => handleApprove(item)}
                          disabled={processingEnrollmentId === item.id}
                          className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white gap-1.5"
                        >
                          {processingEnrollmentId === item.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <UserCheck className="h-4 w-4" />
                          )}
                          Valider & Affecter
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleReject(item)}
                          disabled={processingEnrollmentId === item.id}
                          className="rounded-xl text-destructive border-destructive/30 hover:bg-destructive/10 gap-1.5"
                        >
                          <UserX className="h-4 w-4" />
                          Refuser
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </TabsContent>

        {/* ================= TAB 2: PRIVATE WHITELIST ================= */}
        <TabsContent value="whitelist" className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Single Entry Form */}
            <form onSubmit={handleAddSingleWhitelist} className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="font-bold text-sm flex items-center gap-2">
                <Plus className="h-4 w-4 text-indigo-500" /> Ajouter un étudiant autorisé (zéro doublon)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">Nom de famille *</Label>
                  <Input
                    value={singleForm.last_name}
                    onChange={(e) => setSingleForm((p) => ({ ...p, last_name: e.target.value }))}
                    placeholder="Alami"
                    className="rounded-xl"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Prénom *</Label>
                  <Input
                    value={singleForm.first_name}
                    onChange={(e) => setSingleForm((p) => ({ ...p, first_name: e.target.value }))}
                    placeholder="Salma"
                    className="rounded-xl"
                    required
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Niveau imposé (optionnel)</Label>
                <select
                  value={singleForm.degree_id}
                  onChange={(e) => setSingleForm((p) => ({ ...p, degree_id: e.target.value }))}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                >
                  <option value="">Libre (l'étudiant choisit son niveau)</option>
                  {degrees.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <Button type="submit" disabled={savingWhitelist} className="rounded-xl w-full sm:w-auto">
                Ajouter à la liste privée
              </Button>
            </form>

            {/* Bulk Paste / CSV Upload */}
            <form onSubmit={handleBulkWhitelist} className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-sm flex items-center gap-2">
                  <Upload className="h-4 w-4 text-indigo-500" /> Import groupé ou CSV
                </div>
                <label className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
                  <Upload className="h-3.5 w-3.5" /> Importer un .CSV
                  <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
                </label>
              </div>
              <Textarea
                rows={4}
                value={bulkLines}
                onChange={(e) => setBulkLines(e.target.value)}
                placeholder={"Format : Nom, Prénom (une ligne par étudiant)\nAlami, Youssef\nBennani, Sara"}
                className="rounded-xl font-mono text-xs"
              />
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <select
                  value={bulkDegreeId}
                  onChange={(e) => setBulkDegreeId(e.target.value)}
                  className="flex h-10 rounded-xl border border-input bg-background px-3 text-xs sm:w-64"
                >
                  <option value="">Niveau par défaut (optionnel)</option>
                  {degrees.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
                <Button type="submit" disabled={savingWhitelist || !bulkLines.trim()} className="rounded-xl">
                  Importer la liste
                </Button>
              </div>
            </form>
          </div>

          {/* Whitelist Table */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="flex flex-wrap gap-2">
                {[
                  { k: "all", l: `Tous (${whitelistCounts.total})` },
                  { k: "available", l: `Disponibles (${whitelistCounts.available})` },
                  { k: "pending", l: `En attente (${whitelistCounts.pending})` },
                  { k: "approved", l: `Validés (${whitelistCounts.approved})` },
                ].map((f) => (
                  <Button
                    key={f.k}
                    size="sm"
                    variant={whitelistStatus === f.k ? "default" : "outline"}
                    onClick={() => setWhitelistStatus(f.k)}
                    className="rounded-xl"
                  >
                    {f.l}
                  </Button>
                ))}
              </div>
              <div className="relative sm:w-64">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={whitelistSearch}
                  onChange={(e) => setWhitelistSearch(e.target.value)}
                  placeholder="Rechercher un nom..."
                  className="pl-9 rounded-xl h-9 text-sm"
                />
              </div>
            </div>

            {loadingWhitelist ? (
              <div className="py-8 text-center text-sm text-muted-foreground">Chargement...</div>
            ) : whitelist.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                Aucun étudiant dans la liste blanche privée.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border text-left text-xs text-muted-foreground">
                      <th className="py-2.5 px-3">Nom complet</th>
                      <th className="py-2.5 px-3">Niveau</th>
                      <th className="py-2.5 px-3">Statut</th>
                      <th className="py-2.5 px-3">Compte lié</th>
                      <th className="py-2.5 px-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {whitelist.map((row) => (
                      <tr key={row.id} className="hover:bg-muted/30">
                        <td className="py-2.5 px-3 font-medium">{row.full_name}</td>
                        <td className="py-2.5 px-3 text-xs text-muted-foreground">
                          {row.degree?.name || "Libre"}
                        </td>
                        <td className="py-2.5 px-3">
                          {row.status === "available" && (
                            <Badge variant="outline" className="text-slate-600 dark:text-slate-300">Disponible</Badge>
                          )}
                          {row.status === "pending" && (
                            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                              En attente
                            </Badge>
                          )}
                          {row.status === "approved" && (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">
                              Inscrit & Validé
                            </Badge>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono text-muted-foreground">
                          {row.claimed_by_user?.email || "—"}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {row.status === "available" && (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => handleDeleteWhitelist(row)}
                              className="h-8 w-8 text-destructive hover:bg-destructive/10"
                              title="Retirer de la liste blanche"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>

        {/* ================= TAB 3: GROUPS OF MAX 12 PER DEGREE ================= */}
        <TabsContent value="groups" className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-5 flex flex-col lg:flex-row gap-4 lg:items-end justify-between">
            <form onSubmit={handleCreateGroup} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end flex-1">
              <div className="space-y-1 sm:w-56">
                <Label className="text-xs">Créer un groupe (max 12) pour :</Label>
                <select
                  value={newGroupForm.degree_id}
                  onChange={(e) => setNewGroupForm((p) => ({ ...p, degree_id: e.target.value }))}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  required
                >
                  <option value="">Choisir un niveau</option>
                  {degrees.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1 flex-1 max-w-xs">
                <Label className="text-xs">Nom du groupe (optionnel)</Label>
                <Input
                  value={newGroupForm.name}
                  onChange={(e) => setNewGroupForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Auto (ex: Niveau — Groupe 2)"
                  className="rounded-xl h-10"
                />
              </div>
              <Button type="submit" className="rounded-xl h-10 gap-1.5">
                <Plus className="h-4 w-4" /> Créer le groupe
              </Button>
            </form>

            <div className="flex items-center gap-2">
              <select
                value={groupDegreeFilter}
                onChange={(e) => setGroupDegreeFilter(e.target.value)}
                className="h-10 rounded-xl border border-input bg-background px-3 text-sm"
              >
                <option value="">Tous les niveaux</option>
                {degrees.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
              <Button size="icon" variant="outline" onClick={loadGroups} className="h-10 w-10 rounded-xl">
                <RefreshCw className={`h-4 w-4 ${loadingGroups ? "animate-spin" : ""}`} />
              </Button>
            </div>
          </div>

          {loadingGroups ? (
            <div className="py-10 text-center text-sm text-muted-foreground">Chargement des groupes...</div>
          ) : groupsByDegree.length === 0 ? (
            <div className="rounded-2xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
              Aucun groupe créé pour le moment. Les groupes sont créés automatiquement lors de la validation des étudiants
              (max 12 étudiants par groupe et par niveau).
            </div>
          ) : (
            <div className="space-y-8">
              {groupsByDegree.map((bucket) => (
                <div key={bucket.degree_id} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-extrabold text-foreground">{bucket.degree_name}</h3>
                    <Badge variant="secondary">{bucket.items.length} groupe(s)</Badge>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {bucket.items.map((grp) => {
                      const peerGroups = bucket.items.filter((other) => other.id !== grp.id && !other.is_full);
                      return (
                        <div key={grp.id} className="rounded-2xl border border-border bg-card p-4 space-y-3">
                          <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                            <div>
                              <div className="font-bold text-sm text-foreground">{grp.name}</div>
                              <div className="text-xs text-muted-foreground">
                                {grp.remaining_slots} place(s) restante(s)
                              </div>
                            </div>
                            <Badge
                              className={
                                grp.is_full
                                  ? "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30"
                                  : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                              }
                            >
                              {grp.students_count} / {grp.max_capacity} étudiants
                            </Badge>
                          </div>

                          {grp.students.length === 0 ? (
                            <p className="text-xs text-muted-foreground py-3 text-center">Aucun étudiant dans ce groupe.</p>
                          ) : (
                            <ul className="divide-y divide-border/70">
                              {grp.students.map((st) => (
                                <li key={st.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                                  <div className="min-w-0">
                                    <div className="font-semibold text-foreground truncate">
                                      {st.firstname} {st.lastname}
                                    </div>
                                    <div className="text-muted-foreground truncate">
                                      {st.email} {st.phone ? `• ${st.phone}` : ""}
                                    </div>
                                  </div>

                                  {peerGroups.length > 0 && (
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <ArrowRightLeft className="h-3.5 w-3.5 text-muted-foreground" />
                                      <select
                                        disabled={movingStudentId === st.id}
                                        defaultValue=""
                                        onChange={(e) => {
                                          if (e.target.value) {
                                            handleMoveStudent(st.id, e.target.value);
                                            e.target.value = "";
                                          }
                                        }}
                                        className="h-8 rounded-lg border border-input bg-background px-2 text-[11px]"
                                      >
                                        <option value="">Déplacer vers...</option>
                                        {peerGroups.map((pg) => (
                                          <option key={pg.id} value={pg.id}>
                                            {pg.name} ({pg.students_count}/{pg.max_capacity})
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  )}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ================= TAB 4: SMS NOTIFICATIONS ================= */}
        <TabsContent value="sms" className="space-y-6">
          <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/5 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span>
                Canal <strong>SMS</strong> actif — Driver configuré :{" "}
                <Badge variant="secondary" className="font-mono uppercase">{smsDriver}</Badge>
                {smsDriver === "log" && (
                  <span className="ml-2 text-muted-foreground">
                    (Mode journalisation en base <code>sms_logs</code> — prêt à brancher Twilio/Vonage/Webhook via <code>.env</code>)
                  </span>
                )}
              </span>
            </div>
            <Button size="sm" variant="outline" onClick={handleDispatchDueNow} className="rounded-xl gap-1.5">
              <Play className="h-3.5 w-3.5" /> Exécuter les envois programmés dus
            </Button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* MANUAL SMS FORM */}
            <form onSubmit={handleSendManualSms} className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <Send className="h-4 w-4 text-indigo-500" /> Envoi SMS Manuel (par défaut)
                </h3>
                <Badge variant="outline">Contrôle immédiat</Badge>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Groupe concerné *</Label>
                <select
                  value={smsManual.group_id}
                  onChange={(e) => setSmsManual((p) => ({ ...p, group_id: e.target.value }))}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  required
                >
                  <option value="">Sélectionnez un groupe</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.students_count} étudiant(s))
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Heure de la séance * (obligatoire)</Label>
                  <Input
                    value={smsManual.session_time}
                    onChange={(e) => setSmsManual((p) => ({ ...p, session_time: e.target.value }))}
                    placeholder="Ex : 14h30 ou 14:30"
                    className="rounded-xl h-10"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Date de la séance (optionnel)</Label>
                  <Input
                    type="date"
                    value={smsManual.session_date}
                    onChange={(e) => setSmsManual((p) => ({ ...p, session_date: e.target.value }))}
                    className="rounded-xl h-10"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Message SMS *</Label>
                  <span className="text-[11px] text-muted-foreground">
                    Variables : <code>{"{prenom}"}</code>, <code>{"{groupe}"}</code>, <code>{"{heure}"}</code>, <code>{"{date}"}</code>
                  </span>
                </div>
                <Textarea
                  rows={4}
                  value={smsManual.message}
                  onChange={(e) => setSmsManual((p) => ({ ...p, message: e.target.value }))}
                  className="rounded-xl text-sm"
                  required
                />
              </div>

              {!manualMessageHasTime && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    Attention : l'heure de la séance n'apparaît pas dans l'aperçu du SMS. Incluez{" "}
                    <code>{"{heure}"}</code> ou saisissez une heure explicite (ex. 14h30).
                  </span>
                </div>
              )}

              <div className="rounded-xl bg-muted/50 border border-border p-3 space-y-1">
                <div className="text-[11px] font-semibold text-muted-foreground">Aperçu SMS (exemple) :</div>
                <div className="text-xs text-foreground">{manualSmsPreview}</div>
              </div>

              <Button
                type="submit"
                disabled={sendingManualSms || !manualMessageHasTime || !smsManual.group_id}
                className="rounded-xl w-full gap-2"
              >
                {sendingManualSms ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                Envoyer le SMS au groupe sélectionné
              </Button>
            </form>

            {/* AUTOMATIC SMS SCHEDULE FORM */}
            <form onSubmit={handleCreateSchedule} className="rounded-2xl border border-border bg-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-sm flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-indigo-500" /> Programmation Automatique (Optionnel)
                </h3>
                <Badge variant="outline">Scheduler / Queue</Badge>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Groupe concerné *</Label>
                <select
                  value={smsScheduleForm.group_id}
                  onChange={(e) => setSmsScheduleForm((p) => ({ ...p, group_id: e.target.value }))}
                  className="flex h-10 w-full rounded-xl border border-input bg-background px-3 text-sm"
                  required
                >
                  <option value="">Sélectionnez un groupe</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} ({g.students_count} étudiant(s))
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Date de la séance *</Label>
                  <Input
                    type="date"
                    value={smsScheduleForm.session_date}
                    onChange={(e) => setSmsScheduleForm((p) => ({ ...p, session_date: e.target.value }))}
                    className="rounded-xl h-10"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Heure de la séance *</Label>
                  <Input
                    value={smsScheduleForm.session_time}
                    onChange={(e) => setSmsScheduleForm((p) => ({ ...p, session_time: e.target.value }))}
                    placeholder="14h30"
                    className="rounded-xl h-10"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs">Date & heure d'envoi du SMS *</Label>
                  <button
                    type="button"
                    onClick={handleSetDayBeforeAt18}
                    className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Définir à J-1 à 18h00
                  </button>
                </div>
                <Input
                  type="datetime-local"
                  value={smsScheduleForm.send_at}
                  onChange={(e) => setSmsScheduleForm((p) => ({ ...p, send_at: e.target.value }))}
                  className="rounded-xl h-10"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">Modèle de message *</Label>
                <Textarea
                  rows={3}
                  value={smsScheduleForm.message_template}
                  onChange={(e) => setSmsScheduleForm((p) => ({ ...p, message_template: e.target.value }))}
                  className="rounded-xl text-sm"
                  required
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsScheduleForm.auto_enabled}
                  onChange={(e) => setSmsScheduleForm((p) => ({ ...p, auto_enabled: e.target.checked }))}
                />
                Activer l'envoi automatique dès que l'heure programmée est atteinte
              </label>

              <Button type="submit" disabled={savingSchedule} variant="secondary" className="rounded-xl w-full gap-2">
                {savingSchedule ? <Loader2 className="h-4 w-4 animate-spin" /> : <CalendarClock className="h-4 w-4" />}
                Programmer cet envoi SMS
              </Button>
            </form>
          </div>

          {/* Scheduled SMS List */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <h3 className="font-bold text-sm">Envois automatiques programmés</h3>
            {schedules.length === 0 ? (
              <p className="text-xs text-muted-foreground">Aucune programmation enregistrée.</p>
            ) : (
              <div className="divide-y divide-border">
                {schedules.map((s) => (
                  <div key={s.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <strong>{s.group?.name || `Groupe #${s.group_id}`}</strong>
                        <Badge variant="outline">Séance : {s.session_date} à {s.session_time}</Badge>
                        <Badge
                          className={
                            s.status === "sent"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                              : s.status === "failed"
                              ? "bg-rose-500/15 text-rose-700 dark:text-rose-300"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          }
                        >
                          {s.status}
                        </Badge>
                        {!s.auto_enabled && s.status === "pending" && (
                          <Badge variant="secondary">En pause</Badge>
                        )}
                      </div>
                      <div className="text-muted-foreground">
                        Envoi prévu : <strong>{new Date(s.send_at).toLocaleString("fr-FR")}</strong> — {s.message_template}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {s.status === "pending" && (
                        <Button size="sm" variant="outline" onClick={() => handleToggleSchedule(s)} className="rounded-xl gap-1">
                          {s.auto_enabled ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                          {s.auto_enabled ? "Pause" : "Activer"}
                        </Button>
                      )}
                      <Button size="icon" variant="ghost" onClick={() => handleDeleteSchedule(s)} className="h-8 w-8 text-destructive">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* SMS Audit Logs */}
          <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Journal des SMS (`sms_logs`)</h3>
              <Button size="sm" variant="ghost" onClick={loadSmsData} className="gap-1.5">
                <RefreshCw className={`h-3.5 w-3.5 ${loadingSms ? "animate-spin" : ""}`} /> Actualiser
              </Button>
            </div>
            {smsLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground">Aucun SMS enregistré pour le moment.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border text-left text-muted-foreground">
                      <th className="py-2 px-2">Date</th>
                      <th className="py-2 px-2">Destinataire</th>
                      <th className="py-2 px-2">Téléphone</th>
                      <th className="py-2 px-2">Groupe / Heure</th>
                      <th className="py-2 px-2">Mode / Driver</th>
                      <th className="py-2 px-2">Statut</th>
                      <th className="py-2 px-2">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {smsLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-muted/30">
                        <td className="py-2 px-2 whitespace-nowrap text-muted-foreground">
                          {new Date(log.created_at).toLocaleString("fr-FR")}
                        </td>
                        <td className="py-2 px-2 font-medium">{log.recipient_name}</td>
                        <td className="py-2 px-2 font-mono">{log.phone || "—"}</td>
                        <td className="py-2 px-2">
                          {log.group?.name || "—"} {log.session_time ? `(${log.session_time})` : ""}
                        </td>
                        <td className="py-2 px-2">
                          <Badge variant="outline" className="text-[10px]">
                            {log.mode} / {log.driver}
                          </Badge>
                        </td>
                        <td className="py-2 px-2">
                          {log.status === "sent" || log.status === "logged" ? (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]">
                              {log.status}
                            </Badge>
                          ) : log.status === "skipped" ? (
                            <Badge variant="secondary" className="text-[10px]">skipped</Badge>
                          ) : (
                            <Badge variant="destructive" className="text-[10px] gap-1">
                              <XCircle className="h-3 w-3" /> failed
                            </Badge>
                          )}
                        </td>
                        <td className="py-2 px-2 max-w-xs truncate" title={log.error_message || log.message}>
                          {log.message}
                          {log.error_message && (
                            <div className="text-destructive text-[10px]">{log.error_message}</div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
