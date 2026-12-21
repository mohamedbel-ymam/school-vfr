import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  GripVertical,
  Lock,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserMinus,
  Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../../../components/ui/card";
import { Button } from "../../../components/ui/button";
import { Input } from "../../../components/ui/input";
import { Badge } from "../../../components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../../components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../components/ui/select";
import { toast } from "sonner";

import GroupApi from "../../../services/api/admin/GroupApi";
import DegreeApi from "../../../services/api/admin/DegreeApi";
import StudentApi from "../../../services/api/admin/StudentApi";

const slugify = (s = "") =>
  String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export default function ManageGroups() {
  const [degrees, setDegrees] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedDegreeId, setSelectedDegreeId] = useState("");
  const [degreeStudents, setDegreeStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [search, setSearch] = useState("");

  // Drag & Drop state
  const [draggingStudent, setDraggingStudent] = useState(null); // { id, fromGroupId }
  const [dragOverZone, setDragOverZone] = useState(null); // 'unassigned' | groupId
  const [movingStudentId, setMovingStudentId] = useState(null);

  // Create / Edit Group dialog
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [savingGroup, setSavingGroup] = useState(false);
  const [form, setForm] = useState({
    degree_id: "",
    name: "",
    slug: "",
    max_capacity: "",
  });

  const fetchBase = useCallback(async () => {
    setLoading(true);
    try {
      const [degRes, grpRes] = await Promise.all([
        DegreeApi.list(),
        GroupApi.list(),
      ]);
      const degList = degRes.data?.data ?? degRes.data ?? [];
      const grpList = grpRes.data?.data ?? grpRes.data ?? [];

      setDegrees(Array.isArray(degList) ? degList : []);
      setGroups(Array.isArray(grpList) ? grpList : []);

      setSelectedDegreeId((prev) => {
        if (prev && degList.some((d) => String(d.id) === String(prev))) {
          return prev;
        }
        // Highlight "2ème Année Bac" (`bac2`) first if present, else first degree
        const bac2 = degList.find((d) => d.slug === "bac2");
        return bac2 ? String(bac2.id) : degList[0] ? String(degList[0].id) : "";
      });
    } catch (e) {
      console.error(e);
      toast.error("Erreur lors du chargement des niveaux et groupes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBase();
  }, [fetchBase]);

  const fetchDegreeStudents = useCallback(async (degId) => {
    if (!degId) {
      setDegreeStudents([]);
      return;
    }
    setLoadingStudents(true);
    try {
      const res = await StudentApi.list({ degree_id: degId, per_page: 500 });
      const list = res.data?.data ?? res.data ?? [];
      setDegreeStudents(Array.isArray(list) ? list : []);
    } catch {
      setDegreeStudents([]);
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  useEffect(() => {
    fetchDegreeStudents(selectedDegreeId);
  }, [selectedDegreeId, fetchDegreeStudents]);

  const selectedDegree = useMemo(
    () => degrees.find((d) => String(d.id) === String(selectedDegreeId)) || null,
    [degrees, selectedDegreeId]
  );

  const degreeGroups = useMemo(
    () => groups.filter((g) => String(g.degree_id) === String(selectedDegreeId)),
    [groups, selectedDegreeId]
  );

  // Map each student of the selected degree to their current group (within this degree)
  const { unassignedStudents, studentsByGroupId } = useMemo(() => {
    const byGroup = new Map();
    const assignedIds = new Set();

    for (const g of degreeGroups) {
      const list = Array.isArray(g.students) ? g.students : [];
      byGroup.set(g.id, list);
      for (const st of list) {
        assignedIds.add(Number(st.id));
      }
    }

    const q = search.trim().toLowerCase();
    const matchSearch = (st) => {
      if (!q) return true;
      const full = `${st.firstname ?? ""} ${st.lastname ?? ""} ${st.email ?? ""}`.toLowerCase();
      return full.includes(q);
    };

    const unassigned = degreeStudents
      .filter((st) => !assignedIds.has(Number(st.id)))
      .filter(matchSearch);

    const filteredByGroup = new Map();
    for (const [gid, list] of byGroup.entries()) {
      filteredByGroup.set(gid, list.filter(matchSearch));
    }

    return { unassignedStudents: unassigned, studentsByGroupId: filteredByGroup };
  }, [degreeGroups, degreeStudents, search]);

  /* ---------------- Create / Update / Quick-Create Groups ---------------- */

  const openCreateModal = () => {
    setEditing(null);
    setForm({
      degree_id: selectedDegreeId || "",
      name: "",
      slug: "",
      max_capacity: "",
    });
    setOpen(true);
  };

  const saveGroup = async () => {
    if (!form.name.trim() || !form.degree_id) {
      toast.error("Veuillez indiquer le niveau et le nom du groupe.");
      return;
    }

    const deg = degrees.find((d) => String(d.id) === String(form.degree_id));
    const autoSlug =
      form.slug.trim() || slugify(`${deg?.slug || form.degree_id}-${form.name}`);

    setSavingGroup(true);
    try {
      const payload = {
        degree_id: Number(form.degree_id),
        name: form.name.trim(),
        slug: autoSlug,
        max_capacity: form.max_capacity ? Number(form.max_capacity) : null,
      };

      if (editing) {
        await GroupApi.update(editing.id, payload);
        toast.success("Groupe mis à jour.");
      } else {
        await GroupApi.create(payload);
        toast.success("Groupe confidentiel créé !");
      }

      setOpen(false);
      setEditing(null);
      setForm({ degree_id: selectedDegreeId, name: "", slug: "", max_capacity: "" });
      await fetchBase();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Erreur lors de l’enregistrement du groupe.");
    } finally {
      setSavingGroup(false);
    }
  };

  const quickCreateG1G2 = async () => {
    if (!selectedDegree) return;
    setSavingGroup(true);
    try {
      const prefix = selectedDegree.slug || `deg-${selectedDegree.id}`;
      await GroupApi.create({
        degree_id: selectedDegree.id,
        name: "Groupe 1",
        slug: `${prefix}-groupe-1`,
        max_capacity: null,
      });
      await GroupApi.create({
        degree_id: selectedDegree.id,
        name: "Groupe 2",
        slug: `${prefix}-groupe-2`,
        max_capacity: null,
      });
      toast.success(`Groupe 1 et Groupe 2 créés sous ${selectedDegree.name} !`);
      await fetchBase();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Impossible de créer Groupe 1 & Groupe 2.");
    } finally {
      setSavingGroup(false);
    }
  };

  const deleteGroup = async (group) => {
    if (!window.confirm(`Supprimer le groupe « ${group.name} » ? Les élèves resteront dans le niveau.`)) {
      return;
    }
    try {
      await GroupApi.delete(group.id);
      toast.success("Groupe supprimé.");
      await fetchBase();
      await fetchDegreeStudents(selectedDegreeId);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Suppression impossible.");
    }
  };

  /* ---------------- Move / Drag-and-Drop Student ---------------- */

  const moveStudent = async (studentId, targetGroupId, fromGroupId = null) => {
    if (!studentId) return;
    if (String(targetGroupId ?? "") === String(fromGroupId ?? "")) return;

    setMovingStudentId(Number(studentId));
    try {
      if (targetGroupId === "unassigned" || !targetGroupId) {
        if (fromGroupId) {
          await GroupApi.unassign(fromGroupId, studentId);
          toast.success("Étudiant retiré du groupe.");
        }
      } else {
        await GroupApi.assign(targetGroupId, studentId);
        const target = degreeGroups.find((g) => Number(g.id) === Number(targetGroupId));
        toast.success(`Étudiant déplacé vers ${target?.name || "le groupe"} !`);
      }
      await fetchBase();
      await fetchDegreeStudents(selectedDegreeId);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Impossible de déplacer cet étudiant.");
    } finally {
      setMovingStudentId(null);
      setDraggingStudent(null);
      setDragOverZone(null);
    }
  };

  const handleDragStart = (e, studentId, fromGroupId) => {
    setDraggingStudent({ id: Number(studentId), fromGroupId });
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", JSON.stringify({ id: Number(studentId), fromGroupId }));
  };

  const handleDragOver = (e, zoneKey) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverZone !== zoneKey) {
      setDragOverZone(zoneKey);
    }
  };

  const handleDrop = (e, targetGroupId) => {
    e.preventDefault();
    let payload = draggingStudent;
    if (!payload) {
      try {
        payload = JSON.parse(e.dataTransfer.getData("text/plain"));
      } catch {
        payload = null;
      }
    }
    setDragOverZone(null);
    if (!payload?.id) return;
    moveStudent(payload.id, targetGroupId, payload.fromGroupId ?? null);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* HEADER */}
      <div className="rounded-3xl border border-border/70 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 p-5 sm:p-6 text-white shadow-lg flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-[11px] font-semibold text-indigo-200">
            <Lock className="h-3 w-3 text-amber-300" />
            Organisation interne confidentielle · Administration uniquement
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
            Gestion des Groupes & Affectation Glisser-Déposer
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl">
            Les niveaux publics affichent uniquement le niveau global (ex. <strong>2ème Année Bac</strong>).
            Créez ici des groupes internes (Groupe 1, Groupe 2…), glissez les élèves dans leur groupe et gérez leur emploi du temps dédié.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedDegree && degreeGroups.length === 0 && (
            <Button
              type="button"
              size="sm"
              disabled={savingGroup}
              onClick={quickCreateG1G2}
              className="rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold"
            >
              <Sparkles className="h-3.5 w-3.5 mr-1.5" />
              Créer Groupe 1 & Groupe 2
            </Button>
          )}

          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button
                type="button"
                size="sm"
                onClick={openCreateModal}
                className="rounded-xl bg-white text-slate-900 hover:bg-indigo-50 font-bold"
              >
                <Plus className="h-4 w-4 mr-1.5" />
                Nouveau Groupe
              </Button>
            </DialogTrigger>

            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editing ? "Modifier le Groupe" : "Nouveau Groupe interne"}
                </DialogTitle>
              </DialogHeader>

              <div className="space-y-3 mt-3">
                <div>
                  <label className="text-xs font-semibold mb-1 block">Niveau *</label>
                  <Select
                    value={String(form.degree_id || "")}
                    onValueChange={(v) => setForm({ ...form, degree_id: v })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Choisir un niveau" />
                    </SelectTrigger>
                    <SelectContent>
                      {degrees.map((d) => (
                        <SelectItem key={d.id} value={String(d.id)}>
                          {d.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-xs font-semibold mb-1 block">Nom du groupe *</label>
                  <Input
                    placeholder="Ex: Groupe 1, Groupe 2..."
                    value={form.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      const deg = degrees.find((d) => String(d.id) === String(form.degree_id));
                      setForm((prev) => ({
                        ...prev,
                        name: nextName,
                        slug: editing
                          ? prev.slug
                          : slugify(`${deg?.slug || prev.degree_id || ""}-${nextName}`),
                      }));
                    }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold mb-1 block">Slug unique</label>
                    <Input
                      placeholder="Ex: bac2-groupe-1"
                      value={form.slug}
                      onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold mb-1 block">
                      Capacité max (optionnel)
                    </label>
                    <Input
                      type="number"
                      min="1"
                      max="500"
                      placeholder="Illimitée si vide"
                      value={form.max_capacity ?? ""}
                      onChange={(e) => setForm({ ...form, max_capacity: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                    Annuler
                  </Button>
                  <Button type="button" disabled={savingGroup} onClick={saveGroup}>
                    {editing ? "Mettre à jour" : "Créer le groupe"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* DEGREE TABS + SEARCH */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {degrees.map((deg) => {
            const countGroups = groups.filter((g) => g.degree_id === deg.id).length;
            const active = String(deg.id) === String(selectedDegreeId);
            return (
              <button
                key={deg.id}
                type="button"
                onClick={() => setSelectedDegreeId(String(deg.id))}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                  active
                    ? "border-indigo-500 bg-indigo-600 text-white shadow-xs"
                    : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
              >
                <span>{deg.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                    active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {countGroups} grp
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="h-3.5 w-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrer un élève..."
            className="h-9 pl-8 rounded-xl text-xs"
          />
        </div>
      </div>

      {/* DRAG-AND-DROP BOARD FOR SELECTED DEGREE */}
      {loading ? (
        <div className="p-8 text-center text-sm text-muted-foreground">Chargement…</div>
      ) : !selectedDegree ? (
        <Card className="rounded-2xl">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            Aucun niveau configuré.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: UNASSIGNED STUDENTS OF THIS DEGREE */}
          <Card
            onDragOver={(e) => handleDragOver(e, "unassigned")}
            onDragLeave={() => setDragOverZone(null)}
            onDrop={(e) => handleDrop(e, "unassigned")}
            className={`lg:col-span-4 rounded-2xl border transition-all ${
              dragOverZone === "unassigned"
                ? "border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-950/20"
                : "border-border"
            }`}
          >
            <CardHeader className="pb-3 border-b border-border/60">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-extrabold flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-500" />
                  Élèves sans groupe
                </CardTitle>
                <Badge variant="secondary" className="text-xs font-bold">
                  {unassignedStudents.length}
                </Badge>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Glissez un élève de <strong>{selectedDegree.name}</strong> vers un groupe à droite.
              </p>
            </CardHeader>

            <CardContent className="p-3 space-y-2 max-h-[600px] overflow-y-auto">
              {loadingStudents ? (
                <p className="text-xs text-muted-foreground text-center py-6">Chargement…</p>
              ) : unassignedStudents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                  {degreeStudents.length === 0
                    ? `Aucun élève inscrit en ${selectedDegree.name}.`
                    : "Tous les élèves de ce niveau sont affectés à un groupe."}
                </div>
              ) : (
                unassignedStudents.map((st) => (
                  <div
                    key={st.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, st.id, null)}
                    onDragEnd={() => {
                      setDraggingStudent(null);
                      setDragOverZone(null);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border border-border bg-background p-2.5 cursor-grab active:cursor-grabbing hover:border-indigo-400 transition ${
                      movingStudentId === Number(st.id) ? "opacity-50" : ""
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          {st.firstname} {st.lastname}
                        </div>
                        <div className="text-[10px] text-muted-foreground truncate">{st.email}</div>
                      </div>
                    </div>

                    {/* Mobile / Click fallback quick-assign */}
                    {degreeGroups.length > 0 && (
                      <select
                        value=""
                        disabled={movingStudentId === Number(st.id)}
                        onChange={(e) => {
                          if (e.target.value) moveStudent(st.id, Number(e.target.value), null);
                        }}
                        className="rounded-lg border border-input bg-muted/40 px-2 py-1 text-[11px] font-medium max-w-[110px]"
                        title="Déplacer vers un groupe"
                      >
                        <option value="">Déplacer →</option>
                        {degreeGroups.map((g) => (
                          <option key={g.id} value={g.id}>
                            {g.name}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* RIGHT COLUMNS: GROUPS DROPZONES */}
          <div className="lg:col-span-8">
            {degreeGroups.length === 0 ? (
              <Card className="rounded-2xl border-dashed">
                <CardContent className="p-10 text-center space-y-3">
                  <Users className="mx-auto h-9 w-9 text-muted-foreground/60" />
                  <h3 className="text-sm font-bold">
                    Aucun groupe interne pour « {selectedDegree.name} »
                  </h3>
                  <p className="text-xs text-muted-foreground max-w-md mx-auto">
                    Créez Groupe 1 et Groupe 2 en un clic (ou un groupe personnalisé) pour répartir les élèves par glisser-déposer et leur attribuer un emploi du temps distinct.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingGroup}
                      onClick={quickCreateG1G2}
                      className="rounded-xl"
                    >
                      <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                      Créer Groupe 1 & Groupe 2
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={openCreateModal} className="rounded-xl">
                      <Plus className="h-3.5 w-3.5 mr-1.5" />
                      Groupe personnalisé
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {degreeGroups.map((g) => {
                  const members = studentsByGroupId.get(g.id) || [];
                  const totalMembers = g.students?.length ?? 0;
                  const isOver = dragOverZone === g.id;

                  return (
                    <Card
                      key={g.id}
                      onDragOver={(e) => handleDragOver(e, g.id)}
                      onDragLeave={() => setDragOverZone(null)}
                      onDrop={(e) => handleDrop(e, g.id)}
                      className={`rounded-2xl border transition-all flex flex-col ${
                        isOver
                          ? "border-indigo-500 ring-2 ring-indigo-500/35 bg-indigo-50/40 dark:bg-indigo-950/25"
                          : "border-border"
                      }`}
                    >
                      <CardHeader className="pb-3 border-b border-border/60 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <CardTitle className="text-sm font-extrabold truncate flex items-center gap-2">
                              <span>{g.name}</span>
                              <Badge variant="outline" className="text-[11px] font-bold">
                                {totalMembers}
                                {g.max_capacity ? ` / ${g.max_capacity}` : ""} élève{totalMembers > 1 ? "s" : ""}
                              </Badge>
                            </CardTitle>
                            <p className="text-[10px] font-mono text-muted-foreground">{g.slug}</p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              title="Modifier le groupe"
                              onClick={() => {
                                setEditing(g);
                                setForm({
                                  degree_id: String(g.degree_id),
                                  name: g.name || "",
                                  slug: g.slug || "",
                                  max_capacity: g.max_capacity ?? "",
                                });
                                setOpen(true);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-rose-600 hover:text-rose-700"
                              title="Supprimer le groupe"
                              onClick={() => deleteGroup(g)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>

                        <Button asChild variant="outline" size="sm" className="w-full h-8 rounded-xl text-xs">
                          <Link to={`/admin/manage-timetables?degree_id=${selectedDegree.id}&group_id=${g.id}`}>
                            <CalendarDays className="h-3.5 w-3.5 mr-1.5 text-indigo-500" />
                            Emploi du temps de {g.name}
                          </Link>
                        </Button>
                      </CardHeader>

                      <CardContent className="p-3 space-y-2 min-h-[180px] max-h-[500px] overflow-y-auto">
                        {members.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-border/80 p-6 text-center text-xs text-muted-foreground">
                            Déposez un élève ici pour l&apos;affecter à <strong>{g.name}</strong>.
                          </div>
                        ) : (
                          members.map((st) => (
                            <div
                              key={st.id}
                              draggable
                              onDragStart={(e) => handleDragStart(e, st.id, g.id)}
                              onDragEnd={() => {
                                setDraggingStudent(null);
                                setDragOverZone(null);
                              }}
                              className={`flex items-center justify-between gap-2 rounded-xl border border-border/80 bg-background px-2.5 py-2 cursor-grab active:cursor-grabbing hover:border-indigo-400 transition ${
                                movingStudentId === Number(st.id) ? "opacity-50" : ""
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <GripVertical className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold truncate">
                                    {st.firstname} {st.lastname}
                                  </div>
                                  <div className="text-[10px] text-muted-foreground truncate">
                                    {st.email}
                                  </div>
                                </div>
                              </div>

                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={movingStudentId === Number(st.id)}
                                onClick={() => moveStudent(st.id, "unassigned", g.id)}
                                className="h-7 w-7 shrink-0 text-muted-foreground hover:text-rose-600"
                                title="Retirer de ce groupe"
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ))
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
