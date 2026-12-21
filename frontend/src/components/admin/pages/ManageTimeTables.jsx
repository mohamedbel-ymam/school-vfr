// src/components/admin/pages/ManageTimeTables.jsx
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Layers,
  List,
  Lock,
  Pencil,
  Plus,
  Printer,
  Repeat,
  Search,
  Sparkles,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import TimeTableApi from "../../../services/api/admin/TimeTableApi";
import GroupApi from "../../../services/api/admin/GroupApi";
import { axiosClient } from "../../../api/axios";
import subjectColors from "../../../config/subjectColors";

/* ────────────────────────── Constants ────────────────────────── */
const DAYS = [
  { label: "Lun", full: "Lundi", val: 1 },
  { label: "Mar", full: "Mardi", val: 2 },
  { label: "Mer", full: "Mercredi", val: 3 },
  { label: "Jeu", full: "Jeudi", val: 4 },
  { label: "Ven", full: "Vendredi", val: 5 },
  { label: "Sam", full: "Samedi", val: 6 },
  { label: "Dim", full: "Dimanche", val: 7 },
];

const TIME_PRESETS = [
  { label: "08:30–10:00", start: "08:30", end: "10:00" },
  { label: "10:15–11:45", start: "10:15", end: "11:45" },
  { label: "12:00–13:30", start: "12:00", end: "13:30" },
  { label: "14:00–15:30", start: "14:00", end: "15:30" },
  { label: "15:45–17:15", start: "15:45", end: "17:15" },
  { label: "17:30–19:00", start: "17:30", end: "19:00" },
  { label: "19:00–20:30", start: "19:00", end: "20:30" },
];

const PAD = (n) => String(n).padStart(2, "0");

/* ────────────────────────── Time helpers ────────────────────────── */
const parseTimeLike = (v) => {
  if (!v && v !== 0) return null;
  const s = String(v).trim();
  let m = s.match(/^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/);
  if (m) return `${PAD(+m[1])}:${PAD(+m[2])}`;
  m = s.match(/^(\d{1,2})h(?:(\d{1,2}))?$/i);
  if (m) return `${PAD(+m[1])}:${PAD(+(m[2] ?? 0))}`;
  m = s.match(/^(\d{1,2})\.(\d{1,2})$/);
  if (m) return `${PAD(+m[1])}:${PAD(+m[2])}`;
  m = s.match(/^(\d{1,2})$/);
  if (m) return `${PAD(+m[1])}:00`;
  return null;
};

const toMins = (hhmm) => {
  const s = parseTimeLike(hhmm);
  if (!s) return null;
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
};

const numOrNull = (v) => {
  if (v === 0 || v === "0") return 0;
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const normalizeDow = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  if (n === 0) return 7;
  if (n < 0) return null;
  if (n > 7) return n % 7 || 7;
  return n;
};

const startOfWeekMonday = (base = new Date()) => {
  const d = new Date(base);
  const js = d.getDay();
  const delta = js === 0 ? -6 : 1 - js;
  d.setDate(d.getDate() + delta);
  d.setHours(0, 0, 0, 0);
  return d;
};

const addDays = (date, n) => {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
};

const sameMonday = (a, b) =>
  startOfWeekMonday(a).getTime() === startOfWeekMonday(b).getTime();

const isSameDayIndex = (date, dow1to7) => {
  const js = date.getDay();
  const app = js === 0 ? 7 : js;
  return app === dow1to7;
};

const SCHOOL_START_MINS = 9 * 60;
const PERIOD_DURATION_MINS = 90;

const parsePeriodToMins = (period) => {
  if (!period && period !== 0) return null;
  const s = String(period).trim();
  let m = s.match(/(\d{1,2}[:h.]\d{0,2})\s*[-–—àto]+\s*(\d{1,2}[:h.]\d{0,2})/i);
  if (m) {
    const sm = toMins(m[1]);
    const em = toMins(m[2]);
    if (sm != null && em != null && em > sm) return [sm, em];
  }
  m = s.match(/(\d{1,2})/);
  if (m) {
    const idx = Math.max(1, Math.min(20, parseInt(m[1], 10)));
    const start = SCHOOL_START_MINS + (idx - 1) * PERIOD_DURATION_MINS;
    return [start, start + PERIOD_DURATION_MINS];
  }
  return null;
};

const resolveStartEndMins = (l) => {
  const sm = numOrNull(l?.start_minutes);
  const em = numOrNull(l?.end_minutes);
  if (sm != null && em != null && em > sm) return [sm, em];
  const s = toMins(l?.start_time ?? l?.start ?? l?.from ?? l?.hour_from);
  const e = toMins(l?.end_time ?? l?.end ?? l?.to ?? l?.hour_to);
  if (s != null && e != null && e > s) return [s, e];
  const p = parsePeriodToMins(l?.period);
  if (p) return p;
  return null;
};

const minsToTime = (m) => `${PAD(Math.floor(m / 60))}:${PAD(m % 60)}`;

const unwrapLessons = (res) => {
  const d = res?.data;
  if (!d) return [];
  if (Array.isArray(d)) return d;
  if (Array.isArray(d?.data)) return d.data;
  if (Array.isArray(d?.data?.data)) return d.data.data;
  if (Array.isArray(d?.lessons)) return d.lessons;
  if (Array.isArray(d?.data?.lessons)) return d.data.lessons;
  return [];
};

