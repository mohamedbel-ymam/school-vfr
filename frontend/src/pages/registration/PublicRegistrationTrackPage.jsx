import React, { useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  ArrowLeft,
  Loader2,
  CalendarClock,
  Award,
  MapPin,
} from "lucide-react";

import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import RegistrationApi from "../../services/api/RegistrationApi";

const STATUS_STYLE = {
  pending: {
    label: "Préinscription enregistrée — En attente du test",
    icon: Clock,
    cls: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  test_scheduled: {
    label: "Convoqué au test d'admission",
    icon: CalendarClock,
    cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  },
  test_passed: {
    label: "Test réussi — En attente de confirmation définitive",
    icon: Award,
    cls: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30",
  },
  approved: {
    label: "Admis — Ajouté à la liste des élèves",
    icon: CheckCircle2,
    cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  rejected: {
    label: "Non retenu / Refusé",
    icon: XCircle,
    cls: "bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30",
  },
};

export default function PublicRegistrationTrackPage() {
  const [referenceNumber, setReferenceNumber] = useState("");
  const [studentCode, setStudentCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function handleLookup(e) {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const res = await RegistrationApi.trackApplication({
        reference_number: referenceNumber.trim(),
        student_code: studentCode.trim(),
      });
      setResult(res?.data?.data || null);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Dossier introuvable.");
    } finally {
      setLoading(false);
    }
  }

  const st = result ? STATUS_STYLE[result.status] || STATUS_STYLE.pending : null;
  const StatusIcon = st?.icon;

  return (
    <div className="max-w-2xl mx-auto py-12 px-4 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold">Suivi de préinscription &amp; Test d&apos;admission</h1>
        <p className="text-sm text-muted-foreground">
          Saisissez votre numéro de suivi (ex : <span className="font-mono">PRE-2026-4821</span>) et votre code élève (Massar / Matricule).
        </p>
      </div>

      <Card className="rounded-3xl border-border/70">
        <CardContent className="p-6">
          <form onSubmit={handleLookup} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Numéro de référence *</label>
                <Input
                  required
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value.toUpperCase())}
                  placeholder="PRE-2026-XXXX"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold">Code élève (Massar / Matricule) *</label>
                <Input
                  required
                  value={studentCode}
                  onChange={(e) => setStudentCode(e.target.value.toUpperCase())}
                  placeholder="Ex : G134567890"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button asChild variant="outline" size="sm" className="rounded-xl">
                <Link to="/preinscription">
                  <ArrowLeft className="h-4 w-4 mr-1.5" />
                  Portail de préinscription
                </Link>
              </Button>
              <Button type="submit" className="rounded-xl" disabled={loading}>
                {loading ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : <Search className="h-4 w-4 mr-1.5" />}
                Consulter mon statut
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {result && st && (
        <Card className="rounded-3xl border-border/70 animate-in fade-in duration-200">
          <CardContent className="p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs text-muted-foreground font-mono">{result.reference_number}</div>
                <h2 className="text-lg font-bold">{result.student_name}</h2>
              </div>
              <Badge variant="outline" className={`px-3 py-1 text-xs font-bold inline-flex items-center gap-1.5 ${st.cls}`}>
                {StatusIcon && <StatusIcon className="h-3.5 w-3.5" />}
                {st.label}
              </Badge>
            </div>

            {/* Admission Test Convocation / Result Highlight */}
            {(result.test_date || result.test_score !== null) && (
              <div className="rounded-2xl border border-sky-500/30 bg-sky-500/8 p-4 space-y-2 text-xs">
                <div className="font-bold text-sm text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                  <CalendarClock className="h-4 w-4" />
                  Informations du test d&apos;admission
                </div>
                {result.test_date && (
                  <p>
                    <strong>Date &amp; Heure :</strong>{" "}
                    {new Date(result.test_date).toLocaleString("fr-FR")}
                  </p>
                )}
                {result.test_location && (
                  <p className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-sky-500" />
                    <strong>Lieu / Salle :</strong> {result.test_location}
                  </p>
                )}
                {result.test_score !== null && result.test_score !== undefined && (
                  <p>
                    <strong>Note obtenue :</strong>{" "}
                    <span className="font-mono font-bold">{result.test_score} / 20</span>{" "}
                    ({result.test_passed ? "Test réussi" : "Non admis"})
                  </p>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-border/70 p-3">
                <div className="text-muted-foreground">Session</div>
                <div className="font-semibold">{result.period_title} ({result.academic_year})</div>
              </div>
              <div className="rounded-xl border border-border/70 p-3">
                <div className="text-muted-foreground">Classe demandée</div>
                <div className="font-semibold">{result.requested_class || "—"}</div>
              </div>
              <div className="rounded-xl border border-border/70 p-3">
                <div className="text-muted-foreground">Préinscrit le</div>
                <div className="font-semibold">
                  {result.submitted_at ? new Date(result.submitted_at).toLocaleString("fr-FR") : "—"}
                </div>
              </div>
              <div className="rounded-xl border border-border/70 p-3">
                <div className="text-muted-foreground">Dernière mise à jour</div>
                <div className="font-semibold">
                  {result.reviewed_at ? new Date(result.reviewed_at).toLocaleString("fr-FR") : "En cours d'étude"}
                </div>
              </div>
            </div>

            {result.admin_notes && (
              <div className="rounded-2xl border border-border/70 bg-muted/30 p-3.5 text-xs">
                <div className="font-bold text-foreground mb-1">Message de l&apos;administration :</div>
                <p className="text-muted-foreground">{result.admin_notes}</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
