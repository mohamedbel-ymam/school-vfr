import React, { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Search,
  Pencil,
  Trash2,
  Mail,
  Phone,
  MapPin,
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
  return `${(first || "")[0] || ""}${(last || "")[0] || ""}`.toUpperCase() || "PA";
}

export default function AdminParentList({ data: externalData, onEdit, onDeleted }) {
  const [internalData, setInternalData] = useState([]);
  const [loading, setLoading] = useState(!Array.isArray(externalData));
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const [childrenFilter, setChildrenFilter] = useState("all");
  const [page, setPage] = useState(1);

  const isControlled = Array.isArray(externalData);
  const rows = isControlled ? externalData : internalData;

  useEffect(() => {
    if (isControlled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    UserApi.parents({ per_page: 200 })
      .then((res) => setInternalData(res.list || []))
      .catch((err) => setError(err))
      .finally(() => setLoading(false));
  }, [isControlled]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((p) => {
      const kids = Array.isArray(p.children) ? p.children : [];
      const kidsCount = p.children_count ?? kids.length;
      if (childrenFilter === "with_children" && kidsCount === 0) return false;
      if (childrenFilter === "no_children" && kidsCount > 0) return false;

      if (q) {
        const kidNames = kids.map((c) => `${c.firstname || ""} ${c.lastname || ""} ${c.degree?.name || ""}`).join(" ");
        const haystack = [p.firstname, p.lastname, p.email, p.phone, p.address, kidNames]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [rows, search, childrenFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, childrenFilter, rows.length]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paged = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function handleDelete(parent) {
    const fullName = `${parent.firstname || ""} ${parent.lastname || ""}`.trim();
    if (!window.confirm(`Supprimer définitivement le parent « ${fullName} » ?`)) return;
    try {
      await UserApi.delete(parent.id);
      if (!isControlled) {
        setInternalData((prev) => prev.filter((p) => p.id !== parent.id));
      }
      onDeleted?.(parent.id);
      toast.success(`Parent « ${fullName} » supprimé.`);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Erreur lors de la suppression.");
    }
  }

  if (loading) {
    return <div className="p-8 text-center text-sm text-muted-foreground">Chargement des parents…</div>;
  }
  if (error) {
    return (
      <div className="p-6 text-sm text-destructive">
        Erreur lors du chargement des parents : {error.message}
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
            placeholder="Rechercher parent, e-mail, téléphone ou enfant…"
            className="pl-8 h-9 text-xs rounded-xl"
          />
        </div>

        <select
          value={childrenFilter}
          onChange={(e) => setChildrenFilter(e.target.value)}
          className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
        >
          <option value="all">Tous les parents ({rows.length})</option>
          <option value="with_children">Avec enfant(s) rattaché(s)</option>
          <option value="no_children">Sans enfant rattaché</option>
        </select>

        {(search.trim() !== "" || childrenFilter !== "all") && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="rounded-xl text-xs"
            onClick={() => {
              setSearch("");
              setChildrenFilter("all");
            }}
          >
            <X className="h-3.5 w-3.5 mr-1" />
            Réinitialiser
          </Button>
        )}

        <span className="ml-auto text-xs font-medium text-muted-foreground">
          {filtered.length} / {rows.length} parent(s)
        </span>
      </div>

      <div className="rounded-2xl border border-border/70 overflow-hidden bg-card">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-muted/45 border-b border-border/70 text-muted-foreground">
              <tr>
                <th className="text-left p-3 font-semibold">Parent / Tuteur</th>
                <th className="text-left p-3 font-semibold">Coordonnées</th>
                <th className="text-left p-3 font-semibold">Enfants rattachés</th>
                <th className="text-left p-3 font-semibold">Adresse</th>
                <th className="text-right p-3 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {paged.map((p) => {
                const kids = Array.isArray(p.children) ? p.children : [];
                return (
                  <tr key={p.id} className="hover:bg-muted/25 transition-colors">
                    <td className="p-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center shrink-0">
                          {initialsOf(p.firstname, p.lastname)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-foreground truncate">
                            {p.firstname} {p.lastname}
                          </div>
                          <div className="text-[11px] font-mono text-muted-foreground">ID #{p.id}</div>
                        </div>
                      </div>
                    </td>

                    <td className="p-3 space-y-0.5">
                      <div className="flex items-center gap-1.5 text-foreground">
                        <Mail className="h-3 w-3 text-muted-foreground shrink-0" />
                        <span className="truncate max-w-[210px]">{p.email || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-muted-foreground font-mono text-[11px]">
                        <Phone className="h-3 w-3 shrink-0" />
                        <span>{p.phone || "—"}</span>
                      </div>
                    </td>

                    <td className="p-3">
                      {kids.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {kids.map((c) => (
                            <Badge
                              key={c.id}
                              variant="outline"
                              className="text-[10px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 inline-flex items-center gap-1"
                            >
                              <Users className="h-2.5 w-2.5" />
                              {c.firstname} {c.lastname}
                              {c.degree?.name ? ` (${c.degree.name})` : ""}
                            </Badge>
                          ))}
                        </div>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          Aucun enfant lié
                        </Badge>
                      )}
                    </td>

                    <td className="p-3 text-muted-foreground">
                      {p.address ? (
                        <div className="flex items-center gap-1 max-w-[180px] truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{p.address}</span>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>

                    <td className="p-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-xl text-xs"
                          onClick={() => onEdit?.(p)}
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" />
                          Modifier
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 rounded-xl text-destructive hover:bg-destructive/10"
                          title="Supprimer le parent"
                          onClick={() => handleDelete(p)}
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
                  <td colSpan={5} className="p-8 text-center text-muted-foreground">
                    Aucun parent ne correspond à vos critères.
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
