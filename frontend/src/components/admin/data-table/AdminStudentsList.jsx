import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Search,
  Pencil,
  Trash2,
  Mail,
  Phone,
  GraduationCap,
  Users,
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
  return `${(first || "")[0] || ""}${(last || "")[0] || ""}`.toUpperCase() || "EL";
}

export default function AdminStudentsList({ data: externalData, onEdit, onDeleted }) {
  const [internalData, setInternalData] = useState([]);
  const [loading, setLoading] = useState(!Array.isArray(externalData));
  const [error, setError] = useState(null);

  // Filters
  const [search, setSearch] = useState("");
  const [degreeFilter, setDegreeFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [parentFilter, setParentFilter] = useState("all");
  const [page, setPage] = useState(1);

  const isControlled = Array.isArray(externalData);
  const rows = isControlled ? externalData : internalData;

  useEffect(() => {
    if (isControlled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    UserApi.students({ per_page: 200 })
      .then((res) => setInternalData(res.list || []))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, [isControlled]);

  // Distinct degrees present in students list
  const degreeOptions = useMemo(() => {
    const map = new Map();
    rows.forEach((s) => {
      if (s?.degree?.id && s?.degree?.name) {
        map.set(String(s.degree.id), s.degree.name);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((s) => {
      if (degreeFilter === "none" && s.degree_id) return false;
      if (degreeFilter !== "all" && degreeFilter !== "none" && String(s.degree_id) !== degreeFilter) {
        return false;
      }
      if (genderFilter !== "all" && s.gender !== genderFilter) return false;
      const hasParent = Boolean(s.parent_user || s.parentUser || s.student_parent_id);
      if (parentFilter === "linked" && !hasParent) return false;
      if (parentFilter === "unlinked" && hasParent) return false;

      if (q) {
        const parentObj = s.parent_user || s.parentUser;
        const haystack = [
          s.firstname,
          s.lastname,
          s.email,
          s.phone,
          s.degree?.name,
          parentObj?.firstname,
          parentObj?.lastname,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, degreeFilter, genderFilter, parentFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, degreeFilter, genderFilter, parentFilter, rows.length]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function handleDelete(student) {
    const fullName = `${student.firstname || ""} ${student.lastname || ""}`.trim();
    if (!window.confirm(`Supprimer définitivement l'élève « ${fullName} » ?`)) return;
    try {
      await UserApi.delete(student.id);
      if (!isControlled) {
        setInternalData((prev) => prev.filter((s) => s.id !== student.id));
      }
      onDeleted?.(student.id);
      toast.success(`Élève « ${fullName} » supprimé.`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la suppression.");
    }
  }

  const hasFilters =
    search.trim() !== "" ||
    degreeFilter !== "all" ||
    genderFilter !== "all" ||
    parentFilter !== "all";

  if (loading) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Chargement des élèves…</div>;
  }
  if (error) {
    return (
      <div className="p-6 text-sm text-destructive">
        Erreur lors du chargement des élèves : {error.message}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher nom, prénom, e-mail, téléphone, parent…"
            className="pl-8 h-9 text-xs rounded-xl"
          />
        </div>

        <select
          value={degreeFilter}
          onChange={(e) => setDegreeFilter(e.target.value)}
          className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
        >
          <option value="all">Toutes les classes ({rows.length})</option>
          {degreeOptions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
          <option value="none">Sans classe assignée</option>
        </select>

        <select
          value={genderFilter}
          onChange={(e) => setGenderFilter(e.target.value)}
          className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
        >
          <option value="all">Tous genres</option>
          <option value="m">Masculin</option>
          <option value="f">Féminin</option>
        </select>

        <select
          value={parentFilter}
          onChange={(e) => setParentFilter(e.target.value)}
          className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
        >
          <option value="all">Parent : Tous</option>
          <option value="linked">Avec parent lié</option>
          <option value="unlinked">Sans parent lié</option>
        </select>

        {hasFilters && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-xl text-xs"
            onClick={() => {
              setSearch("");
              setDegreeFilter("all");
              setGenderFilter("all");
              setParentFilter("all");
            }}
          >
            <X className="h-3.5 w-3.5 mr-1" />
            Réinitialiser
          </Button>
        )}

        <span className="ml-auto text-xs font-medium text-muted-foreground">
          {filtered.length} / {rows.length} élève(s)
        </span>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-border/70 overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/45 border-b border-border/70 text-muted-foreground">
              <tr>
                <th className="text-left p-3 font-semibold">Élève</th>
                <th className="text-left p-3 font-semibold">Classe / Niveau</th>
                <th className="text-left p-3 font-semibold">Coordonnées</th>
                <th className="text-left p-3 font-semibold">Genre &amp; Naissance</th>
                <th className="text-left p-3 font-semibold">Parent / Tuteur</th>
                <th className="text-right p-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {paged.map((s) => {
                const parentObj = s.parent_user || s.parentUser;
                const parentFull = parentObj
                  ? `${parentObj.firstname || ""} ${parentObj.lastname || ""}`.trim()
                  : null;
                return (
                  <tr key={s.id} className="hover:bg-muted/25 transition-colors">
                    <td className="p-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {initialsOf(s.firstname, s.lastname)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground truncate">
                            {s.firstname} {s.lastname}
                          </div>
                          <div className="text-[11px] font-mono text-muted-foreground">
                            ID #{s.id}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="p-3">
                      {s.degree?.name ? (
                        <Badge
                          variant="outline"
                          className="bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 font-semibold text-[11px] inline-flex items-center gap-1"
                        >
                          <GraduationCap className="h-3 w-3" />
                          {s.degree.name}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[11px] text-muted-foreground">
                          Non affecté
                        </Badge>
                      )}
                    </td>

                    <td className="p-3 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-foreground">
                        <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                        <span className="truncate max-w-[200px]">{s.email || "—"}</span>
                      </div>
                      {s.phone && (
                        <div className="flex items-center gap-1.5 text-muted-foreground font-mono text-[11px]">
                          <Phone className="h-3 w-3 shrink-0" />
                          <span>{s.phone}</span>
                        </div>
                      )}
                    </td>

                    <td className="p-3 space-y-1">
                      <div>
                        <Badge variant="secondary" className="text-[10px]">
                          {s.gender === "m" ? "Masculin" : s.gender === "f" ? "Féminin" : "—"}
                        </Badge>
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        {s.date_of_birth
                          ? new Date(s.date_of_birth).toLocaleDateString("fr-FR")
                          : "—"}
                      </div>
                    </td>

                    <td className="p-3">
                      {parentFull ? (
                        <div className="space-y-0.5">
                          <div className="font-medium text-foreground flex items-center gap-1">
                            <Users className="h-3 w-3 text-emerald-500 shrink-0" />
                            <span>{parentFull}</span>
                          </div>
                          {parentObj?.phone && (
                            <div className="text-[11px] font-mono text-muted-foreground">
                              {parentObj.phone}
                            </div>
                          )}
                        </div>
                      ) : s.student_parent_id ? (
                        <Badge variant="outline" className="text-[10px]">
                          Parent #{s.student_parent_id}
                        </Badge>
                      ) : (
                        <Badge
                          variant="outline"
                          className="text-[10px] bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                        >
                          Non rattaché
                        </Badge>
                      )}
                    </td>

                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-xl text-xs"
                          onClick={() => onEdit?.(s)}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          Modifier
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 rounded-xl text-destructive hover:bg-destructive/10"
                          title="Supprimer l'élève"
                          onClick={() => handleDelete(s)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {paged.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    Aucun élève ne correspond à vos critères de recherche.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-2.5 border-t border-border/70 bg-muted/20 text-xs">
            <span className="text-muted-foreground">
              Page {page} sur {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 rounded-lg"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 rounded-lg"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
