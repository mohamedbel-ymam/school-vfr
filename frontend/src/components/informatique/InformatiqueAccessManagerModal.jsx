import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  GraduationCap,
  Loader2,
  Search,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import InformatiqueApi from "../../services/api/InformatiqueApi";
import { Button } from "../ui/button";

/**
 * Modal permettant à l'Admin et au Professeur d'Informatique d'activer/désactiver
 * `has_informatique_access` (Espace Informatique + Académie Pratique) par groupe,
 * par élève ou (Admin uniquement) par enseignant.
 */
export default function InformatiqueAccessManagerModal({ open, onClose, onUpdated }) {
  const [tab, setTab] = useState("groups"); // groups | students | teachers
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({
    can_manage_teachers: false,
    degrees: [],
    groups: [],
    students: [],
    teachers: [],
  });

  const [degreeId, setDegreeId] = useState("");
  const [groupId, setGroupId] = useState("");
  const [search, setSearch] = useState("");
  const [busyKey, setBusyKey] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await InformatiqueApi.getAccessManager({
        degree_id: degreeId || undefined,
        group_id: groupId || undefined,
        q: search.trim() || undefined,
      });
      setData(
        res.data || {
          can_manage_teachers: false,
          degrees: [],
          groups: [],
          students: [],
          teachers: [],
        }
      );
    } catch (err) {
      toast.error(
        err?.response?.data?.message || "Impossible de charger la gestion des accès Informatique."
      );
    } finally {
      setLoading(false);
    }
  }, [degreeId, groupId, search]);

  useEffect(() => {
    if (!open) return;
    load();
  }, [open, load]);

  if (!open) return null;

  const handleToggleGroup = async (group, nextEnabled) => {
    setBusyKey(`group-${group.id}`);
    try {
      const res = await InformatiqueApi.toggleGroupAccess(group.id, nextEnabled);
      toast.success(res.data?.message || "Accès du groupe mis à jour.");
      await load();
      if (onUpdated) await onUpdated();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la mise à jour du groupe.");
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleUser = async (userObj, nextEnabled) => {
    setBusyKey(`user-${userObj.id}`);
    try {
      const res = await InformatiqueApi.toggleUserAccess(userObj.id, nextEnabled);
      toast.success(res.data?.message || "Accès utilisateur mis à jour.");
      await load();
      if (onUpdated) await onUpdated();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la mise à jour de l'accès.");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                Gestion des accès Informatique & Académie
              </h3>
              <p className="text-xs text-muted-foreground">
                Activez ou retirez l&apos;accès strict aux deux modules par groupe, par élève ou par enseignant.
              </p>
            </div>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Sub-tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/30 px-5 py-2.5">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: "groups", label: `Par groupe (${data.groups.length})`, Icon: Users },
              { id: "students", label: `Par élève (${data.students.length})`, Icon: GraduationCap },
              ...(data.can_manage_teachers
                ? [{ id: "teachers", label: `Enseignants (${data.teachers.length})`, Icon: ShieldCheck }]
                : []),
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  tab === id
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-muted-foreground hover:bg-muted"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {tab !== "teachers" && (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={degreeId}
                onChange={(e) => {
                  setDegreeId(e.target.value);
                  setGroupId("");
                }}
                className="rounded-xl border border-input bg-background px-2.5 py-1.5 text-xs"
              >
                <option value="">Tous les niveaux</option>
                {data.degrees.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.name}
                  </option>
                ))}
              </select>

              {tab === "students" && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-muted-foreground" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher un élève..."
                    className="rounded-xl border border-input bg-background pl-8 pr-3 py-1.5 text-xs w-48"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
              Chargement des autorisations...
            </div>
          ) : tab === "groups" ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {data.groups.length === 0 ? (
                <p className="col-span-full text-center text-xs text-muted-foreground py-8">
                  Aucun groupe trouvé pour ce filtre.
                </p>
              ) : (
                data.groups.map((g) => {
                  const busy = busyKey === `group-${g.id}`;
                  return (
                    <div
                      key={g.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-background p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{g.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {g.degree_name || "Niveau"} ·{" "}
                          <span className="font-semibold text-foreground">
                            {g.enabled_count}/{g.students_count}
                          </span>{" "}
                          autorisé(s)
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy || g.students_count === 0 || g.all_enabled}
                          onClick={() => handleToggleGroup(g, true)}
                          className="h-7 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] px-2.5"
                        >
                          Activer tous
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busy || g.enabled_count === 0}
                          onClick={() => handleToggleGroup(g, false)}
                          className="h-7 rounded-lg text-[11px] px-2.5 text-rose-600 hover:text-rose-700"
                        >
                          Retirer
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : tab === "students" ? (
            <div className="space-y-2">
              {data.students.length === 0 ? (
                <p className="text-center text-xs text-muted-foreground py-8">
                  Aucun élève trouvé.
                </p>
              ) : (
                data.students.map((st) => {
                  const busy = busyKey === `user-${st.id}`;
                  const enabled = Boolean(st.has_informatique_access);
                  return (
                    <div
                      key={st.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">{st.full_name}</div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {st.email} · {st.degree_name || "Sans niveau"}
                          {st.group_name ? ` · ${st.group_name}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggleUser(st, !enabled)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          enabled
                            ? "border-emerald-400 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:border-emerald-700 dark:text-emerald-300"
                            : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                        }`}
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : enabled ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {enabled ? "Accès actif" : "Bloqué"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="space-y-2">
              {data.teachers.map((t) => {
                const busy = busyKey === `user-${t.id}`;
                const enabled = Boolean(t.has_informatique_access);
                return (
                  <div
                    key={t.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold truncate">{t.full_name}</span>
                        {t.via_informatique_subject && (
                          <span className="rounded-md bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                            Matière Informatique
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground truncate">
                        {t.email} · {t.subject_name || "Matière non définie"}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleUser(t, !enabled)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        t.effective_access
                          ? "border-emerald-400 bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:border-emerald-700 dark:text-emerald-300"
                          : "border-border bg-muted/40 text-muted-foreground hover:bg-muted"
                      }`}
                    >
                      {busy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : t.effective_access ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {enabled
                        ? "Autorisé (flag actif)"
                        : t.effective_access
                        ? "Autorisé (matière Info)"
                        : "Bloqué"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