const slugify = (s = "") =>
  s
    .normalize?.("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

const hashInt = (str) => {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
};

const hueForKey = (key) => (hashInt(String(key)) * 137.508) % 360;

const subjectKey = (l) =>
  l?.subject?.key ??
  l?.subject?.id ??
  l?.subject_id ??
  slugify(l?.subject?.name ?? l?.subject_name ?? "subject");

const subjectSolid = (l) => {
  const key = String(subjectKey(l));
  if (subjectColors[key]) return subjectColors[key];
  return `hsl(${hueForKey(key)} 65% 42%)`;
};

const roomName = (l) =>
  l?.room?.name ?? l?.room ?? (l?.room_id ? `Salle #${l.room_id}` : "");

const fullName = (u) => {
  if (!u) return "";
  const parts = [u.firstname ?? u.first_name ?? "", u.lastname ?? u.last_name ?? ""]
    .filter(Boolean)
    .join(" ")
    .trim();
  return parts || u.name || u.email || `#${u.id}`;
};

const simpleOpt = (it) => ({
  id: it?.id ?? it?.value ?? "",
  name: it?.name ?? it?.title ?? it?.label ?? `#${it?.id}`,
});

const asOption = (o) => ({ value: String(o.id ?? ""), label: o.name ?? "" });

/* ────────────────────────── Main Page ────────────────────────── */
export default function ManageTimeTables() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialDegree = searchParams.get("degree_id") || "";
  const initialGroup = searchParams.get("group_id") || "";

  const [weekOffset, setWeekOffset] = useState(0);
  const [degrees, setDegrees] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [groups, setGroups] = useState([]);
  const [lessons, setLessons] = useState([]);

  const [degreeFilter, setDegreeFilter] = useState(initialDegree);
  const [groupFilter, setGroupFilter] = useState(initialGroup);
  const [subjectFilter, setSubjectFilter] = useState("");
  const [teacherFilter, setTeacherFilter] = useState("");
  const [viewMode, setViewMode] = useState("grid"); // 'grid' | 'list'

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  // Quick group creation & Members Drawer state
  const [showNewGroupBox, setShowNewGroupBox] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [creatingGroup, setCreatingGroup] = useState(false);

  const [membersDrawerGroupId, setMembersDrawerGroupId] = useState(null);
  const [degreeStudents, setDegreeStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState("");
  const [busyStudentId, setBusyStudentId] = useState(null);

  const monday = useMemo(
    () => startOfWeekMonday(addDays(new Date(), weekOffset * 7)),
    [weekOffset]
  );
  const mondayIso = useMemo(() => {
    const y = monday.getFullYear();
    const m = PAD(monday.getMonth() + 1);
    const d = PAD(monday.getDate());
    return `${y}-${m}-${d}`;
  }, [monday]);

  const blank = useMemo(
    () => ({
      id: null,
      degree_id: degreeFilter || "",
      subject_id: "",
      teacher_id: "",
      room_id: "",
      group_id: groupFilter && groupFilter !== "none" ? groupFilter : "",
      day_of_week: "1",
      period: "",
      start_time: "08:30",
      end_time: "10:00",
      title: "",
      is_recurring: true, // true => week_start = null (chaque semaine)
    }),
    [degreeFilter, groupFilter]
  );

  const [form, setForm] = useState(() => ({
    id: null,
    degree_id: initialDegree,
    subject_id: "",
    teacher_id: "",
    room_id: "",
    group_id: initialGroup && initialGroup !== "none" ? initialGroup : "",
    day_of_week: "1",
    period: "",
    start_time: "08:30",
    end_time: "10:00",
    title: "",
    is_recurring: true,
  }));
  const [editingId, setEditingId] = useState(null);

  // Fetch teachers with their subject_id so selecting a teacher can auto-select their subject
  const fetchAdminTeachers = async () => {
    try {
      const r = await axiosClient.get("/admin/users", {
        params: { role: "teacher", per_page: 1000 },
      });
      const list = r?.data?.data ?? r?.data ?? [];
      return list.map((u) => ({
        id: u?.id ?? "",
        name: fullName(u),
        subject_id: u?.subject_id ?? u?.subject?.id ?? null,
        subject_name: u?.subject?.name ?? "",
      }));
    } catch {
      return [];
    }
  };

  const normalizeLesson = useCallback(
    (l) => ({
      ...l,
      day_of_week: normalizeDow(l?.day_of_week ?? l?.dow ?? l?.day),
      start_time: parseTimeLike(l?.start ?? l?.start_time ?? l?.from ?? l?.hour_from),
      end_time: parseTimeLike(l?.end ?? l?.end_time ?? l?.to ?? l?.hour_to),
      start_minutes: numOrNull(l?.start_minutes) ?? undefined,
      end_minutes: numOrNull(l?.end_minutes) ?? undefined,
      week_start: l?.week_start ?? null,
    }),
    []
  );

  const reloadGroups = useCallback(async () => {
    const grp = await axiosClient.get("/admin/groups", { params: { per_page: 1000 } });
    const raw = grp?.data?.data ?? grp?.data ?? [];
    setGroups(
      raw.map((g) => ({
        id: g?.id ?? "",
        name: g?.name ?? `#${g?.id}`,
        slug: g?.slug ?? "",
        degree_id: g?.degree_id ?? g?.degree?.id ?? "",
        max_capacity: g?.max_capacity ?? null,
        students: Array.isArray(g?.students) ? g.students : [],
      }))
    );
  }, []);

  const reloadWeek = useCallback(async () => {
    const wk = await TimeTableApi.week({ week_start: mondayIso, per_page: 200 });
    setLessons((unwrapLessons(wk) ?? []).map(normalizeLesson));
  }, [mondayIso, normalizeLesson]);

  /* Load catalog & week */
  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const [deg, sub, roo, grp, teachersList, wk] = await Promise.all([
          axiosClient.get("/admin/degrees", { params: { per_page: 1000 } }),
          axiosClient.get("/admin/subjects", { params: { per_page: 1000 } }),
          axiosClient.get("/admin/rooms", { params: { per_page: 1000 } }),
          axiosClient.get("/admin/groups", { params: { per_page: 1000 } }),
          fetchAdminTeachers(),
          TimeTableApi.week({ week_start: mondayIso, per_page: 200 }),
        ]);

        if (!mounted) return;

        const degOpts = (deg?.data?.data ?? deg?.data ?? []).map(simpleOpt);
        const subOpts = (sub?.data?.data ?? sub?.data ?? []).map(simpleOpt);
        const roomOpts = (roo?.data?.data ?? roo?.data ?? []).map(simpleOpt);
        const groupOpts = (grp?.data?.data ?? grp?.data ?? []).map((g) => ({
          id: g?.id ?? "",
          name: g?.name ?? `#${g?.id}`,
          slug: g?.slug ?? "",
          degree_id: g?.degree_id ?? g?.degree?.id ?? "",
          max_capacity: g?.max_capacity ?? null,
          students: Array.isArray(g?.students) ? g.students : [],
        }));

        setDegrees(degOpts);
        setSubjects(subOpts);
        setRooms(roomOpts);
        setTeachers(teachersList);
        setGroups(groupOpts);

        setForm((prev) => {
          if (editingId) return prev;
          return {
            ...prev,
            degree_id:
              prev.degree_id || (degOpts[0]?.id != null ? String(degOpts[0].id) : ""),
            subject_id:
              prev.subject_id || (subOpts[0]?.id != null ? String(subOpts[0].id) : ""),
            teacher_id:
              prev.teacher_id ||
              (teachersList[0]?.id != null ? String(teachersList[0].id) : ""),
          };
        });

        setLessons((unwrapLessons(wk) ?? []).map(normalizeLesson));
        setErr("");
      } catch (e) {
        console.error(e);
        setErr(e?.response?.data?.message || "Impossible de charger les données.");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mondayIso]);

  /* Sync URL query params cleanly */
  const selectDegreeTab = (degId) => {
    setDegreeFilter(degId);
    setGroupFilter("");
    setShowNewGroupBox(false);
    const next = new URLSearchParams(searchParams);
    if (degId) next.set("degree_id", degId);
    else next.delete("degree_id");
    next.delete("group_id");
    setSearchParams(next, { replace: true });

    if (!editingId && degId) {
      setForm((f) => ({ ...f, degree_id: degId, group_id: "" }));
    }
  };

  const selectGroupTab = (grpVal) => {
    setGroupFilter(grpVal);
    const next = new URLSearchParams(searchParams);
    if (grpVal) next.set("group_id", grpVal);
    else next.delete("group_id");
    setSearchParams(next, { replace: true });

    if (!editingId) {
      setForm((f) => ({
        ...f,
        group_id: grpVal && grpVal !== "none" ? grpVal : "",
      }));
    }
  };

  /* Lookup maps */
  const degreesById = useMemo(() => {
    const m = {};
    for (const d of degrees) m[String(d.id)] = d.name;
    return m;
  }, [degrees]);

  const groupsById = useMemo(() => {
    const m = {};
    for (const g of groups) m[String(g.id)] = g;
    return m;
  }, [groups]);

  const groupsForSelectedDegree = useMemo(() => {
    if (!degreeFilter) return [];
    return groups.filter((g) => String(g.degree_id) === String(degreeFilter));
  }, [groups, degreeFilter]);

  const formGroupsForDegree = useMemo(() => {
    if (!form.degree_id) return [];
    return groups.filter((g) => String(g.degree_id) === String(form.degree_id));
  }, [groups, form.degree_id]);

  // Sort teachers so matching-subject teachers appear first
  const sortedTeachers = useMemo(() => {
    if (!form.subject_id) return teachers;
    return [...teachers].sort((a, b) => {
      const am = String(a.subject_id) === String(form.subject_id) ? 0 : 1;
      const bm = String(b.subject_id) === String(form.subject_id) ? 0 : 1;
      return am - bm || a.name.localeCompare(b.name);
    });
  }, [teachers, form.subject_id]);

  // Count lessons per degree for quick pills
  const lessonCountByDegree = useMemo(() => {
    const counts = {};
    for (const l of lessons) {
      const did = String(l.degree?.id ?? l.degree_id ?? "");
      if (did) counts[did] = (counts[did] || 0) + 1;
    }
    return counts;
  }, [lessons]);

  /* Filtered lessons for Grid & List */
  const filtered = useMemo(() => {
    let arr = lessons ?? [];
    if (degreeFilter) {
      arr = arr.filter(
        (l) => String(l.degree?.id ?? l.degree_id) === String(degreeFilter)
      );
    }
    if (groupFilter === "none") {
      arr = arr.filter((l) => !(l.group?.id ?? l.group_id));
    } else if (groupFilter) {
      arr = arr.filter((l) => {
        const gid = l.group?.id ?? l.group_id;
        return !gid || String(gid) === String(groupFilter);
      });
    }
    if (subjectFilter) {
      arr = arr.filter(
        (l) => String(l.subject?.id ?? l.subject_id) === String(subjectFilter)
      );
    }
    if (teacherFilter) {
      arr = arr.filter(
        (l) => String(l.teacher?.id ?? l.teacher_id) === String(teacherFilter)
      );
    }
    return arr;
  }, [lessons, degreeFilter, groupFilter, subjectFilter, teacherFilter]);

  const byDay = useMemo(() => {
    const m = new Map(DAYS.map((d) => [d.val, []]));
    for (const l of filtered) {
      if (l.week_start) {
        const ws = new Date(`${l.week_start}T00:00:00`);
        if (Number.isNaN(ws.getTime()) || !sameMonday(ws, monday)) continue;
      }
      const dow = normalizeDow(l?.day_of_week);
      if (!dow) continue;
      m.get(dow)?.push(l);
    }
    for (const [k, arr] of m) {
      arr.sort((a, b) => {
        const A = resolveStartEndMins(a)?.[0] ?? 0;
        const B = resolveStartEndMins(b)?.[0] ?? 0;
        return A - B;
      });
      m.set(k, arr);
    }
    return m;
  }, [filtered, monday]);

  const { minM, maxM } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const d of DAYS) {
      for (const l of byDay.get(d.val) ?? []) {
        const mins = resolveStartEndMins(l);
        if (!mins) continue;
        min = Math.min(min, mins[0]);
        max = Math.max(max, mins[1]);
      }
    }
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) {
      min = 8 * 60;
      max = 18 * 60;
    }
    min = Math.max(7 * 60, Math.floor((min - 30) / 30) * 30);
    max = Math.min(22 * 60, Math.ceil((max + 30) / 30) * 30);
    if (max - min < 120) max = min + 120;
    return { minM: min, maxM: max };
  }, [byDay]);
  const range = maxM - minM;

  /* ─────────────── Real-time conflict detection ─────────────── */
  const conflicts = useMemo(() => {
    const s = toMins(form.start_time);
    const e = toMins(form.end_time);
    const dow = normalizeDow(form.day_of_week);
    if (s == null || e == null || e <= s || !dow) return [];

    const alerts = [];
    for (const l of lessons) {
      if (editingId && String(l.id) === String(editingId)) continue;
      if (normalizeDow(l.day_of_week) !== dow) continue;
      const mins = resolveStartEndMins(l);
      if (!mins) continue;
      const [ls, le] = mins;
      if (!(s < le && e > ls)) continue; // no overlap

      const rangeStr = `${minsToTime(ls)}–${minsToTime(le)}`;
      const degName = l.degree?.name || degreesById[String(l.degree_id)] || "un niveau";
      const grpName = l.group?.name || groupsById[String(l.group_id)]?.name;

      // Teacher conflict
      if (form.teacher_id && String(l.teacher?.id ?? l.teacher_id) === String(form.teacher_id)) {
        alerts.push(
          `Enseignant déjà occupé (${rangeStr}) avec ${degName}${grpName ? ` — ${grpName}` : ""}.`
        );
      }

      // Room conflict
      if (form.room_id && String(l.room?.id ?? l.room_id) === String(form.room_id)) {
        alerts.push(
          `Salle déjà occupée (${rangeStr}) par ${degName}${grpName ? ` — ${grpName}` : ""}.`
        );
      }

      // Class/Group conflict
      if (form.degree_id && String(l.degree?.id ?? l.degree_id) === String(form.degree_id)) {
        const lgid = String(l.group?.id ?? l.group_id ?? "");
        const fgid = String(form.group_id || "");
        if (!lgid || !fgid || lgid === fgid) {
          alerts.push(
            `Chevauchement sur ${degName}${grpName ? ` (${grpName})` : " (niveau entier)"} de ${rangeStr} (${l.subject?.name || "cours"}).`
          );
        }
      }
    }
    return alerts;
  }, [form, lessons, editingId, degreesById, groupsById]);

  /* ─────────────── CRUD Handlers ─────────────── */
  const hhmm = (v) => {
    const s = parseTimeLike(v);
    if (!s) return null;
    const [h, m] = s.split(":");
    return `${PAD(h)}:${PAD(m)}`;
  };

  const onSubmit = async (e) => {
    e?.preventDefault?.();
    try {
      setSaving(true);
      const day_of_week = normalizeDow(form.day_of_week);
      const degree_id = form.degree_id ? Number(form.degree_id) : null;
      const subject_id = form.subject_id ? Number(form.subject_id) : null;
      const teacher_id = form.teacher_id ? Number(form.teacher_id) : null;
      const room_id = form.room_id ? Number(form.room_id) : null;
      const group_id = form.group_id ? Number(form.group_id) : null;

      let hour_from = hhmm(form.start_time);
      let hour_to = hhmm(form.end_time);
      if (!(hour_from && hour_to) && form.period) {
        const p = parsePeriodToMins(form.period);
        if (p) {
          hour_from = minsToTime(p[0]);
          hour_to = minsToTime(p[1]);
        }
      }

      const miss = [];
      if (!day_of_week) miss.push("Jour");
      if (!degree_id) miss.push("Niveau");
      if (!subject_id) miss.push("Matière");
      if (!teacher_id) miss.push("Enseignant");
      if (!(hour_from && hour_to)) miss.push("Heures");
      if (miss.length) {
        setErr(`Champs requis manquants : ${miss.join(", ")}`);
        return;
      }

      const payload = {
        degree_id,
        subject_id,
        teacher_id,
        room_id,
        group_id,
        day_of_week,
        hour_from,
        hour_to,
        week_start: form.is_recurring ? null : mondayIso,
        title: form.title?.trim() || null,
      };

      if (editingId) {
        await TimeTableApi.update(editingId, payload);
        toast.success("Séance mise à jour !");
      } else {
        await TimeTableApi.create(payload);
        toast.success(
          form.is_recurring
            ? "Séance fixe ajoutée à l'emploi du temps !"
            : "Séance ajoutée pour cette semaine !"
        );
      }

      await reloadWeek();
      setForm((prev) => ({
        ...blank,
        degree_id: prev.degree_id,
        group_id: prev.group_id,
        is_recurring: prev.is_recurring,
        day_of_week: prev.day_of_week,
      }));
      setEditingId(null);
      setErr("");
    } catch (e2) {
      const data = e2?.response?.data;
      let friendly = data?.message || "Échec de l’enregistrement (422)";
      if (data?.errors && typeof data.errors === "object") {
        const lines = Object.entries(data.errors)
          .map(([field, arr]) => (Array.isArray(arr) && arr[0] ? `• ${field}: ${arr[0]}` : null))
          .filter(Boolean);
        if (lines.length) friendly += "\n" + lines.join("\n");
      }
      setErr(friendly);
    } finally {
      setSaving(false);
    }
  };

  const onEdit = (l) => {
    setEditingId(l.id);
    setForm({
      id: l.id,
      degree_id: String(l.degree?.id ?? l.degree_id ?? ""),
      subject_id: String(l.subject?.id ?? l.subject_id ?? ""),
      teacher_id: String(l.teacher?.id ?? l.teacher_id ?? ""),
      room_id: String(l.room?.id ?? l.room_id ?? ""),
      group_id: String(l.group?.id ?? l.group_id ?? ""),
      day_of_week: String(l.day_of_week ?? "1"),
      period: l.period ?? "",
      start_time: l.start_time ?? "",
      end_time: l.end_time ?? "",
      title: l.title ?? "",
      is_recurring: !l.week_start,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onClone = (l) => {
    setEditingId(null);
    setForm({
      id: null,
      degree_id: String(l.degree?.id ?? l.degree_id ?? ""),
      subject_id: String(l.subject?.id ?? l.subject_id ?? ""),
      teacher_id: String(l.teacher?.id ?? l.teacher_id ?? ""),
      room_id: String(l.room?.id ?? l.room_id ?? ""),
      group_id: String(l.group?.id ?? l.group_id ?? ""),
      day_of_week: String(l.day_of_week ?? "1"),
      period: l.period ?? "",
      start_time: l.start_time ?? "",
      end_time: l.end_time ?? "",
      title: l.title ?? "",
      is_recurring: !l.week_start,
    });
    toast.info("Séance pré-remplie : changez le jour, le groupe ou l'heure puis cliquez sur Ajouter.");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const onDelete = async (l) => {
    if (!l?.id) return;
    if (!window.confirm("Supprimer cette séance ?")) return;
    try {
      await TimeTableApi.remove(l.id);
      setLessons((prev) => prev.filter((x) => x.id !== l.id));
      if (editingId === l.id) {
        setEditingId(null);
        setForm(blank);
      }
      toast.success("Séance supprimée.");
    } catch (e) {
      setErr(e?.response?.data?.message || "Suppression impossible.");
    }
  };

  const handleDuplicateToNextWeek = async () => {
    const nextMonday = addDays(monday, 7);
    const targetWeekIso = `${nextMonday.getFullYear()}-${PAD(nextMonday.getMonth() + 1)}-${PAD(
      nextMonday.getDate()
    )}`;
    const niceLabel = nextMonday.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
    });

    if (
      !window.confirm(
        `Dupliquer les séances spécifiques de cette semaine vers la semaine du ${niceLabel} ?`
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      const { data } = await TimeTableApi.duplicateWeek({
        from_week: mondayIso,
        to_week: targetWeekIso,
        degree_id: degreeFilter ? Number(degreeFilter) : null,
        group_id: groupFilter || null,
      });
      toast.success(data?.message || "Semaine dupliquée !");
      setWeekOffset((w) => w + 1);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Échec de la duplication.");
    } finally {
      setSaving(false);
    }
  };

  /* ─────────────── Quick Group Creation & Members Drawer ─────────────── */
  const handleQuickCreateG1G2 = async () => {
    if (!degreeFilter) return;
    setCreatingGroup(true);
    try {
      const degName = degreesById[String(degreeFilter)] || "ce niveau";
      await GroupApi.create({ name: "Groupe 1", degree_id: Number(degreeFilter), max_capacity: null });
      await GroupApi.create({ name: "Groupe 2", degree_id: Number(degreeFilter), max_capacity: null });
      await reloadGroups();
      toast.success(`Groupe 1 et Groupe 2 créés sous ${degName} !`);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Impossible de créer Groupe 1 & Groupe 2.");
    } finally {
      setCreatingGroup(false);
    }
  };

  const handleCreateCustomGroup = async (e) => {
    e.preventDefault();
    if (!degreeFilter || !newGroupName.trim()) return;
    setCreatingGroup(true);
    try {
      const res = await GroupApi.create({
        name: newGroupName.trim(),
        degree_id: Number(degreeFilter),
        max_capacity: null,
      });
      await reloadGroups();
      const createdId = res?.data?.id;
      setNewGroupName("");
      setShowNewGroupBox(false);
      toast.success("Groupe créé !");
      if (createdId) selectGroupTab(String(createdId));
    } catch (errCreate) {
      toast.error(errCreate?.response?.data?.message || "Création impossible.");
    } finally {
      setCreatingGroup(false);
    }
  };

  const openMembersDrawer = async (grpId) => {
    setMembersDrawerGroupId(String(grpId));
    setStudentSearch("");
    const grp = groupsById[String(grpId)];
    const targetDegId = grp?.degree_id || degreeFilter;
    if (!targetDegId) return;
    setLoadingStudents(true);
    try {
      const res = await axiosClient.get("/admin/users", {
        params: { role: "student", degree_id: targetDegId, per_page: 1000 },
      });
      const list = res?.data?.data ?? res?.data ?? [];
      setDegreeStudents(list);
    } catch {
      toast.error("Impossible de charger les élèves de ce niveau.");
    } finally {
      setLoadingStudents(false);
    }
  };

  const handleAssignStudent = async (groupId, studentId) => {
    setBusyStudentId(studentId);
    try {
      await GroupApi.assign(groupId, studentId);
      await reloadGroups();
      toast.success("Élève affecté au groupe !");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Impossible d'affecter cet élève.");
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleUnassignStudent = async (groupId, studentId) => {
    setBusyStudentId(studentId);
    try {
      await GroupApi.unassign(groupId, studentId);
      await reloadGroups();
      toast.success("Élève retiré du groupe.");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Impossible de retirer cet élève.");
    } finally {
      setBusyStudentId(null);
    }
  };

  const activeDrawerGroup = membersDrawerGroupId ? groupsById[String(membersDrawerGroupId)] : null;
  const activeDrawerMemberIds = useMemo(() => {
    return new Set((activeDrawerGroup?.students ?? []).map((s) => Number(s.id)));
  }, [activeDrawerGroup]);

  const filteredDrawerStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return degreeStudents.filter((s) => {
      if (!q) return true;
      return `${s.firstname ?? ""} ${s.lastname ?? ""} ${s.email ?? ""}`.toLowerCase().includes(q);
    });
  }, [degreeStudents, studentSearch]);

  /* ─────────────── Click on grid cell to quick-fill form ─────────────── */
  const handleCellClick = (dayVal, hourStart) => {
    const startStr = `${PAD(hourStart)}:00`;
    const endHour = Math.min(22, hourStart + 1);
    const endStr = `${PAD(endHour)}:30`;
    setEditingId(null);
    setForm((prev) => ({
      ...prev,
      degree_id: degreeFilter || prev.degree_id,
      group_id: groupFilter && groupFilter !== "none" ? groupFilter : prev.group_id,
      day_of_week: String(dayVal),
      start_time: startStr,
      end_time: endStr,
    }));
  };

  /* ─────────────── UI ─────────────── */
  if (loading) {
    return (
      <div className="p-8 text-center text-muted-foreground">
        Chargement des emplois du temps…
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1600px] mx-auto">
      {/* Top Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">
              Emplois du temps — Classes & Groupes
            </h1>
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            Semaine du{" "}
            <strong className="text-foreground">
              {monday.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
            </strong>{" "}
            au{" "}
            <strong className="text-foreground">
              {addDays(monday, 6).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
            </strong>{" "}
            • Les séances « Fixe » s&apos;affichent automatiquement chaque semaine.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="inline-flex rounded-lg border bg-background overflow-hidden">
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w - 1)}
              className="px-2.5 py-1.5 hover:bg-muted/60"
              title="Semaine précédente"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset(0)}
              className="px-3 py-1.5 text-xs sm:text-sm font-medium border-x hover:bg-muted/60"
            >
              Cette semaine
            </button>
            <button
              type="button"
              onClick={() => setWeekOffset((w) => w + 1)}
              className="px-2.5 py-1.5 hover:bg-muted/60"
              title="Semaine suivante"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleDuplicateToNextWeek}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs sm:text-sm hover:bg-muted/60 disabled:opacity-50"
          >
            <Copy className="h-3.5 w-3.5" />
            Dupliquer vers semaine suivante
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs sm:text-sm hover:bg-muted/60"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimer
          </button>
        </div>
      </div>

      {/* Step 1: Degree Tabs */}
      <div className="rounded-2xl border bg-card p-3 sm:p-4 space-y-3 shadow-xs print:hidden">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5" />
            1. Choisir un niveau / classe
          </span>
          <Link
            to="/admin/manage-groups"
            className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
          >
            <Users className="h-3.5 w-3.5" />
            Ouvrir l&apos;organiseur complet (glisser-déposer) →
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => selectDegreeTab("")}
            className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition-all ${
              !degreeFilter
                ? "bg-primary text-primary-foreground border-primary shadow-xs"
                : "bg-background hover:bg-muted/60"
            }`}
          >
            Tous les niveaux ({lessons.length})
          </button>
          {degrees.map((d) => {
            const active = String(degreeFilter) === String(d.id);
            const count = lessonCountByDegree[String(d.id)] || 0;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => selectDegreeTab(String(d.id))}
                className={`px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition-all inline-flex items-center gap-1.5 ${
                  active
                    ? "bg-primary text-primary-foreground border-primary shadow-xs"
                    : "bg-background hover:bg-muted/60"
                }`}
              >
                <span>{d.name}</span>
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                    active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Step 2: Confidential Groups Sub-bar when a degree is selected */}
        {degreeFilter && (
          <div className="pt-3 border-t space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-amber-500" />
                2. Groupes internes de {degreesById[String(degreeFilter)]} (confidentiels Admin)
              </span>

              <div className="flex flex-wrap items-center gap-2">
                {groupsForSelectedDegree.length === 0 && (
                  <button
                    type="button"
                    onClick={handleQuickCreateG1G2}
                    disabled={creatingGroup}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Créer Groupe 1 & Groupe 2
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowNewGroupBox((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium hover:bg-muted/60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nouveau groupe
                </button>
              </div>
            </div>

            {showNewGroupBox && (
              <form
                onSubmit={handleCreateCustomGroup}
                className="flex flex-wrap items-center gap-2 bg-muted/30 p-2.5 rounded-xl border"
              >
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder="Nom du groupe (ex: Groupe 1, Groupe 2, TP A...)"
                  className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg border bg-background text-sm"
                  required
                />
                <button
                  type="submit"
                  disabled={creatingGroup}
                  className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90"
                >
                  Créer
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewGroupBox(false)}
                  className="px-2.5 py-1.5 rounded-lg border text-xs hover:bg-muted"
                >
                  Annuler
                </button>
              </form>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => selectGroupTab("")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  groupFilter === ""
                    ? "bg-foreground text-background border-foreground"
                    : "bg-background hover:bg-muted/60"
                }`}
              >
                Vue complète (commun + groupes)
              </button>
              <button
                type="button"
                onClick={() => selectGroupTab("none")}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  groupFilter === "none"
                    ? "bg-foreground text-background border-foreground"
                    : "bg-background hover:bg-muted/60"
                }`}
              >
                Cours communs uniquement
              </button>

              {groupsForSelectedDegree.map((g) => {
                const active = String(groupFilter) === String(g.id);
                const memberCount = g.students?.length ?? 0;
                return (
                  <div key={g.id} className="inline-flex items-center rounded-lg border overflow-hidden">
                    <button
                      type="button"
                      onClick={() => selectGroupTab(String(g.id))}
                      className={`px-3 py-1.5 text-xs font-medium transition-colors flex items-center gap-1.5 ${
                        active
                          ? "bg-indigo-600 text-white"
                          : "bg-background hover:bg-muted/60"
                      }`}
                    >
                      <span>{g.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                          active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {memberCount} élève{memberCount > 1 ? "s" : ""}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openMembersDrawer(g.id)}
                      title={`Affecter / gérer les membres de ${g.name}`}
                      className={`px-2 py-1.5 text-xs border-l transition-colors flex items-center gap-1 ${
                        active
                          ? "bg-indigo-700 text-white hover:bg-indigo-800 border-indigo-500"
                          : "bg-muted/40 hover:bg-muted text-foreground"
                      }`}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Membres</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {err && (
        <div className="whitespace-pre-line rounded-xl border border-red-300/60 bg-red-500/10 text-red-700 dark:text-red-300 px-4 py-3 text-sm">
          {err}
        </div>
      )}

      {/* Main 2-column workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Quick Add/Edit Form */}
        <div className="xl:col-span-4 print:hidden">
          <form
            onSubmit={onSubmit}
            className="rounded-2xl border bg-card p-4 sm:p-5 space-y-4 shadow-xs xl:sticky xl:top-4"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b">
              <div>
                <h2 className="text-base font-semibold">
                  {editingId ? "Modifier la séance" : "Nouvelle séance"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Astuce : cliquez sur un créneau libre dans la grille pour pré-remplir le jour et l&apos;heure.
                </p>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(blank);
                  }}
                  className="text-xs px-2.5 py-1 rounded-lg border hover:bg-muted"
                >
                  Annuler
                </button>
              )}
            </div>

            {/* Target: Degree & Group */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <LabeledSelect
                label="Niveau / Classe"
                value={form.degree_id}
                onChange={(v) => setForm((f) => ({ ...f, degree_id: v, group_id: "" }))}
                options={[{ value: "", label: "— choisir —" }, ...degrees.map(asOption)]}
                required
              />
              <LabeledSelect
                label="Groupe cible"
                value={form.group_id}
                onChange={(v) => setForm((f) => ({ ...f, group_id: v }))}
                options={[
                  { value: "", label: "Niveau entier (commun)" },
                  ...formGroupsForDegree.map((g) => ({
                    value: String(g.id),
                    label: `${g.name} (${g.students?.length ?? 0} él.)`,
                  })),
                ]}
              />
            </div>

            {/* Subject & Teacher */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <LabeledSelect
                label="Matière"
                value={form.subject_id}
                onChange={(v) => setForm((f) => ({ ...f, subject_id: v }))}
                options={[{ value: "", label: "— choisir —" }, ...subjects.map(asOption)]}
                required
              />
              <LabeledSelect
                label="Enseignant"
                value={form.teacher_id}
                onChange={(v) => {
                  const chosen = teachers.find((t) => String(t.id) === String(v));
                  setForm((f) => ({
                    ...f,
                    teacher_id: v,
                    subject_id:
                      chosen?.subject_id && !f.subject_id
                        ? String(chosen.subject_id)
                        : f.subject_id,
                  }));
                }}
                options={[
                  { value: "", label: "— choisir —" },
                  ...sortedTeachers.map((t) => ({
                    value: String(t.id),
                    label: t.subject_name ? `${t.name} (${t.subject_name})` : t.name,
                  })),
                ]}
                required
              />
            </div>

            {/* Quick Day Picker */}
            <div>
              <div className="text-[11px] font-medium text-muted-foreground mb-1.5">
                Jour de la semaine *
              </div>
              <div className="grid grid-cols-7 gap-1">
                {DAYS.map((d) => {
                  const active = String(form.day_of_week) === String(d.val);
                  return (
                    <button
                      key={d.val}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, day_of_week: String(d.val) }))}
                      className={`py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        active
                          ? "bg-primary text-primary-foreground border-primary shadow-xs"
                          : "bg-background hover:bg-muted/60 text-muted-foreground"
                      }`}
                    >
                      {d.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Time Presets */}
            <div>
              <div className="text-[11px] font-medium text-muted-foreground mb-1.5 flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Créneaux rapides (1 clic)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {TIME_PRESETS.map((p) => {
                  const active =
                    form.start_time === p.start && form.end_time === p.end;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({ ...f, start_time: p.start, end_time: p.end, period: "" }))
                      }
                      className={`px-2 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        active
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-muted/30 hover:bg-muted text-foreground/80"
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Manual Start / End */}
            <div className="grid grid-cols-2 gap-3">
              <LabeledInput
                label="Heure début *"
                type="time"
                value={form.start_time}
                onChange={(v) => setForm((f) => ({ ...f, start_time: v }))}
              />
              <LabeledInput
                label="Heure fin *"
                type="time"
                value={form.end_time}
                onChange={(v) => setForm((f) => ({ ...f, end_time: v }))}
              />
            </div>

            {/* Room & Optional Title */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <LabeledSelect
                label="Salle"
                value={form.room_id}
                onChange={(v) => setForm((f) => ({ ...f, room_id: v }))}
                options={[{ value: "", label: "— aucune —" }, ...rooms.map(asOption)]}
              />
              <LabeledInput
                label="Titre / Note (facultatif)"
                value={form.title}
                onChange={(v) => setForm((f) => ({ ...f, title: v }))}
                placeholder="Ex: TP, Soutien, Contrôle…"
              />
            </div>

            {/* Recurrence switch */}
            <div className="rounded-xl border bg-muted/25 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <Repeat className="h-3.5 w-3.5 text-primary" />
                Portée de la séance
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, is_recurring: true }))}
                  className={`px-2.5 py-2 rounded-lg text-xs font-medium border text-left transition-all ${
                    form.is_recurring
                      ? "bg-emerald-600/15 border-emerald-500 text-emerald-700 dark:text-emerald-300"
                      : "bg-background hover:bg-muted/60 text-muted-foreground"
                  }`}
                >
                  <div className="font-semibold">Emploi fixe</div>
                  <div className="text-[10px] opacity-80">Chaque semaine</div>
                </button>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, is_recurring: false }))}
                  className={`px-2.5 py-2 rounded-lg text-xs font-medium border text-left transition-all ${
                    !form.is_recurring
                      ? "bg-indigo-600/15 border-indigo-500 text-indigo-700 dark:text-indigo-300"
                      : "bg-background hover:bg-muted/60 text-muted-foreground"
                  }`}
                >
                  <div className="font-semibold">Cette semaine</div>
                  <div className="text-[10px] opacity-80">Semaine du {mondayIso}</div>
                </button>
              </div>
            </div>

            {/* Live Conflict Warnings */}
            {conflicts.length > 0 && (
              <div className="rounded-xl border border-amber-400/60 bg-amber-500/10 p-3 space-y-1 text-xs text-amber-800 dark:text-amber-300">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  Conflit détecté sur ce créneau :
                </div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {conflicts.map((c, idx) => (
                    <li key={idx}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-90 disabled:opacity-50 transition flex items-center justify-center gap-2"
            >
              {editingId ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {saving
                ? "Enregistrement…"
                : editingId
                ? "Enregistrer les modifications"
                : "Ajouter la séance"}
            </button>
          </form>
        </div>

        {/* Right: Filters + Weekly Grid / List */}
        <div className="xl:col-span-8 space-y-4">
          {/* Secondary Filters & View Switch */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-card p-3 print:hidden">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border bg-background text-xs sm:text-sm"
              >
                <option value="">Toutes les matières</option>
                {subjects.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name}
                  </option>
                ))}
              </select>

              <select
                value={teacherFilter}
                onChange={(e) => setTeacherFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border bg-background text-xs sm:text-sm"
              >
                <option value="">Tous les enseignants</option>
                {teachers.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.name}
                  </option>
                ))}
              </select>

              {(subjectFilter || teacherFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setSubjectFilter("");
                    setTeacherFilter("");
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground underline"
                >
                  Réinitialiser
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground font-medium">
                {filtered.length} séance{filtered.length > 1 ? "s" : ""}
              </span>
              <div className="inline-flex rounded-lg border overflow-hidden bg-background">
                <button
                  type="button"
                  onClick={() => setViewMode("grid")}
                  className={`px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1 ${
                    viewMode === "grid"
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted/60"
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  Grille
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("list")}
                  className={`px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1 border-l ${
                    viewMode === "list"
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted/60"
                  }`}
                >
                  <List className="h-3.5 w-3.5" />
                  Liste
                </button>
              </div>
            </div>
          </div>

          {viewMode === "grid" ? (
            <WeekGrid
              monday={monday}
              byDay={byDay}
              minM={minM}
              maxM={maxM}
              range={range}
              onEdit={onEdit}
              onClone={onClone}
              onDelete={onDelete}
              onCellClick={handleCellClick}
              degreesById={degreesById}
              groupsById={groupsById}
            />
          ) : (
            <TableList
              rows={filtered}
              onEdit={onEdit}
              onClone={onClone}
              onDelete={onDelete}
              degreesById={degreesById}
              groupsById={groupsById}
            />
          )}
        </div>
      </div>

      {/* Slide-over Modal: Assign / Remove Members of Selected Group */}
      {activeDrawerGroup && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end"
          onClick={() => setMembersDrawerGroupId(null)}
        >
          <div
            className="w-full max-w-md bg-background h-full shadow-2xl border-l flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b flex items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Users className="h-4 w-4 text-indigo-600" />
                  Membres — {activeDrawerGroup.name}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {degreesById[String(activeDrawerGroup.degree_id)]} •{" "}
                  {activeDrawerGroup.students?.length ?? 0} élève(s) affecté(s)
                  {activeDrawerGroup.max_capacity
                    ? ` (max ${activeDrawerGroup.max_capacity})`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMembersDrawerGroupId(null)}
                className="p-1.5 rounded-lg hover:bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-3 border-b">
              <div className="relative">
                <Search className="h-4 w-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Rechercher un élève du niveau…"
                  className="w-full pl-9 pr-3 py-2 rounded-lg border bg-background text-sm"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {loadingStudents ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  Chargement des élèves…
                </div>
              ) : filteredDrawerStudents.length === 0 ? (
                <div className="text-center py-8 text-sm text-muted-foreground">
                  Aucun élève trouvé dans ce niveau.
                </div>
              ) : (
                filteredDrawerStudents.map((st) => {
                  const inThisGroup = activeDrawerMemberIds.has(Number(st.id));
                  const otherGroup = groups.find(
                    (g) =>
                      String(g.id) !== String(activeDrawerGroup.id) &&
                      String(g.degree_id) === String(activeDrawerGroup.degree_id) &&
                      (g.students ?? []).some((m) => Number(m.id) === Number(st.id))
                  );
                  const busy = busyStudentId === st.id;

                  return (
                    <div
                      key={st.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 transition-colors ${
                        inThisGroup
                          ? "bg-indigo-500/10 border-indigo-400/50"
                          : "bg-card hover:bg-muted/40"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">
                          {fullName(st)}
                        </div>
                        <div className="text-[11px] text-muted-foreground truncate">
                          {inThisGroup
                            ? `Dans ${activeDrawerGroup.name}`
                            : otherGroup
                            ? `Actuellement dans ${otherGroup.name}`
                            : "Sans groupe"}
                        </div>
                      </div>

                      {inThisGroup ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleUnassignStudent(activeDrawerGroup.id, st.id)}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-300/60 text-red-600 dark:text-red-400 text-xs font-medium hover:bg-red-500/10 disabled:opacity-50"
                        >
                          <UserMinus className="h-3.5 w-3.5" />
                          Retirer
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAssignStudent(activeDrawerGroup.id, st.id)}
                          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700 disabled:opacity-50"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          {otherGroup ? "Déplacer ici" : "Affecter"}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ────────────────────────── Small Form Controls ────────────────────────── */
function LabeledSelect({ label, value, onChange, options, required }) {
  return (
    <label className="block">
      <div className="text-[11px] font-medium text-muted-foreground mb-1">
        {label}
        {required ? " *" : ""}
      </div>
      <select
        className="w-full px-3 py-2 rounded-lg border bg-background text-sm"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function LabeledInput({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <label className="block">
      <div className="text-[11px] font-medium text-muted-foreground mb-1">{label}</div>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border bg-background text-sm"
        placeholder={placeholder}
      />
    </label>
  );
}

/* ────────────────────────── Interactive Weekly Grid ────────────────────────── */
function WeekGrid({
  monday,
  byDay,
  minM,
  maxM,
  range,
  onEdit,
  onClone,
  onDelete,
  onCellClick,
  degreesById,
  groupsById,
}) {
  const hourMarks = useMemo(() => {
    const arr = [];
    for (let m = minM; m <= maxM; m += 60) arr.push({ h: Math.floor(m / 60), m });
    return arr;
  }, [minM, maxM]);

  const halfHourMarks = useMemo(() => {
    const arr = [];
    for (let m = minM + 30; m < maxM; m += 60) arr.push(m);
    return arr;
  }, [minM, maxM]);

  const pxPerMin = 1.05;
  const gridHeight = Math.max(460, Math.round(range * pxPerMin));

  return (
    <div className="rounded-2xl border bg-card overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <div className="min-w-[880px]">
          {/* Header Row */}
          <div className="grid grid-cols-8 bg-muted/50 border-b text-xs sm:text-sm sticky top-0 z-20">
            <div className="px-2 py-2.5 text-muted-foreground font-medium sticky left-0 bg-muted/80 backdrop-blur-xs z-30">
              Heure
            </div>
            {DAYS.map((d, idx) => {
              const date = addDays(monday, idx);
              const isToday = isSameDayIndex(new Date(), d.val) && sameMonday(new Date(), monday);
              return (
                <div
                  key={d.val}
                  className={`px-2 py-2 border-l ${
                    isToday ? "bg-primary/10 text-primary font-semibold" : "font-medium"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span>{d.full}</span>
                    {isToday && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground">
                        Auj.
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-muted-foreground font-normal">
                    {date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Body Grid */}
          <div className="grid grid-cols-8">
            {/* Hour rail */}
            <div
              className="relative border-r bg-background sticky left-0 z-10"
              style={{ height: `${gridHeight}px` }}
            >
              {hourMarks.map(({ h, m }) => {
                const pct = ((m - minM) / range) * 100;
                return (
                  <div
                    key={m}
                    className="absolute left-0 right-0"
                    style={{ top: `${pct}%`, transform: "translateY(-50%)" }}
                  >
                    <div className="text-[11px] text-muted-foreground px-2 font-medium">
                      {PAD(h)}:00
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Day columns */}
            {DAYS.map((d) => {
              const items = byDay.get(d.val) ?? [];
              const [lanes, laneCount] = buildLanes(items);
              return (
                <div
                  key={d.val}
                  className="relative border-l bg-background/40"
                  style={{ height: `${gridHeight}px` }}
                >
                  {/* Clickable hour slots */}
                  {hourMarks.map(({ h, m }) => {
                    if (m >= maxM) return null;
                    const topPct = ((m - minM) / range) * 100;
                    const heightPct = (Math.min(60, maxM - m) / range) * 100;
                    return (
                      <button
                        key={`slot-${m}`}
                        type="button"
                        onClick={() => onCellClick(d.val, h)}
                        title={`Ajouter une séance ${d.full} à ${PAD(h)}:00`}
                        className="absolute left-0 right-0 border-t border-border/50 hover:bg-primary/5 transition-colors text-left"
                        style={{ top: `${topPct}%`, height: `${heightPct}%` }}
                      />
                    );
                  })}

                  {halfHourMarks.map((m) => {
                    const pct = ((m - minM) / range) * 100;
                    return (
                      <div
                        key={`hh-${m}`}
                        className="absolute left-0 right-0 h-px bg-border/25 pointer-events-none"
                        style={{ top: `${pct}%` }}
                      />
                    );
                  })}

                  {/* Lessons */}
                  {lanes.map((lane, laneIndex) =>
                    lane.map(({ l, s, e }, i) => {
                      const s2 = Math.max(minM, Math.min(e, Math.max(s, minM)));
                      const e2 = Math.min(maxM, Math.max(s2, Math.min(e, maxM)));
                      if (e2 <= minM || s2 >= maxM) return null;

                      const topPct = ((s2 - minM) / range) * 100;
                      const heightPct = Math.max(((e2 - s2) / range) * 100, 4.5);
                      const widthPct = 100 / laneCount;
                      const leftPct = laneIndex * widthPct;

                      const solid = subjectSolid(l);
                      const subj = l?.subject?.name ?? l?.subject_name ?? "Matière";
                      const degree =
                        l?.degree?.name ??
                        degreesById[String(l?.degree_id)] ??
                        "Niveau";
                      const grpName =
                        l?.group?.name ?? groupsById[String(l?.group_id)]?.name ?? "";
                      const teacher = l?.teacher ? fullName(l.teacher) : "";
                      const room = roomName(l);
                      const sText = minsToTime(s2);
                      const eText = minsToTime(e2);

                      return (
                        <div
                          key={`${l.id ?? `${d.val}-${i}`}`}
                          className="absolute rounded-xl text-[11px] overflow-hidden group shadow-sm hover:shadow-md hover:z-20 transition-all border border-white/20"
                          style={{
                            top: `${topPct}%`,
                            height: `${heightPct}%`,
                            left: `calc(${leftPct}% + 3px)`,
                            width: `calc(${widthPct}% - 6px)`,
                            backgroundColor: solid,
                            color: "#fff",
                          }}
                        >
                          <div className="px-2 pt-1.5 font-bold leading-tight truncate flex items-center gap-1">
                            <span className="truncate">{subj}</span>
                            {!l.week_start && (
                              <span
                                title="Séance fixe (chaque semaine)"
                                className="text-[9px] px-1 py-0.2 rounded bg-white/20 shrink-0"
                              >
                                Fixe
                              </span>
                            )}
                          </div>
                          <div className="px-2 text-[10px] opacity-95 font-medium">
                            {sText}–{eText}
                          </div>
                          <div className="px-2 text-[10px] opacity-90 truncate">
                            {degree}
                            {grpName ? ` • ${grpName}` : " • Commun"}
                          </div>
                          {(teacher || room) && (
                            <div className="px-2 pb-1 text-[10px] opacity-85 truncate">
                              {[teacher, room].filter(Boolean).join(" • ")}
                            </div>
                          )}

                          {/* Quick hover actions */}
                          <div className="absolute top-1 right-1 hidden group-hover:flex gap-1 print:hidden">
                            <button
                              type="button"
                              title="Modifier"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onEdit(l);
                              }}
                              className="p-1 rounded-md bg-black/35 hover:bg-black/55 text-white"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="Dupliquer cette séance"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onClone(l);
                              }}
                              className="p-1 rounded-md bg-black/35 hover:bg-black/55 text-white"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              title="Supprimer"
                              onClick={(ev) => {
                                ev.stopPropagation();
                                onDelete(l);
                              }}
                              className="p-1 rounded-md bg-red-600/80 hover:bg-red-600 text-white"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function buildLanes(items) {
  const timed = [];
  for (const l of items) {
    const mins = resolveStartEndMins(l);
    if (!mins) continue;
    timed.push({ l, s: mins[0], e: mins[1] });
  }
  timed.sort((a, b) => a.s - b.s || a.e - b.e);
  const lanes = [];
  for (const it of timed) {
    let placed = false;
    for (const lane of lanes) {
      const last = lane[lane.length - 1];
      if (!last || it.s >= last.e) {
        lane.push(it);
        placed = true;
        break;
      }
    }
    if (!placed) lanes.push([it]);
  }
  return [lanes, Math.max(1, lanes.length)];
}

/* ────────────────────────── Table List View ────────────────────────── */
function TableList({ rows, onEdit, onClone, onDelete, degreesById, groupsById }) {
  if (!rows?.length) {
    return (
      <div className="rounded-2xl border bg-card p-8 text-center text-sm text-muted-foreground">
        Aucune séance ne correspond aux filtres actuels.
      </div>
    );
  }
  return (
    <div className="rounded-2xl border bg-card overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/50 text-foreground/80 border-b">
            <tr>
              <Th>Jour</Th>
              <Th>Heure</Th>
              <Th>Niveau</Th>
              <Th>Groupe</Th>
              <Th>Matière</Th>
              <Th>Enseignant</Th>
              <Th>Salle</Th>
              <Th>Type</Th>
              <Th>Actions</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => {
              const day = DAYS.find((d) => d.val === normalizeDow(l?.day_of_week))?.full ?? "-";
              const degree = l?.degree?.name ?? degreesById[String(l?.degree_id)] ?? "-";
              const grpName = l?.group?.name ?? groupsById[String(l?.group_id)]?.name ?? "";
              const subject = l?.subject?.name ?? "-";
              const teacher = l?.teacher ? fullName(l.teacher) : "-";
              const room = roomName(l) || "-";
              const mins = resolveStartEndMins(l);
              const hr = mins ? `${minsToTime(mins[0])}–${minsToTime(mins[1])}` : "-";

              return (
                <tr key={l.id} className="border-t hover:bg-muted/30">
                  <Td className="font-medium">{day}</Td>
                  <Td className="font-mono text-xs">{hr}</Td>
                  <Td>{degree}</Td>
                  <Td>
                    {grpName ? (
                      <span className="inline-flex items-center rounded-md bg-indigo-500/15 px-2 py-0.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                        {grpName}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Niveau entier</span>
                    )}
                  </Td>
                  <Td>
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subjectSolid(l) }}
                      />
                      {subject}
                    </span>
                  </Td>
                  <Td>{teacher}</Td>
                  <Td>{room}</Td>
                  <Td>
                    {!l.week_start ? (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-medium">
                        Fixe
                      </span>
                    ) : (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                        Semaine
                      </span>
                    )}
                  </Td>
                  <Td>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEdit(l)}
                        className="p-1.5 rounded-lg border hover:bg-muted"
                        title="Modifier"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onClone(l)}
                        className="p-1.5 rounded-lg border hover:bg-muted"
                        title="Dupliquer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(l)}
                        className="p-1.5 rounded-lg border border-red-300/60 text-red-600 hover:bg-red-500/10"
                        title="Supprimer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const Th = ({ children }) => (
  <th className="text-left px-3 py-2.5 whitespace-nowrap text-xs font-semibold uppercase tracking-wide">
    {children}
  </th>
);

const Td = ({ children, className = "" }) => (
  <td className={`px-3 py-2.5 whitespace-nowrap ${className}`}>{children}</td>
);
