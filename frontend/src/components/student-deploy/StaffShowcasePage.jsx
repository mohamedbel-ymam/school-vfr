import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Globe,
  Search,
  ExternalLink,
  RefreshCw,
  Loader2,
  ShieldCheck,
  Rocket,
  GraduationCap,
  Trash2,
} from "lucide-react";

import { useAuth } from "../../context/AuthContext.jsx";
import StudentDeployApi from "../../services/api/StudentDeployApi";
import { AiVerdictBadge } from "./AiAuditReportCard";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Card, CardContent } from "../ui/card";
import { Input } from "../ui/input";

export default function StaffShowcasePage() {
  const { user } = useAuth();
  const canModerate = user?.can_access_informatique === true;

  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [projects, setProjects] = useState([]);
  const [domain, setDomain] = useState("takwa-projets.com");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  const loadShowcase = useCallback(async () => {
    setLoading(true);
    try {
      const res = await StudentDeployApi.staffShowcase();
      setProjects(res?.data?.data || []);
      if (res?.data?.domain) setDomain(res.data.domain);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de charger la vitrine privée.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadShowcase();
  }, [loadShowcase]);

  const handleDelete = async (proj) => {
    if (!window.confirm(`Supprimer définitivement le projet « ${proj.title} » (${proj.live_url}) ?`)) return;
    setDeletingId(proj.id);
    try {
      const res = await StudentDeployApi.remove(proj.id);
      toast.success(res?.data?.message || "Projet supprimé définitivement.");
      setProjects((prev) => prev.filter((item) => item.id !== proj.id));
    } catch (err) {
      toast.error(err?.response?.data?.message || "Impossible de supprimer ce projet.");
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (typeFilter !== "all" && p.project_type !== typeFilter) return false;
      if (q) {
        const hay = [p.title, p.description, p.author_label, p.degree_name, p.slug]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [projects, search, typeFilter]);

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 p-6 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-sky-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              Vitrine Privée • Professeur d&apos;Informatique &amp; Administration
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight flex items-center gap-2">
              <Globe className="h-6 w-6 text-sky-400" />
              Vitrine des Projets Web Élèves ({domain})
            </h1>
            <p className="text-sm text-slate-300">
              Annuaire interne sécurisé des {projects.length} projet(s) validé(s) par l&apos;équipe d&apos;informatique.
              Non accessible au public ni aux élèves.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" className="rounded-xl" onClick={loadShowcase}>
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Actualiser
            </Button>
            {canModerate && (
              <Button asChild size="sm" className="rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white">
                <Link to="/informatique/projets">
                  <Rocket className="h-3.5 w-3.5 mr-1.5" />
                  Modération &amp; Verrouillage
                </Link>
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher élève, classe ou titre…"
            className="pl-8 h-9 text-xs rounded-xl"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-9 rounded-xl border border-input bg-background px-3 text-xs"
        >
          <option value="all">Tous les types ({projects.length})</option>
          <option value="static_web">HTML / CSS / JS</option>
          <option value="python_flask">Python Flask</option>
        </select>
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="p-12 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Chargement de la vitrine privée…
        </div>
      ) : filtered.length === 0 ? (
        <Card className="rounded-2xl">
          <CardContent className="p-12 text-center text-sm text-muted-foreground">
            Aucun projet validé et publié pour le moment.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <Card
              key={p.id}
              className="rounded-2xl border-border/80 hover:border-indigo-500/50 transition flex flex-col"
            >
              <CardContent className="p-5 flex-1 flex flex-col space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge
                    variant="outline"
                    className={
                      p.project_type === "python_flask"
                        ? "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30 text-[11px]"
                        : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30 text-[11px]"
                    }
                  >
                    {p.project_type === "python_flask" ? "Python Flask" : "HTML / CSS / JS"}
                  </Badge>
                  <AiVerdictBadge verdict={p.ai_verdict} score={p.ai_score} />
                </div>

                <div>
                  <h3 className="font-bold text-base text-foreground">{p.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                    {p.description || "Projet informatique réalisé au Centre d'Excellence Takwa."}
                  </p>
                </div>

                <div className="text-xs text-muted-foreground flex items-center gap-2 pt-1">
                  <GraduationCap className="h-3.5 w-3.5 text-indigo-500 shrink-0" />
                  <span className="font-semibold text-foreground">{p.author_label}</span>
                  {p.degree_name && <span>• {p.degree_name}</span>}
                </div>

                <div className="font-mono text-[11px] text-indigo-600 dark:text-indigo-400 truncate">
                  {p.live_url}
                </div>

                <div className="pt-2 mt-auto flex items-center gap-2">
                  <Button asChild size="sm" className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white">
                    <a href={p.live_url} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5 mr-1.5" />
                      Ouvrir le site
                    </a>
                  </Button>
                  {canModerate && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={deletingId === p.id}
                      onClick={() => handleDelete(p)}
                      title="Supprimer définitivement ce projet"
                      className="rounded-xl border-rose-500/40 text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
                    >
                      {deletingId === p.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
