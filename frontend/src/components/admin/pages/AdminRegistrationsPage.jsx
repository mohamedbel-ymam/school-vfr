import React, { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  KeyRound,
  Plus,
  Search,
  ShieldCheck,
  ToggleLeft,
  ToggleRight,
  Trash2,
  Upload,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";

import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Card, CardContent } from "../../ui/card";
import { Input } from "../../ui/input";
import RegistrationApi from "../../../services/api/RegistrationApi";
import { DashboardSkeleton, EmptyState } from "../../dashboard/DashboardPrimitives";

const STATUS_BADGE = {
  pending: { label: "En attente", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30" },
  test_scheduled: { label: "Convoqué au test", cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30" },
  test_passed: { label: "Test réussi", cls: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30" },
  approved: { label: "Admis (Liste)", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30" },
  rejected: { label: "Refusé", cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30" },
};

function toLocalDatetimeInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminRegistrationsPage() {
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("applications"); // applications | periods | whitelist
  const [periods, setPeriods] = useState([]);
  const [classes, setClasses] = useState([]);

  // Applications state
  const [apps, setApps] = useState([]);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [periodFilter, setPeriodFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [genderFilter, setGenderFilter] = useState("");
  const [search, setSearch] = useState("");
  const [selectedApp, setSelectedApp] = useState(null);
  const [adminNotes, setAdminNotes] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [createdCreds, setCreatedCreds] = useState(null);
  const [openingDocIdx, setOpeningDocIdx] = useState(null);
  const [testDateInput, setTestDateInput] = useState("");
  const [testLocationInput, setTestLocationInput] = useState("Salle d'examen — Établissement");
  const [testScoreInput, setTestScoreInput] = useState("");
  const [testPassedInput, setTestPassedInput] = useState(true);

  // Period form state
  const [showPeriodForm, setShowPeriodForm] = useState(false);
  const [editingPeriodId, setEditingPeriodId] = useState(null);
  const [periodForm, setPeriodForm] = useState({
    academic_year: "2026-2027",
    title: "Préinscriptions Année Scolaire 2026-2027",
    starts_at: "",
    ends_at: "",
    is_active: true,
    require_pre_authorization: false,
    max_capacity_per_class: "",
    allowed_levels: [],
    instructions_fr: "Déposez votre dossier de préinscription en ligne. Les candidats retenus seront convoqués à un test d'admission avant confirmation définitive.",
  });

  // Whitelist state
  const [wlPeriodId, setWlPeriodId] = useState("");
  const [whitelist, setWhitelist] = useState([]);
  const [wlForm, setWlForm] = useState({
    student_code: "",
    last_name: "",
    first_name: "",
    target_class_id: "",
  });

  const loadPeriods = useCallback(async () => {
    try {
      const res = await RegistrationApi.listPeriods();
      const list = Array.isArray(res?.data?.data) ? res.data.data : [];
      setPeriods(list);
      setClasses(Array.isArray(res?.data?.classes) ? res.data.classes : []);
      if (list.length > 0 && !wlPeriodId) {
        setWlPeriodId(String(list[0].id));
      }
    } catch {
      toast.error("Impossible de charger les périodes d'inscription.");
    }
  }, [wlPeriodId]);

  const loadApplications = useCallback(async () => {
    try {
      const params = {
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
        ...(periodFilter ? { period_id: periodFilter } : {}),
        ...(classFilter ? { requested_class_id: classFilter } : {}),
        ...(search.trim() ? { search: search.trim() } : {}),
        per_page: 100,
      };
      const res = await RegistrationApi.listApplications(params);
      setApps(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch {
      toast.error("Impossible de charger les dossiers d'inscription.");
    }
  }, [statusFilter, periodFilter, classFilter, search]);

  const loadWhitelist = useCallback(async (pid) => {
    if (!pid) return;
    try {
      const res = await RegistrationApi.listWhitelist(pid);
      setWhitelist(Array.isArray(res?.data?.data) ? res.data.data : []);
    } catch {
      toast.error("Impossible de charger la liste pré-autorisée.");
    }
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await Promise.all([loadPeriods(), loadApplications()]);
      setLoading(false);
    })();
  }, [loadPeriods, loadApplications]);

  useEffect(() => {
    if (tab === "whitelist" && wlPeriodId) {
      loadWhitelist(wlPeriodId);
    }
  }, [tab, wlPeriodId, loadWhitelist]);

  async function handleSavePeriod(e) {
    e.preventDefault();
    const payload = {
      ...periodForm,
      max_capacity_per_class: periodForm.max_capacity_per_class
        ? Number(periodForm.max_capacity_per_class)
        : null,
      allowed_levels:
        periodForm.allowed_levels.length > 0 ? periodForm.allowed_levels.map(Number) : null,
    };
    try {
      if (editingPeriodId) {
        await RegistrationApi.updatePeriod(editingPeriodId, payload);
        toast.success("Période mise à jour.");
      } else {
        await RegistrationApi.createPeriod(payload);
        toast.success("Période créée avec succès !");
      }
      setShowPeriodForm(false);
      setEditingPeriodId(null);
      loadPeriods();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'enregistrement de la période.");
    }
  }

  async function handleTogglePeriod(p) {
    try {
      await RegistrationApi.togglePeriod(p.id, !p.is_active);
      toast.success(!p.is_active ? "Période activée." : "Période désactivée.");
      loadPeriods();
    } catch {
      toast.error("Impossible de modifier le statut.");
    }
  }

  async function handleDeletePeriod(id) {
    try {
      await RegistrationApi.deletePeriod(id);
      toast.success("Période supprimée.");
      loadPeriods();
    } catch {
      toast.error("Erreur lors de la suppression.");
    }
  }

  function startEditPeriod(p) {
    setEditingPeriodId(p.id);
    setPeriodForm({
      academic_year: p.academic_year || "",
      title: p.title || "",
      starts_at: toLocalDatetimeInput(p.starts_at),
      ends_at: toLocalDatetimeInput(p.ends_at),
      is_active: Boolean(p.is_active),
      require_pre_authorization: Boolean(p.require_pre_authorization),
      max_capacity_per_class: p.max_capacity_per_class ?? "",
      allowed_levels: Array.isArray(p.allowed_levels) ? p.allowed_levels.map(Number) : [],
      instructions_fr: p.instructions_fr || "",
    });
    setShowPeriodForm(true);
  }

  async function handleAddWhitelist(e) {
    e.preventDefault();
    if (!wlPeriodId) return;
    try {
      await RegistrationApi.addWhitelistEntry(wlPeriodId, {
        ...wlForm,
        target_class_id: wlForm.target_class_id ? Number(wlForm.target_class_id) : null,
      });
      toast.success("Élève ajouté à la liste pré-autorisée.");
      setWlForm({ student_code: "", last_name: "", first_name: "", target_class_id: "" });
      loadWhitelist(wlPeriodId);
      loadPeriods();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'ajout.");
    }
  }

  async function handleCsvUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !wlPeriodId) return;
    try {
      const res = await RegistrationApi.importWhitelistCsv(wlPeriodId, file);
      toast.success(res?.data?.message || "Import CSV terminé !");
      loadWhitelist(wlPeriodId);
      loadPeriods();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Échec de l'import CSV.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleOpenPrivateDocument(applicationId, idx, doc) {
    setOpeningDocIdx(idx);
    try {
      const res = await RegistrationApi.fetchDocumentBlob(applicationId, idx);
      const mime = res.headers?.["content-type"] || doc?.mime || "application/octet-stream";
      const blob = new Blob([res.data], { type: mime });
      const blobUrl = URL.createObjectURL(blob);
      const win = window.open(blobUrl, "_blank", "noopener");
      if (!win) {
        // Fallback download if popup blocker blocked window.open
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = doc?.original_name || `document-${idx + 1}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible d'ouvrir la pièce justificative.");
    } finally {
      setOpeningDocIdx(null);
    }
  }

  async function handleScheduleTest(e) {
    e.preventDefault();
    if (!selectedApp || !testDateInput) {
      toast.error("Veuillez indiquer la date et l'heure du test d'admission.");
      return;
    }
    setActionBusy(true);
    try {
      const res = await RegistrationApi.scheduleTest(selectedApp.id, {
        test_date: testDateInput,
        test_location: testLocationInput || "Établissement",
        admin_notes: adminNotes,
      });
      toast.success(res?.data?.message || "Convocation au test enregistrée !");
      setSelectedApp(res?.data?.data || selectedApp);
      loadApplications();
      loadPeriods();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la convocation.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleRecordTestResult(e) {
    e.preventDefault();
    if (!selectedApp || testScoreInput === "") {
      toast.error("Veuillez saisir la note obtenue au test (sur 20).");
      return;
    }
    setActionBusy(true);
    try {
      const res = await RegistrationApi.recordTestResult(selectedApp.id, {
        test_score: Number(testScoreInput),
        test_passed: Boolean(testPassedInput),
        admin_notes: adminNotes,
      });
      toast.success(res?.data?.message || "Résultat du test enregistré !");
      setSelectedApp(res?.data?.data || selectedApp);
      loadApplications();
      loadPeriods();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de l'enregistrement du test.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleApprove() {
    if (!selectedApp) return;
    setActionBusy(true);
    try {
      const res = await RegistrationApi.approveApplication(selectedApp.id, {
        admin_notes: adminNotes,
      });
      toast.success(res?.data?.message || "Dossier validé et comptes créés !");
      setCreatedCreds(res?.data?.credentials || null);
      setSelectedApp(res?.data?.data || selectedApp);
      loadApplications();
      loadPeriods();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la validation.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleReject() {
    if (!selectedApp) return;
    setActionBusy(true);
    try {
      const res = await RegistrationApi.rejectApplication(selectedApp.id, {
        admin_notes: adminNotes,
      });
      toast.success("Dossier refusé.");
      setSelectedApp(res?.data?.data || null);
      loadApplications();
      loadPeriods();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors du refus.");
    } finally {
      setActionBusy(false);
    }
  }

  if (loading) return <DashboardSkeleton kpiCount={3} />;

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* HEADER */}
      <div className="rounded-3xl border border-border/70 bg-gradient-to-br from-slate-900 via-indigo-950 to-emerald-950 text-white p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-emerald-200 border border-white/15">
            <UserPlus className="h-3.5 w-3.5" />
            <span>Préinscriptions &amp; Tests d&apos;admission • Administration</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Gestion des Préinscriptions &amp; Admissions</h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Gérez les sessions de préinscription, convoquez les candidats aux tests d&apos;admission, enregistrez leurs résultats et confirmez leur ajout définitif à la liste des élèves.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="rounded-xl"
            onClick={() => window.open("/preinscription", "_blank")}
          >
            <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
            Voir le portail public
          </Button>
          <Button
            type="button"
            size="sm"
            className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
            onClick={() => {
              setEditingPeriodId(null);
              setShowPeriodForm(true);
              setTab("periods");
            }}
          >
            <Plus className="h-4 w-4 mr-1.5" />
            Nouvelle période
          </Button>
        </div>
      </div>

      {/* TABS */}
      <div className="inline-flex flex-wrap rounded-xl bg-muted p-1 text-xs gap-1">
        {[
          { id: "applications", label: `Dossiers reçus (${apps.length})`, icon: ClipboardCheck },
          { id: "periods", label: `Périodes (${periods.length})`, icon: CalendarClock },
          { id: "whitelist", label: "Liste pré-autorisée (CSV)", icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg font-semibold transition-all ${
                tab === t.id ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: APPLICATIONS ==================== */}
      {tab === "applications" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex flex-wrap rounded-xl bg-muted p-1 text-xs">
              {[
                { id: "pending", label: "En attente" },
                { id: "test_scheduled", label: "Convoqués au test" },
                { id: "test_passed", label: "Test réussi" },
                { id: "approved", label: "Admis" },
                { id: "rejected", label: "Refusés" },
                { id: "all", label: "Tous" },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1 rounded-lg font-semibold ${
                    statusFilter === st.id ? "bg-background text-foreground shadow-xs" : "text-muted-foreground"
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
            >
              <option value="">Toutes les périodes</option>
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.academic_year} — {p.title}
                </option>
              ))}
            </select>

            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
            >
              <option value="">Toutes les classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value)}
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
            >
              <option value="">Tous genres</option>
              <option value="m">Masculin</option>
              <option value="f">Féminin</option>
            </select>

            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Référence, code Massar, nom, e-mail…"
                className="pl-8 h-9 text-xs rounded-xl"
              />
            </div>

            {(periodFilter || classFilter || genderFilter || search || statusFilter !== "all") && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="rounded-xl text-xs"
                onClick={() => {
                  setStatusFilter("all");
                  setPeriodFilter("");
                  setClassFilter("");
                  setGenderFilter("");
                  setSearch("");
                }}
              >
                Réinitialiser
              </Button>
            )}
          </div>

          {(() => {
            const visibleApps = genderFilter
              ? apps.filter((a) => a.gender === genderFilter)
              : apps;
            return visibleApps.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Aucun dossier trouvé"
              description="Aucun dossier ne correspond aux filtres sélectionnés."
            />
          ) : (
            <Card className="rounded-2xl border-border/70 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 border-b border-border/70 text-muted-foreground">
                    <tr>
                      <th className="text-left p-3 font-semibold">Référence</th>
                      <th className="text-left p-3 font-semibold">Élève &amp; Code</th>
                      <th className="text-left p-3 font-semibold">Classe demandée</th>
                      <th className="text-left p-3 font-semibold">Tuteur</th>
                      <th className="text-left p-3 font-semibold">Pièces</th>
                      <th className="text-left p-3 font-semibold">Statut</th>
                      <th className="text-right p-3 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {visibleApps.map((a) => {
                      const st = STATUS_BADGE[a.status] || STATUS_BADGE.pending;
                      const initials = `${(a.first_name || "")[0] || ""}${(a.last_name || "")[0] || ""}`.toUpperCase() || "EL";
                      return (
                        <tr key={a.id} className="hover:bg-muted/25">
                          <td className="p-3 font-mono font-bold">{a.reference_number}</td>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              <div className="h-8 w-8 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold text-[11px] flex items-center justify-center shrink-0">
                                {initials}
                              </div>
                              <div>
                                <div className="font-semibold text-foreground">{a.first_name} {a.last_name}</div>
                                <div className="text-[11px] font-mono text-muted-foreground">{a.student_code} • {a.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="p-3">
                            <Badge variant="secondary" className="text-[11px] font-semibold">
                              {a.requested_class?.name || "—"}
                            </Badge>
                          </td>
                          <td className="p-3">
                            <div className="font-medium">{a.parent_first_name} {a.parent_last_name}</div>
                            <div className="text-[11px] text-muted-foreground">{a.parent_email} • {a.parent_phone}</div>
                          </td>
                          <td className="p-3">{(a.documents || []).length} fichier(s)</td>
                          <td className="p-3">
                            <Badge variant="outline" className={`text-[10px] ${st.cls}`}>{st.label}</Badge>
                          </td>
                          <td className="p-3 text-right">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className="rounded-xl text-xs"
                              onClick={() => {
                                setSelectedApp(a);
                                setAdminNotes(a.admin_notes || "");
                                setTestDateInput(toLocalDatetimeInput(a.test_date));
                                setTestLocationInput(a.test_location || "Salle d'examen — Établissement");
                                setTestScoreInput(a.test_score != null ? String(a.test_score) : "");
                                setTestPassedInput(a.test_passed ?? true);
                                setCreatedCreds(null);
                              }}
                            >
                              Examiner
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Card>
          );
          })()}
        </div>
      )}

      {/* ==================== TAB 2: PERIODS ==================== */}
      {tab === "periods" && (
        <div className="space-y-4">
          {showPeriodForm && (
            <Card className="rounded-2xl border-indigo-500/40">
              <CardContent className="p-5">
                <form onSubmit={handleSavePeriod} className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold">
                      {editingPeriodId ? "Modifier la période d'inscription" : "Créer une période d'inscription"}
                    </h2>
                    <Button type="button" size="icon" variant="ghost" onClick={() => setShowPeriodForm(false)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Année scolaire *</label>
                      <Input required value={periodForm.academic_year} onChange={(e) => setPeriodForm({ ...periodForm, academic_year: e.target.value })} placeholder="2026-2027" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Titre affiché *</label>
                      <Input required value={periodForm.title} onChange={(e) => setPeriodForm({ ...periodForm, title: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Date &amp; heure d&apos;ouverture *</label>
                      <Input type="datetime-local" required value={periodForm.starts_at} onChange={(e) => setPeriodForm({ ...periodForm, starts_at: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Date &amp; heure de clôture *</label>
                      <Input type="datetime-local" required value={periodForm.ends_at} onChange={(e) => setPeriodForm({ ...periodForm, ends_at: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold">Capacité max par classe (optionnel)</label>
                      <Input type="number" min={1} value={periodForm.max_capacity_per_class} onChange={(e) => setPeriodForm({ ...periodForm, max_capacity_per_class: e.target.value })} placeholder="Ex: 30" />
                    </div>
                    <div className="flex flex-col justify-center gap-2 pt-4">
                      <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input type="checkbox" checked={periodForm.is_active} onChange={(e) => setPeriodForm({ ...periodForm, is_active: e.target.checked })} className="accent-emerald-600" />
                        Période active
                      </label>
                      <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                        <input type="checkbox" checked={periodForm.require_pre_authorization} onChange={(e) => setPeriodForm({ ...periodForm, require_pre_authorization: e.target.checked })} className="accent-indigo-600" />
                        Exiger une pré-autorisation (Liste blanche obligatoire)
                      </label>
                    </div>
                  </div>

                  {/* Allowed levels multi-select */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold">
                      Classes ouvertes (laisser vide = toutes les classes)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {classes.map((c) => {
                        const checked = periodForm.allowed_levels.includes(c.id);
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() =>
                              setPeriodForm((prev) => ({
                                ...prev,
                                allowed_levels: checked
                                  ? prev.allowed_levels.filter((id) => id !== c.id)
                                  : [...prev.allowed_levels, c.id],
                              }))
                            }
                            className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                              checked ? "bg-primary text-primary-foreground border-primary" : "bg-muted/30 border-border"
                            }`}
                          >
                            {c.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold">Consignes affichées aux familles (Français)</label>
                    <textarea
                      rows={3}
                      value={periodForm.instructions_fr}
                      onChange={(e) => setPeriodForm({ ...periodForm, instructions_fr: e.target.value })}
                      className="w-full rounded-xl border border-input bg-background p-2.5 text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" size="sm" onClick={() => setShowPeriodForm(false)}>Annuler</Button>
                    <Button type="submit" size="sm">Enregistrer la période</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {periods.map((p) => (
              <Card key={p.id} className="rounded-2xl border-border/70">
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <Badge variant="secondary" className="text-[10px]">{p.academic_year}</Badge>
                        <Badge variant="outline" className={`text-[10px] ${p.is_active ? "text-emerald-600 border-emerald-500/40" : "text-muted-foreground"}`}>
                          {p.is_active ? "Active" : "Inactive"}
                        </Badge>
                        {p.require_pre_authorization && (
                          <Badge variant="outline" className="text-[10px] text-indigo-600 border-indigo-500/40">
                            Liste blanche requise ({p.whitelist_count})
                          </Badge>
                        )}
                      </div>
                      <h3 className="text-sm font-bold">{p.title}</h3>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Du {new Date(p.starts_at).toLocaleString("fr-FR")} au {new Date(p.ends_at).toLocaleString("fr-FR")}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleTogglePeriod(p)}
                      className="text-muted-foreground hover:text-foreground"
                      title="Activer / Désactiver"
                    >
                      {p.is_active ? <ToggleRight className="h-6 w-6 text-emerald-500" /> : <ToggleLeft className="h-6 w-6" />}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="rounded-xl bg-amber-500/10 p-2">
                      <div className="font-bold text-amber-600">{p.pending_count ?? 0}</div>
                      <div className="text-[10px] text-muted-foreground">En attente</div>
                    </div>
                    <div className="rounded-xl bg-emerald-500/10 p-2">
                      <div className="font-bold text-emerald-600">{p.approved_count ?? 0}</div>
                      <div className="text-[10px] text-muted-foreground">Validées</div>
                    </div>
                    <div className="rounded-xl bg-rose-500/10 p-2">
                      <div className="font-bold text-rose-600">{p.rejected_count ?? 0}</div>
                      <div className="text-[10px] text-muted-foreground">Refusées</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <Button type="button" size="sm" variant="outline" className="rounded-xl text-xs" onClick={() => startEditPeriod(p)}>
                      Modifier
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => handleDeletePeriod(p.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: WHITELIST & CSV IMPORT ==================== */}
      {tab === "whitelist" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <select
              value={wlPeriodId}
              onChange={(e) => setWlPeriodId(e.target.value)}
              className="h-9 rounded-xl border border-input bg-background px-3 text-xs min-w-[260px]"
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.academic_year} — {p.title}
                </option>
              ))}
            </select>

            <label className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2 text-xs font-semibold cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              Importer un fichier CSV (code,nom,prenom,classe)
              <input type="file" accept=".csv,.txt" onChange={handleCsvUpload} className="hidden" />
            </label>
          </div>

          <Card className="rounded-2xl border-border/70">
            <CardContent className="p-4">
              <form onSubmit={handleAddWhitelist} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 items-end">
                <Input required placeholder="Code Massar / Matricule *" value={wlForm.student_code} onChange={(e) => setWlForm({ ...wlForm, student_code: e.target.value.toUpperCase() })} className="text-xs" />
                <Input required placeholder="Nom *" value={wlForm.last_name} onChange={(e) => setWlForm({ ...wlForm, last_name: e.target.value })} className="text-xs" />
                <Input required placeholder="Prénom *" value={wlForm.first_name} onChange={(e) => setWlForm({ ...wlForm, first_name: e.target.value })} className="text-xs" />
                <select value={wlForm.target_class_id} onChange={(e) => setWlForm({ ...wlForm, target_class_id: e.target.value })} className="h-9 rounded-md border border-input bg-background px-2 text-xs">
                  <option value="">Classe libre</option>
                  {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                <Button type="submit" size="sm" className="rounded-xl">Ajouter</Button>
              </form>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-border/70 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-muted/40 border-b border-border/70 text-muted-foreground">
                  <tr>
                    <th className="text-left p-3 font-semibold">Code élève</th>
                    <th className="text-left p-3 font-semibold">Nom &amp; Prénom</th>
                    <th className="text-left p-3 font-semibold">Classe cible</th>
                    <th className="text-left p-3 font-semibold">Statut</th>
                    <th className="text-right p-3 font-semibold">Supprimer</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {whitelist.map((w) => (
                    <tr key={w.id}>
                      <td className="p-3 font-mono font-bold">{w.student_code}</td>
                      <td className="p-3">{w.last_name} {w.first_name}</td>
                      <td className="p-3">{w.target_class?.name || "Toutes classes ouvertes"}</td>
                      <td className="p-3">
                        <Badge variant="outline" className={`text-[10px] ${w.is_used ? "text-emerald-600 border-emerald-500/30" : "text-sky-600 border-sky-500/30"}`}>
                          {w.is_used ? "Utilisé" : "Disponible"}
                        </Badge>
                      </td>
                      <td className="p-3 text-right">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-destructive"
                          onClick={async () => {
                            await RegistrationApi.deleteWhitelistEntry(w.id);
                            loadWhitelist(wlPeriodId);
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {whitelist.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-muted-foreground">
                        Aucun élève dans la liste pré-autorisée pour cette période.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ==================== APPLICATION REVIEW DRAWER / MODAL ==================== */}
      {selectedApp && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end">
          <div className="w-full max-w-2xl bg-background h-full overflow-y-auto p-6 shadow-2xl border-l border-border space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
              <div>
                <div className="font-mono text-xs text-muted-foreground">{selectedApp.reference_number}</div>
                <h2 className="text-xl font-bold">{selectedApp.first_name} {selectedApp.last_name}</h2>
                <div className="text-xs text-muted-foreground">
                  Code : <span className="font-mono font-semibold">{selectedApp.student_code}</span> • Classe : <strong>{selectedApp.requested_class?.name}</strong>
                </div>
              </div>
              <Button type="button" size="icon" variant="ghost" onClick={() => setSelectedApp(null)}>
                <X className="h-5 w-5" />
              </Button>
            </div>

            {/* Generated Temporary Credentials Banner */}
            {createdCreds && (
              <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-300 text-sm">
                  <KeyRound className="h-4 w-4" />
                  Comptes créés — Identifiants temporaires à transmettre
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl bg-background/80 p-3 border border-border/60 space-y-1">
                    <div className="font-bold text-indigo-600 dark:text-indigo-400">Compte Élève (Nouveau)</div>
                    <div className="font-mono">E-mail : {createdCreds.student.email}</div>
                    <div className="font-mono font-bold">Mot de passe : {createdCreds.student.password}</div>
                  </div>
                  <div className="rounded-xl bg-background/80 p-3 border border-border/60 space-y-1">
                    <div className="font-bold text-emerald-600 dark:text-emerald-400">
                      {createdCreds.parent.created ? "Compte Parent (Nouveau)" : "Compte Parent (Existant lié)"}
                    </div>
                    <div className="font-mono">E-mail : {createdCreds.parent.email}</div>
                    <div className="font-mono font-bold">
                      {createdCreds.parent.password
                        ? `Mot de passe : ${createdCreds.parent.password}`
                        : "Mot de passe existant conservé"}
                    </div>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => {
                    const txt = `Élève: ${createdCreds.student.email} / ${createdCreds.student.password}\nParent: ${createdCreds.parent.email} / ${createdCreds.parent.password || "(compte existant lié)"}`;
                    navigator.clipboard?.writeText(txt);
                    toast.success("Identifiants copiés !");
                  }}
                >
                  <Copy className="h-3.5 w-3.5 mr-1.5" />
                  Copier les identifiants
                </Button>
              </div>
            )}

            {/* Applicant Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl border border-border/70 p-3.5 space-y-1">
                <div className="font-bold text-sm text-indigo-600 dark:text-indigo-400">Informations Élève</div>
                <p><strong>Naissance :</strong> {selectedApp.date_of_birth}</p>
                <p><strong>Genre :</strong> {selectedApp.gender === "m" ? "Masculin" : "Féminin"}</p>
                <p><strong>E-mail :</strong> {selectedApp.email}</p>
                <p><strong>Téléphone :</strong> {selectedApp.phone || "—"}</p>
                <p><strong>Adresse :</strong> {selectedApp.address || "—"}</p>
              </div>
              <div className="rounded-2xl border border-border/70 p-3.5 space-y-1">
                <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">Informations Tuteur</div>
                <p><strong>Nom :</strong> {selectedApp.parent_first_name} {selectedApp.parent_last_name}</p>
                <p><strong>E-mail :</strong> {selectedApp.parent_email}</p>
                <p><strong>Téléphone :</strong> {selectedApp.parent_phone}</p>
              </div>
            </div>

            {/* Private Documents Preview */}
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                Pièces justificatives privées ({(selectedApp.documents || []).length})
              </div>
              {(selectedApp.documents || []).length === 0 ? (
                <p className="text-xs text-muted-foreground">Aucune pièce jointe.</p>
              ) : (
                <div className="space-y-2">
                  {selectedApp.documents.map((doc, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-border/70 bg-muted/20 p-3 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 text-indigo-500 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{doc.label || doc.original_name}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {doc.original_name} • {Math.round((doc.size || 0) / 1024)} Ko
                          </div>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="rounded-lg text-xs shrink-0"
                        disabled={openingDocIdx === idx}
                        onClick={() => handleOpenPrivateDocument(selectedApp.id, idx, doc)}
                      >
                        <ExternalLink className="h-3.5 w-3.5 mr-1" />
                        {openingDocIdx === idx ? "Ouverture…" : "Ouvrir"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Admin Notes & 3-Stage Admission Pipeline */}
            <div className="space-y-4 border-t border-border pt-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Remarque de l&apos;administration (visible sur le suivi)</label>
                <textarea
                  rows={2}
                  value={adminNotes}
                  onChange={(e) => setAdminNotes(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background p-2.5 text-xs"
                  placeholder="Ex: Merci de vous présenter 15 minutes avant le test avec une pièce d'identité."
                />
              </div>

              {selectedApp.status !== "approved" && (
                <>
                  {/* Step 1: Schedule Admission Test */}
                  <form
                    onSubmit={handleScheduleTest}
                    className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-3.5 space-y-2.5"
                  >
                    <div className="text-xs font-bold text-sky-700 dark:text-sky-300">
                      Étape 1 — Convocation au test d&apos;admission
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <Input
                        type="datetime-local"
                        required
                        value={testDateInput}
                        onChange={(e) => setTestDateInput(e.target.value)}
                        className="text-xs"
                      />
                      <Input
                        required
                        value={testLocationInput}
                        onChange={(e) => setTestLocationInput(e.target.value)}
                        placeholder="Lieu / Salle du test"
                        className="text-xs"
                      />
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" variant="outline" className="rounded-xl text-xs" disabled={actionBusy}>
                        <CalendarClock className="h-3.5 w-3.5 mr-1.5" />
                        Convoquer au test d&apos;admission
                      </Button>
                    </div>
                  </form>

                  {/* Step 2: Record Test Score & Pass/Fail */}
                  <form
                    onSubmit={handleRecordTestResult}
                    className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-3.5 space-y-2.5"
                  >
                    <div className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                      Étape 2 — Résultat du test d&apos;admission
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <Input
                        type="number"
                        step="0.25"
                        min={0}
                        max={20}
                        required
                        value={testScoreInput}
                        onChange={(e) => setTestScoreInput(e.target.value)}
                        placeholder="Note du test (sur 20)"
                        className="text-xs"
                      />
                      <select
                        value={testPassedInput ? "pass" : "fail"}
                        onChange={(e) => setTestPassedInput(e.target.value === "pass")}
                        className="h-9 rounded-md border border-input bg-background px-3 text-xs"
                      >
                        <option value="pass">Test réussi (Admissible)</option>
                        <option value="fail">Test non réussi (Refusé)</option>
                      </select>
                    </div>
                    <div className="flex justify-end">
                      <Button type="submit" size="sm" variant="outline" className="rounded-xl text-xs" disabled={actionBusy}>
                        <ClipboardCheck className="h-3.5 w-3.5 mr-1.5" />
                        Enregistrer le résultat du test
                      </Button>
                    </div>
                  </form>

                  {/* Step 3: Final Confirmation -> Add to Student List */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-xl text-rose-600 border-rose-500/30 hover:bg-rose-500/10"
                      disabled={actionBusy}
                      onClick={handleReject}
                    >
                      <XCircle className="h-4 w-4 mr-1.5" />
                      Refuser le dossier
                    </Button>

                    <Button
                      type="button"
                      className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
                      disabled={actionBusy || selectedApp.status !== "test_passed"}
                      title={
                        selectedApp.status !== "test_passed"
                          ? "Enregistrez d'abord la réussite au test d'admission (Étape 2)"
                          : "Ajouter officiellement l'élève à la liste et créer les comptes"
                      }
                      onClick={handleApprove}
                    >
                      <CheckCircle2 className="h-4 w-4 mr-1.5" />
                      Confirmer l&apos;admission &amp; Ajouter à la liste
                    </Button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
