import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileUp,
  Lock,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  ArrowRight,
  ArrowLeft,
  Loader2,
} from "lucide-react";

import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import RegistrationApi from "../../services/api/RegistrationApi";

const STEPS = [
  { num: 1, label: "Éligibilité", icon: ShieldCheck },
  { num: 2, label: "Élève & Classe", icon: UserCheck },
  { num: 3, label: "Tuteur / Parent", icon: Users },
  { num: 4, label: "Pièces jointes", icon: FileUp },
  { num: 5, label: "Récapitulatif", icon: ClipboardList },
];

const DOC_PRESETS = [
  "Extrait d'acte de naissance / CNI",
  "Dernier bulletin / Relevé de notes",
  "Photo d'identité récente",
  "Certificat de scolarité",
];

function useCountdown(endsAtIso) {
  const [text, setText] = useState("");
  useEffect(() => {
    if (!endsAtIso) return undefined;
    const tick = () => {
      const diff = new Date(endsAtIso).getTime() - Date.now();
      if (diff <= 0) {
        setText("Session clôturée");
        return;
      }
      const d = Math.floor(diff / 86400000);
      const h = Math.floor((diff % 86400000) / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      setText(`${d}j ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [endsAtIso]);
  return text;
}

export default function PublicRegistrationPage() {
  const [loading, setLoading] = useState(true);
  const [statusData, setStatusData] = useState(null);
  const [step, setStep] = useState(1);
  const [verifying, setVerifying] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [lockedTargetClassId, setLockedTargetClassId] = useState(null);

  const [form, setForm] = useState({
    student_code: "",
    last_name: "",
    first_name: "",
    date_of_birth: "",
    gender: "m",
    email: "",
    phone: "",
    address: "",
    requested_class_id: "",
    parent_first_name: "",
    parent_last_name: "",
    parent_email: "",
    parent_phone: "",
  });

  const [files, setFiles] = useState([]); // [{ file, label }]

  useEffect(() => {
    let alive = true;
    RegistrationApi.getPublicStatus()
      .then((res) => {
        if (alive) setStatusData(res?.data || { open: false });
      })
      .catch(() => {
        if (alive) setStatusData({ open: false, message: "Impossible de vérifier l'état des inscriptions." });
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const period = statusData?.period || null;
  const classes = statusData?.classes || [];
  const countdown = useCountdown(period?.ends_at);

  async function handleStep1Verify(e) {
    e.preventDefault();
    if (!form.student_code.trim()) {
      toast.error("Veuillez saisir le code élève (Massar / CNE / Matricule).");
      return;
    }
    if (period?.require_pre_authorization && !form.last_name.trim()) {
      toast.error("Veuillez saisir votre nom de famille pour vérifier votre pré-autorisation.");
      return;
    }
    setVerifying(true);
    try {
      const res = await RegistrationApi.verifyEligibility({
        student_code: form.student_code.trim(),
        last_name: form.last_name.trim(),
      });
      const prefill = res?.data?.prefill || {};
      setForm((prev) => ({
        ...prev,
        student_code: prefill.student_code || prev.student_code.trim().toUpperCase(),
        first_name: prefill.first_name || prev.first_name,
        last_name: prefill.last_name || prev.last_name,
        requested_class_id: prefill.target_class_id
          ? String(prefill.target_class_id)
          : prev.requested_class_id || (classes[0]?.id ? String(classes[0].id) : ""),
      }));
      if (prefill.target_class_id) {
        setLockedTargetClassId(String(prefill.target_class_id));
      }
      toast.success(res?.data?.message || "Éligibilité confirmée !");
      setStep(2);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Éligibilité non confirmée.");
    } finally {
      setVerifying(false);
    }
  }

  function handleAddFiles(e) {
    const incoming = Array.from(e.target.files || []);
    if (incoming.length === 0) return;

    const valid = [];
    for (const f of incoming) {
      if (f.size > 5 * 1024 * 1024) {
        toast.error(`« ${f.name} » dépasse la limite de 5 Mo.`);
        continue;
      }
      if (!/\.(pdf|jpe?g|png)$/i.test(f.name)) {
        toast.error(`Format non autorisé pour « ${f.name} » (PDF, JPG ou PNG uniquement).`);
        continue;
      }
      valid.push({
        file: f,
        label: DOC_PRESETS[files.length + valid.length] || f.name,
      });
    }

    setFiles((prev) => [...prev, ...valid].slice(0, 5));
    e.target.value = "";
  }

  async function handleFinalSubmit() {
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== null && v !== undefined && String(v).trim() !== "") {
          fd.append(k, String(v).trim());
        }
      });
      files.forEach((item, idx) => {
        fd.append(`documents[${idx}]`, item.file);
        fd.append(`document_labels[${idx}]`, item.label || item.file.name);
      });

      const res = await RegistrationApi.submitApplication(fd);
      setReceipt(res?.data?.data || null);
      toast.success("Demande d'inscription enregistrée avec succès !");
    } catch (err) {
      const msg = err?.response?.data?.message || "Erreur lors de l'envoi du dossier.";
      const errors = err?.response?.data?.errors;
      const firstErr = errors ? Object.values(errors).flat()[0] : null;
      toast.error(firstErr || msg);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-16 px-4 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin" />
        Vérification de la période de préinscription…
      </div>
    );
  }

  // CLOSED SCREEN
  if (!statusData?.open) {
    const next = statusData?.next_period;
    return (
      <div className="max-w-2xl mx-auto py-14 px-4">
        <Card className="rounded-3xl border-border/70 overflow-hidden shadow-sm">
          <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-8 text-center space-y-3">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
              <Lock className="h-7 w-7 text-amber-300" />
            </div>
            <h1 className="text-2xl font-bold">Les préinscriptions sont actuellement fermées</h1>
            <p className="text-sm text-slate-300 max-w-lg mx-auto">
              {statusData?.message ||
                "Aucune session de préinscription en ligne n'est ouverte à cette date."}
            </p>
          </div>
          <CardContent className="p-6 space-y-5 text-center">
            {next && (
              <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/8 p-4 space-y-1">
                <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Prochaine session programmée
                </div>
                <div className="text-base font-bold text-foreground">
                  {next.title} ({next.academic_year})
                </div>
                <div className="text-xs text-muted-foreground">
                  Ouverture le{" "}
                  <strong>{new Date(next.starts_at).toLocaleString("fr-FR")}</strong> — Clôture le{" "}
                  <strong>{new Date(next.ends_at).toLocaleString("fr-FR")}</strong>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button asChild className="rounded-xl">
                <Link to="/preinscription/suivi">
                  <Search className="h-4 w-4 mr-1.5" />
                  Suivre une préinscription existante
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link to="/">Retour à l&apos;accueil</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  // FINAL RECEIPT SCREEN
  if (receipt) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <Card className="rounded-3xl border-emerald-500/40 overflow-hidden shadow-sm">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-7 text-center space-y-2">
            <CheckCircle2 className="h-12 w-12 mx-auto" />
            <h1 className="text-2xl font-bold">Dossier de préinscription enregistré !</h1>
            <p className="text-sm text-emerald-50">
              Votre préinscription pour {receipt.academic_year} est enregistrée. Vous serez convoqué(e) à un test d&apos;admission avant confirmation définitive sur la liste des élèves.
            </p>
          </div>
          <CardContent className="p-6 space-y-5">
            <div className="rounded-2xl border border-dashed border-emerald-500/50 bg-emerald-500/8 p-5 text-center space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Votre numéro de suivi de préinscription
              </div>
              <div className="text-3xl font-mono font-extrabold tracking-widest text-emerald-700 dark:text-emerald-300">
                {receipt.reference_number}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-xl"
                onClick={() => {
                  navigator.clipboard?.writeText(receipt.reference_number);
                  toast.success("Numéro de suivi copié !");
                }}
              >
                <Copy className="h-3.5 w-3.5 mr-1.5" />
                Copier la référence
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-border/70 p-3">
                <div className="text-muted-foreground">Candidat</div>
                <div className="font-bold text-sm">{receipt.student_name}</div>
              </div>
              <div className="rounded-xl border border-border/70 p-3">
                <div className="text-muted-foreground">Code élève (Massar / Matricule)</div>
                <div className="font-mono font-bold text-sm">{receipt.student_code}</div>
              </div>
              <div className="rounded-xl border border-border/70 p-3">
                <div className="text-muted-foreground">Classe demandée</div>
                <div className="font-bold text-sm">{receipt.requested_class}</div>
              </div>
              <div className="rounded-xl border border-border/70 p-3">
                <div className="text-muted-foreground">Prochaine étape</div>
                <Badge className="mt-0.5 bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
                  Convocation au test d&apos;admission
                </Badge>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Button asChild className="rounded-xl">
                <Link to="/preinscription/suivi">
                  <Search className="h-4 w-4 mr-1.5" />
                  Suivre ma convocation au test
                </Link>
              </Button>
              <Button asChild variant="outline" className="rounded-xl">
                <Link to="/">Retour à l&apos;accueil</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const selectedClassName =
    classes.find((c) => String(c.id) === String(form.requested_class_id))?.name || "—";

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      {/* ACTIVE PERIOD HERO */}
      <div className="rounded-3xl border border-border/70 bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-950 text-white p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 text-xs font-semibold text-emerald-200">
            <CalendarClock className="h-3.5 w-3.5" />
            Préinscriptions ouvertes • {period.academic_year}
          </span>
          {countdown && (
            <span className="rounded-xl bg-white/10 px-3 py-1 font-mono text-xs font-semibold text-amber-200 border border-white/15">
              Clôture dans : {countdown}
            </span>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold">{period.title}</h1>
        <p className="text-xs text-sky-200 font-medium">
          Parcours d&apos;admission : 1. Préinscription en ligne → 2. Test d&apos;admission → 3. Confirmation et ajout à la liste des élèves.
        </p>
        {period.instructions_fr && (
          <p className="text-sm text-slate-300 whitespace-pre-line">{period.instructions_fr}</p>
        )}
        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-slate-300">
          <span>Du {new Date(period.starts_at).toLocaleDateString("fr-FR")}</span>
          <span>•</span>
          <span>Au {new Date(period.ends_at).toLocaleDateString("fr-FR")}</span>
          <Link
            to="/preinscription/suivi"
            className="ml-auto inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold underline underline-offset-2"
          >
            <Search className="h-3.5 w-3.5" />
            Déjà préinscrit ? Suivre mon dossier &amp; test
          </Link>
        </div>
      </div>

      {/* STEPPER */}
      <div className="grid grid-cols-5 gap-2">
        {STEPS.map((s) => {
          const Icon = s.icon;
          const active = step === s.num;
          const done = step > s.num;
          return (
            <div
              key={s.num}
              className={`rounded-2xl border p-2.5 text-center transition-all ${
                active
                  ? "border-primary bg-primary/10 text-primary"
                  : done
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-border/70 bg-muted/25 text-muted-foreground"
              }`}
            >
              <Icon className="h-4 w-4 mx-auto mb-1" />
              <div className="text-[11px] font-semibold truncate">{s.num}. {s.label}</div>
            </div>
          );
        })}
      </div>

      {/* WIZARD CARD */}
      <Card className="rounded-3xl border-border/70">
        <CardContent className="p-6 space-y-5">
          {/* STEP 1: ELIGIBILITY */}
          {step === 1 && (
            <form onSubmit={handleStep1Verify} className="space-y-4">
              <div>
                <h2 className="text-lg font-bold">1. Vérification d&apos;éligibilité</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  {period.require_pre_authorization
                    ? "Cette session est réservée aux élèves pré-autorisés. Saisissez votre code Massar / Matricule et votre nom de famille exact."
                    : "Saisissez le code Massar / CNE / Matricule de l'élève pour démarrer le dossier."}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Code élève (Massar / CNE / Matricule) *</label>
                  <Input
                    required
                    value={form.student_code}
                    onChange={(e) => setForm({ ...form, student_code: e.target.value.toUpperCase() })}
                    placeholder="Ex : G134567890"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">
                    Nom de famille {period.require_pre_authorization ? "*" : "(optionnel à cette étape)"}
                  </label>
                  <Input
                    required={period.require_pre_authorization}
                    value={form.last_name}
                    onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                    placeholder="Ex : EL AMRANI"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" className="rounded-xl" disabled={verifying}>
                  {verifying ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
                  Vérifier et continuer
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </div>
            </form>
          )}

          {/* STEP 2: STUDENT INFO & CLASS */}
          {step === 2 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep(3);
              }}
              className="space-y-4"
            >
              <h2 className="text-lg font-bold">2. Informations de l&apos;élève & Classe demandée</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Prénom de l&apos;élève *</label>
                  <Input required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Nom de famille *</label>
                  <Input required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Date de naissance *</label>
                  <Input type="date" required value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Genre *</label>
                  <select
                    value={form.gender}
                    onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="m">Masculin</option>
                    <option value="f">Féminin</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Adresse e-mail de l&apos;élève *</label>
                  <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="eleve@exemple.com" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Téléphone de l&apos;élève (optionnel)</label>
                  <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="06XXXXXXXX" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Classe / Niveau demandé *</label>
                  <select
                    required
                    disabled={Boolean(lockedTargetClassId)}
                    value={form.requested_class_id}
                    onChange={(e) => setForm({ ...form, requested_class_id: e.target.value })}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="">Sélectionnez une classe</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Adresse postale</label>
                  <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Quartier, Ville" />
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <Button type="button" variant="outline" className="rounded-xl" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  Précédent
                </Button>
                <Button type="submit" className="rounded-xl">
                  Suivant
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </div>
            </form>
          )}

          {/* STEP 3: PARENT / GUARDIAN */}
          {step === 3 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep(4);
              }}
              className="space-y-4"
            >
              <div>
                <h2 className="text-lg font-bold">3. Informations du tuteur / parent</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Si vous avez déjà un enfant inscrit dans l&apos;établissement, indiquez la même adresse e-mail afin de regrouper automatiquement vos enfants sur un seul compte Parent.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Prénom du tuteur *</label>
                  <Input required value={form.parent_first_name} onChange={(e) => setForm({ ...form, parent_first_name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Nom du tuteur *</label>
                  <Input required value={form.parent_last_name} onChange={(e) => setForm({ ...form, parent_last_name: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">E-mail du tuteur *</label>
                  <Input type="email" required value={form.parent_email} onChange={(e) => setForm({ ...form, parent_email: e.target.value })} placeholder="parent@exemple.com" />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold">Téléphone du tuteur *</label>
                  <Input required value={form.parent_phone} onChange={(e) => setForm({ ...form, parent_phone: e.target.value })} placeholder="06XXXXXXXX" />
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <Button type="button" variant="outline" className="rounded-xl" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  Précédent
                </Button>
                <Button type="submit" className="rounded-xl">
                  Suivant
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </div>
            </form>
          )}

          {/* STEP 4: PRIVATE DOCUMENTS UPLOAD */}
          {step === 4 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold">4. Pièces justificatives</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Formats acceptés : <strong>PDF, JPG, PNG</strong> (5 Mo max par fichier, jusqu&apos;à 5 pièces). Vos documents sont stockés dans un espace privé chiffré accessible uniquement à l&apos;administration.
                </p>
              </div>

              <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border hover:border-primary/60 bg-muted/20 p-6 cursor-pointer transition-colors">
                <FileUp className="h-7 w-7 text-primary mb-2" />
                <span className="text-sm font-semibold">Cliquez pour ajouter vos pièces justificatives</span>
                <span className="text-xs text-muted-foreground mt-0.5">
                  Extrait de naissance, relevé de notes, photo d&apos;identité…
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleAddFiles}
                  className="hidden"
                />
              </label>

              {files.length > 0 && (
                <div className="space-y-2">
                  {files.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border border-border/70 bg-muted/20 p-3 flex flex-col sm:flex-row sm:items-center gap-2"
                    >
                      <Input
                        value={item.label}
                        onChange={(e) =>
                          setFiles((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x))
                          )
                        }
                        className="text-xs flex-1"
                        placeholder="Libellé de la pièce"
                      />
                      <span className="text-[11px] font-mono text-muted-foreground truncate max-w-[200px]">
                        {item.file.name} ({(item.file.size / 1024).toFixed(0)} Ko)
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive shrink-0"
                        onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between pt-2">
                <Button type="button" variant="outline" className="rounded-xl" onClick={() => setStep(3)}>
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  Précédent
                </Button>
                <Button type="button" className="rounded-xl" onClick={() => setStep(5)}>
                  Vérifier le récapitulatif
                  <ArrowRight className="h-4 w-4 ml-1.5" />
                </Button>
              </div>
            </div>
          )}

          {/* STEP 5: SUMMARY & SUBMIT */}
          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold">5. Récapitulatif de votre demande</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-2xl border border-border/70 bg-muted/20 p-4 space-y-1.5">
                  <div className="font-bold text-sm text-indigo-600 dark:text-indigo-400">Élève</div>
                  <p><strong>Code :</strong> {form.student_code}</p>
                  <p><strong>Nom complet :</strong> {form.first_name} {form.last_name}</p>
                  <p><strong>Naissance :</strong> {form.date_of_birth} ({form.gender === "m" ? "Masculin" : "Féminin"})</p>
                  <p><strong>E-mail :</strong> {form.email}</p>
                  <p><strong>Classe demandée :</strong> {selectedClassName}</p>
                </div>

                <div className="rounded-2xl border border-border/70 bg-muted/20 p-4 space-y-1.5">
                  <div className="font-bold text-sm text-emerald-600 dark:text-emerald-400">Tuteur & Pièces jointes</div>
                  <p><strong>Tuteur :</strong> {form.parent_first_name} {form.parent_last_name}</p>
                  <p><strong>E-mail tuteur :</strong> {form.parent_email}</p>
                  <p><strong>Téléphone tuteur :</strong> {form.parent_phone}</p>
                  <p><strong>Pièces justificatives :</strong> {files.length} fichier(s) joint(s)</p>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <Button type="button" variant="outline" className="rounded-xl" onClick={() => setStep(4)}>
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  Modifier
                </Button>
                <Button
                  type="button"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white"
                  disabled={submitting}
                  onClick={handleFinalSubmit}
                >
                  {submitting ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <CheckCircle2 className="h-4 w-4 mr-1.5" />}
                  {submitting ? "Envoi en cours…" : "Confirmer ma préinscription"}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
