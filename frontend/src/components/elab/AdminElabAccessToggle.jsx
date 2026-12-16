import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { Lock, Unlock, Loader2, FlaskConical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import ElabApi from "@/services/api/ElabApi";

/**
 * 1-click Admin toggle to open or restrict E-Lab access for students
 * (ideal for dev / preproduction testing while keeping Admin & Teacher access open).
 */
export default function AdminElabAccessToggle({ compact = false }) {
  const [enabled, setEnabled] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    ElabApi.adminGetSettings()
      .then((res) => {
        if (!alive) return;
        setEnabled(Boolean(res?.data?.student_access_enabled));
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleToggle = async () => {
    if (enabled === null || saving) return;
    const next = !enabled;
    setSaving(true);
    try {
      const res = await ElabApi.adminToggleStudentAccess(next);
      const saved = Boolean(res?.data?.student_access_enabled ?? next);
      setEnabled(saved);
      toast.success(
        res?.data?.message ||
          (saved ? "E-Lab ouvert aux étudiants." : "E-Lab restreint aux étudiants.")
      );
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Impossible de modifier l'accès E-Lab."
      );
    } finally {
      setSaving(false);
    }
  };

  if (enabled === null) {
    return null;
  }

  if (compact) {
    return (
      <Button
        type="button"
        size="sm"
        disabled={saving}
        onClick={handleToggle}
        className={`rounded-xl gap-1.5 shadow-sm border transition-all ${
          enabled
            ? "bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-100 border-emerald-400/35"
            : "bg-amber-500/25 hover:bg-amber-500/35 text-amber-100 border-amber-400/45"
        }`}
        title={
          enabled
            ? "E-Lab actuellement ouvert aux élèves — cliquer pour restreindre (préprod)"
            : "E-Lab actuellement restreint aux élèves — cliquer pour ouvrir"
        }
      >
        {saving ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : enabled ? (
          <Unlock className="h-3.5 w-3.5 text-emerald-300" />
        ) : (
          <Lock className="h-3.5 w-3.5 text-amber-300" />
        )}
        <span>E-Lab Élèves : {enabled ? "Ouvert" : "Restreint"}</span>
      </Button>
    );
  }

  return (
    <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-sky-300" />
          <span className="text-xs font-bold text-white">Accès Étudiants E-Lab (Préprod)</span>
          <Badge
            className={
              enabled
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/35 text-[10px]"
                : "bg-amber-500/25 text-amber-200 border border-amber-400/40 text-[10px]"
            }
          >
            {enabled ? "Ouvert" : "Restreint"}
          </Badge>
        </div>
        <p className="text-[11px] text-slate-300">
          {enabled
            ? "Les étudiants peuvent ouvrir l'E-Lab Sciences. Admins & profs gardent toujours l'accès."
            : "Accès bloqué côté serveur (403) pour les étudiants. Seuls Admins & Enseignants y accèdent."}
        </p>
      </div>

      <Button
        type="button"
        size="sm"
        disabled={saving}
        onClick={handleToggle}
        className={`rounded-xl shrink-0 gap-1.5 font-semibold ${
          enabled
            ? "bg-amber-500 hover:bg-amber-400 text-slate-950"
            : "bg-emerald-500 hover:bg-emerald-400 text-slate-950"
        }`}
      >
        {saving ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : enabled ? (
          <Lock className="h-4 w-4" />
        ) : (
          <Unlock className="h-4 w-4" />
        )}
        {enabled ? "Restreindre aux élèves" : "Ouvrir aux élèves"}
      </Button>
    </div>
  );
}
