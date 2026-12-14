import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Terminal,
  KeyRound,
  ShieldCheck,
  Clock,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  UserCheck,
  Lock,
  Phone,
  Mail,
  GraduationCap,
  Users,
  ArrowRight,
} from "lucide-react";
import { PublicInfoSessionApi } from "@/services/api/InfoSessionApi.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import PushNotificationBanner from "@/components/notifications/PushNotificationBanner.jsx";

const TAKWA_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@takwa\.com$/i;
const PHONE_REGEX = /^[0-9+\s\-().]{8,20}$/;

export default function PublicInfoSessionPage() {
  const [degrees, setDegrees] = useState([]);
  const [loadingMeta, setLoadingMeta] = useState(true);

  // Step 1: 60s Rolling Code state
  const [accessCode, setAccessCode] = useState("");
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [codeVerified, setCodeVerified] = useState(false);
  const [codeExpiresAt, setCodeExpiresAt] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [codeError, setCodeError] = useState("");

  // Step 2: Enrollment form state
  const [form, setForm] = useState({
    first_name: "",
    last_name: "",
    email: "",
    degree_id: "",
    phone: "",
    parent_name: "",
    parent_email: "",
    password: "",
    password_confirmation: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [globalError, setGlobalError] = useState("");
  const [submittedRecord, setSubmittedRecord] = useState(null);

  useEffect(() => {
    let alive = true;
    PublicInfoSessionApi.meta()
      .then((res) => {
        if (!alive) return;
        setDegrees(res?.data?.degrees || []);
      })
      .catch(() => {
        if (!alive) return;
        toast.error("Impossible de charger la liste des niveaux.");
      })
      .finally(() => {
        if (alive) setLoadingMeta(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  // Countdown timer for unlocked code
  useEffect(() => {
    if (!codeVerified || !codeExpiresAt) return;
    const tick = () => {
      const diff = Math.max(0, Math.ceil((new Date(codeExpiresAt).getTime() - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [codeVerified, codeExpiresAt]);

  const emailIsValid = useMemo(
    () => !form.email || TAKWA_EMAIL_REGEX.test(form.email.trim()),
    [form.email]
  );

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setCodeError("");
    const cleaned = accessCode.replace(/\s+/g, "").trim();
    if (cleaned.length < 4) {
      setCodeError("Veuillez saisir le code temporaire communiqué par l'administration.");
      return;
    }

    setVerifyingCode(true);
    try {
      const res = await PublicInfoSessionApi.verifyCode(cleaned);
      setAccessCode(cleaned);
      setCodeVerified(true);
      setCodeExpiresAt(res.data?.expires_at || null);
      setSecondsLeft(Number(res.data?.seconds_remaining || 0));
      toast.success("Code accepté ! Complétez votre inscription.");
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        "Code invalide ou expiré. Demandez le nouveau code actif.";
      setCodeError(msg);
      setCodeVerified(false);
    } finally {
      setVerifyingCode(false);
    }
  };

  const validateClient = () => {
    const errs = {};
    if (!accessCode.trim()) errs.access_code = "Le code d'accès temporaire est obligatoire.";
    if (form.first_name.trim().length < 2) errs.first_name = "Le prénom est obligatoire (min. 2 caractères).";
    if (form.last_name.trim().length < 2) errs.last_name = "Le nom est obligatoire (min. 2 caractères).";
    if (!TAKWA_EMAIL_REGEX.test(form.email.trim())) {
      errs.email = "L'email étudiant doit obligatoirement se terminer par @takwa.com.";
    }
    if (!form.degree_id) errs.degree_id = "Veuillez sélectionner votre niveau.";
    if (!PHONE_REGEX.test(form.phone.trim())) {
      errs.phone = "Veuillez saisir un numéro de téléphone valide (8 à 20 chiffres).";
    }
    if (form.parent_name.trim().length < 3) errs.parent_name = "Le nom complet du parent est obligatoire.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.parent_email.trim())) {
      errs.parent_email = "Adresse email du parent invalide.";
    } else if (form.parent_email.trim().toLowerCase() === form.email.trim().toLowerCase()) {
      errs.parent_email = "L'email du parent doit être différent de l'email étudiant.";
    }
    if (form.password.length < 8 || !/[a-zA-Z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      errs.password = "Le mot de passe doit contenir au moins 8 caractères avec lettres et chiffres.";
    }
    if (form.password !== form.password_confirmation) {
      errs.password_confirmation = "Les mots de passe ne correspondent pas.";
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setGlobalError("");
    const clientErrors = validateClient();
    setFieldErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      toast.error("Veuillez corriger les champs en erreur.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await PublicInfoSessionApi.register({
        access_code: accessCode.replace(/\s+/g, "").trim(),
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        email: form.email.trim().toLowerCase(),
        degree_id: Number(form.degree_id),
        phone: form.phone.trim(),
        parent_name: form.parent_name.trim(),
        parent_email: form.parent_email.trim().toLowerCase(),
        password: form.password,
        password_confirmation: form.password_confirmation,
      });

      setSubmittedRecord(res.data?.data || null);
      toast.success("Inscription enregistrée ! En attente de validation admin.");
    } catch (err) {
      const data = err?.response?.data;
      if (data?.errors) {
        const mapped = {};
        Object.entries(data.errors).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setFieldErrors(mapped);
        if (mapped.access_code) {
          setCodeError(mapped.access_code);
        }
      }
      const msg = data?.message || "Impossible d'enregistrer votre demande.";
      setGlobalError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  if (submittedRecord) {
    return (
      <div className="min-h-[calc(100vh-120px)] flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-xl rounded-3xl border border-emerald-500/30 bg-card p-6 sm:p-8 shadow-xl space-y-6 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div className="space-y-2">
            <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30">
              Statut : En attente de validation administrative
            </Badge>
            <h1 className="text-2xl font-extrabold text-foreground">
              Demande d'inscription enregistrée
            </h1>
            <p className="text-sm text-muted-foreground">
              Merci <strong>{submittedRecord.first_name} {submittedRecord.last_name}</strong>. Votre compte{" "}
              <span className="font-mono text-foreground">{submittedRecord.email}</span> a bien été créé mais reste{" "}
              <strong>inactif</strong> jusqu'à validation par l'administration.
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-muted/40 p-4 text-left text-xs space-y-2 text-muted-foreground">
            <div className="flex justify-between">
              <span>Niveau demandé :</span>
              <strong className="text-foreground">{submittedRecord.degree?.name || "—"}</strong>
            </div>
            <div className="flex justify-between">
              <span>Affectation de groupe :</span>
              <strong className="text-foreground">Automatique (max. 12 étudiants / groupe) à la validation</strong>
            </div>
            <div className="flex justify-between">
              <span>Notifications des séances :</span>
              <strong className="text-foreground">Notification App / Push, E-mail et/ou SMS</strong>
            </div>
          </div>

          <PushNotificationBanner authenticated={false} />

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/">
              <Button variant="outline" className="rounded-xl">
                Retour à l'accueil
              </Button>
            </Link>
            <Link to="/connexion">
              <Button className="rounded-xl gap-2">
                Aller à la connexion <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-120px)] py-10 px-4 sm:px-6 lg:px-8 bg-gradient-to-b from-background via-background to-muted/30">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* Hero Header */}
        <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm relative overflow-hidden">
          <div className="absolute -top-12 -right-12 h-40 w-40 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-md">
              <Terminal className="h-7 w-7" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="secondary" className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                  Séance d'Informatique
                </Badge>
                <Badge variant="outline" className="gap-1 text-xs">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
                  Accès sécurisé par liste autorisée
                </Badge>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                Inscription aux Séances d'Informatique
              </h1>
              <p className="text-sm text-muted-foreground">
                Saisissez le code temporaire (renouvelé toutes les 60 secondes) affiché par l'administration pour
                soumettre votre inscription.
              </p>
            </div>
          </div>
        </div>

        {/* Step 1: Rolling 60s Code Gate */}
        <div className="rounded-3xl border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Étape 1 — Code d'accès temporaire (1 minute)
                </h2>
                <p className="text-xs text-muted-foreground">
                  Le code change automatiquement toutes les 60 secondes côté serveur.
                </p>
              </div>
            </div>

            {codeVerified && (
              <Badge
                className={
                  secondsLeft > 10
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 gap-1.5"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30 gap-1.5"
                }
              >
                <Clock className="h-3.5 w-3.5" />
                {secondsLeft > 0 ? `Valide (${secondsLeft}s)` : "Expiré — saisissez le nouveau code avant d'envoyer"}
              </Badge>
            )}
          </div>

          <form onSubmit={handleVerifyCode} className="flex flex-col sm:flex-row gap-3">
            <Input
              value={accessCode}
              onChange={(e) => {
                setAccessCode(e.target.value.toUpperCase());
                setCodeError("");
              }}
              placeholder="Ex : 482915"
              maxLength={16}
              className="h-12 rounded-xl font-mono text-lg tracking-[0.25em] text-center sm:text-left uppercase"
              autoComplete="one-time-code"
            />
            <Button
              type="submit"
              disabled={verifyingCode || !accessCode.trim()}
              className="h-12 px-6 rounded-xl font-semibold shrink-0"
            >
              {verifyingCode ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Vérification...
                </>
              ) : codeVerified ? (
                "Mettre à jour le code"
              ) : (
                "Déverrouiller le formulaire"
              )}
            </Button>
          </form>

          {codeError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{codeError}</span>
            </div>
          )}
        </div>

        {/* Step 2: Enrollment Form (Unlocked when code is verified) */}
        {codeVerified && (
          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm space-y-6 animate-in fade-in-50"
          >
            <div className="flex items-center gap-2.5 border-b border-border pb-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Étape 2 — Informations d'inscription
                </h2>
                <p className="text-xs text-muted-foreground">
                  Votre identité sera vérifiée de façon confidentielle contre la liste autorisée.
                </p>
              </div>
            </div>

            {secondsLeft === 0 && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Le code précédent vient d'expirer. Saisissez le nouveau code actif dans l'Étape 1 ci-dessus avant de
                  cliquer sur « Soumettre ma demande ».
                </span>
              </div>
            )}

            {globalError && (
              <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3.5 text-xs text-destructive flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{globalError}</span>
              </div>
            )}

            {/* Identity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="last_name">Nom de famille *</Label>
                <Input
                  id="last_name"
                  value={form.last_name}
                  onChange={(e) => updateField("last_name", e.target.value)}
                  placeholder="Ex : Alami"
                  className="rounded-xl h-11"
                  required
                />
                {fieldErrors.last_name && <p className="text-xs text-destructive">{fieldErrors.last_name}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="first_name">Prénom *</Label>
                <Input
                  id="first_name"
                  value={form.first_name}
                  onChange={(e) => updateField("first_name", e.target.value)}
                  placeholder="Ex : Youssef"
                  className="rounded-xl h-11"
                  required
                />
                {fieldErrors.first_name && <p className="text-xs text-destructive">{fieldErrors.first_name}</p>}
              </div>
            </div>

            {/* Email @takwa.com & Degree */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="email" className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-muted-foreground" /> Email étudiant *
                  </span>
                  <span className="text-[11px] font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                    @takwa.com obligatoire
                  </span>
                </Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField("email", e.target.value)}
                  placeholder="prenom.nom@takwa.com"
                  className={`rounded-xl h-11 ${!emailIsValid ? "border-destructive" : ""}`}
                  required
                />
                {!emailIsValid && !fieldErrors.email && (
                  <p className="text-xs text-destructive">Doit se terminer impérativement par @takwa.com.</p>
                )}
                {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="degree_id" className="inline-flex items-center gap-1.5">
                  <GraduationCap className="h-3.5 w-3.5 text-muted-foreground" /> Niveau scolaire *
                </Label>
                <select
                  id="degree_id"
                  value={form.degree_id}
                  onChange={(e) => updateField("degree_id", e.target.value)}
                  disabled={loadingMeta}
                  required
                  className="flex h-11 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <option value="">{loadingMeta ? "Chargement des niveaux..." : "Sélectionnez votre niveau"}</option>
                  {degrees.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                {fieldErrors.degree_id && <p className="text-xs text-destructive">{fieldErrors.degree_id}</p>}
              </div>
            </div>

            {/* Phone */}
            <div className="space-y-1.5">
              <Label htmlFor="phone" className="inline-flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 text-muted-foreground" /> Téléphone de l'étudiant (pour les SMS des séances) *
              </Label>
              <Input
                id="phone"
                type="tel"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="Ex : 0612345678"
                className="rounded-xl h-11"
                required
              />
              {fieldErrors.phone && <p className="text-xs text-destructive">{fieldErrors.phone}</p>}
            </div>

            {/* Parent Info */}
            <div className="rounded-2xl border border-border bg-muted/30 p-4 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground uppercase tracking-wide">
                <Users className="h-4 w-4 text-indigo-500" />
                Coordonnées du Parent / Tuteur
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="parent_name">Nom complet du parent *</Label>
                  <Input
                    id="parent_name"
                    value={form.parent_name}
                    onChange={(e) => updateField("parent_name", e.target.value)}
                    placeholder="Ex : Karim Alami"
                    className="rounded-xl h-11 bg-background"
                    required
                  />
                  {fieldErrors.parent_name && <p className="text-xs text-destructive">{fieldErrors.parent_name}</p>}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="parent_email">Email du parent *</Label>
                  <Input
                    id="parent_email"
                    type="email"
                    value={form.parent_email}
                    onChange={(e) => updateField("parent_email", e.target.value)}
                    placeholder="parent@exemple.com"
                    className="rounded-xl h-11 bg-background"
                    required
                  />
                  {fieldErrors.parent_email && <p className="text-xs text-destructive">{fieldErrors.parent_email}</p>}
                </div>
              </div>
            </div>

            {/* Password */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="password" className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-muted-foreground" /> Mot de passe *
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={form.password}
                    onChange={(e) => updateField("password", e.target.value)}
                    placeholder="Min. 8 caractères (lettres + chiffres)"
                    className="rounded-xl h-11 pr-10"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label="Afficher/masquer le mot de passe"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {fieldErrors.password && <p className="text-xs text-destructive">{fieldErrors.password}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="password_confirmation">Confirmer le mot de passe *</Label>
                <Input
                  id="password_confirmation"
                  type={showPassword ? "text" : "password"}
                  value={form.password_confirmation}
                  onChange={(e) => updateField("password_confirmation", e.target.value)}
                  placeholder="Répétez le mot de passe"
                  className="rounded-xl h-11"
                  autoComplete="new-password"
                  required
                />
                {fieldErrors.password_confirmation && (
                  <p className="text-xs text-destructive">{fieldErrors.password_confirmation}</p>
                )}
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-border">
              <p className="text-xs text-muted-foreground">
                Votre compte sera activé uniquement après validation par l'administration.
              </p>
              <Button type="submit" disabled={submitting} className="w-full sm:w-auto h-11 px-6 rounded-xl font-semibold">
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Envoi en cours...
                  </>
                ) : (
                  "Soumettre ma demande d'inscription"
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
