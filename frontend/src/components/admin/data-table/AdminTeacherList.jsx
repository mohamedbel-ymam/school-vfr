import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Search,
  Pencil,
  Trash2,
  Mail,
  Phone,
  BookOpen,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import UserApi from "../../../services/api/UserApi";
import { Button } from "../../ui/button";
import { Badge } from "../../ui/badge";
import { Input } from "../../ui/input";

const PAGE_SIZE = 15;

function initialsOf(first, last) {
  return `${(first || "")[0] || ""}${(last || "")[0] || ""}`.toUpperCase() || "EN";
}

export default function AdminTeacherList({ data: externalData, onEdit, onDeleted }) {
  const [internalData, setInternalData] = useState([]);
  const [loading, setLoading] = useState(!Array.isArray(externalData));
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [page, setPage] = useState(1);

  const isControlled = Array.isArray(externalData);
  const rows = isControlled ? externalData : internalData;

  useEffect(() => {
    if (isControlled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    UserApi.teachers({ per_page: 200 })
      .then((res) => setInternalData(res.list || []))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, [isControlled]);

  const subjectOptions = useMemo(() => {
    const map = new Map();
    rows.forEach((t) => {
      if (t?.subject?.id && t?.subject?.name) {
        map.set(String(t.subject.id), t.subject.name);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((t) => {
      if (subjectFilter === "none" && t.subject_id) return false;
      if (subjectFilter !== "all" && subjectFilter !== "none" && String(t.subject_id) !== subjectFilter) {
        return false;
      }
      if (q) {
        const haystack = [t.firstname, t.lastname, t.email, t.phone, t.subject?.name, t.subject?.code]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, subjectFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, subjectFilter, rows.length]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function handleDelete(teacher) {
    const fullName = `${teacher.firstname || ""} ${teacher.lastname || ""}`.trim();
    if (!window.confirm(`Supprimer définitivement l'enseignant « ${fullName} » ?`)) return;
    try {
      await UserApi.delete(teacher.id);
      if (!isControlled) {
        setInternalData((prev) => prev.filter((t) => t.id !== teacher.id));
      }
      onDeleted?.(teacher.id);
      toast.success(`Enseignant « ${fullName} » supprimé.`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la suppression.");
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Chargement des enseignants…</div>;
  }
  if (error) {
    return (
      <div className="p-6 text-sm text-destructive">
        Erreur lors du chargement des enseignants : {error.message}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher enseignant, e-mail, téléphone ou matière…"
            className="pl-8 h-9 text-xs rounded-xl"
          />
        </div>

        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
        >
          <option value="all">Toutes les matières ({rows.length})</option>
          {subjectOptions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
          <option value="none">Sans matière assignée</option>
        </select>

        {(search.trim() !== "" || subjectFilter !== "all") && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-xl text-xs"
            onClick={() => {
              setSearch("");
              setSubjectFilter("all");
            }}
          >
            <X className="h-3.5 w-3.5 mr-1" />
            Réinitialiser
          </Button>
        )}

        <span className="ml-auto text-xs font-medium text-muted-foreground">
          {filtered.length} / {rows.length} enseignant(s)
        </span>
      </div>

      <div className="rounded-2xl border border-border/70 overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/45 border-b border-border/70 text-muted-foreground">
              <tr>
                <th className="text-left p-3 font-semibold">Enseignant</th>
                <th className="text-left p-3 font-semibold">Matière enseignée</th>
                <th className="text-left p-3 font-semibold">Coordonnées</th>
                <th className="text-left p-3 font-semibold">Genre</th>
                <th className="text-right p-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {paged.map((t) => (
                <tr key={t.id} className="hover:bg-muted/25 transition-colors">
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 font-bold text-xs flex items-center justify-center shrink-0">
                        {initialsOf(t.firstname, t.lastname)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-foreground truncate">
                          Pr. {t.firstname} {t.lastname}
                        </div>
                        <div className="text-[11px] font-mono text-muted-foreground">ID #{t.id}</div>
                      </div>
                    </div>
                  </td>

                  <td className="p-3">
                    {t.subject?.name ? (
                      <Badge
                        variant="outline"
                        className="bg-violet-500/10 text-violet-700 dark:text-violet-300 border-violet-500/30 font-semibold text-[11px] inline-flex items-center gap-1"
                      >
                        <BookOpen className="h-3 w-3" />
                        {t.subject.name}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[11px] text-muted-foreground">
                        Non assignée
                      </Badge>
                    )}
                  </td>

                  <td className="p-3 space-y-0.5">
                    <div className="flex items-center gap-1.5 text-foreground">
                      <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                      <span className="truncate max-w-[210px]">{t.email || "—"}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-muted-foreground font-mono text-[11px]">
                      <Phone className="h-3 w-3 shrink-0" />
                      <span>{t.phone || "—"}</span>
                    </div>
                  </td>

                  <td className="p-3">
                    <Badge variant="secondary" className="text-[10px]">
                      {t.gender === "m" ? "Masculin" : t.gender === "f" ? "Féminin" : "—"}
                    </Badge>
                  </td>

                  <td className="p-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-xl text-xs"
                        onClick={() => onEdit?.(t)}
                      >
                        <Pencil className="h-3.5 w-3.5 mr-1" />
                        Modifier
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 rounded-xl text-destructive hover:bg-destructive/10"
                        title="Supprimer l'enseignant"
                        onClick={() => handleDelete(t)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}

              {paged.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    Aucun enseignant ne correspond à vos critères.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-border/70 bg-muted/20 text-xs">
            <span className="text-muted-foreground">
              Page {page} sur {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button type="button" size="sm" variant="outline" className="h-7 rounded-lg" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" size="sm" variant="outline" className="h-7 rounded-lg" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
