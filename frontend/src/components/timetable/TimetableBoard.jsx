// src/components/timetable/TimetableBoard.jsx
import { useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  GraduationCap,
  List,
  MapPin,
  Printer,
  Repeat,
  Sparkles,
  User,
  Users,
  X,
} from "lucide-react";
import subjectColors from "../../config/subjectColors";

/* ───────────────────────────── Constants & Helpers ───────────────────────────── */
export const DAYS = [
  { label: "Lun", full: "Lundi", val: 1 },
  { label: "Mar", full: "Mardi", val: 2 },
  { label: "Mer", full: "Mercredi", val: 3 },
  { label: "Jeu", full: "Jeudi", val: 4 },
  { label: "Ven", full: "Vendredi", val: 5 },
  { label: "Sam", full: "Samedi", val: 6 },
  { label: "Dim", full: "Dimanche", val: 7 },
];

const PAD = (n) => String(n).padStart(2, "0");

export function startOfWeekMonday(base = new Date()) {
  const d = new Date(base);
  const js = d.getDay();
  const delta = js === 0 ? -6 : 1 - js;
  d.setDate(d.getDate() + delta);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function toIsoDate(d) {
  return `${d.getFullYear()}-${PAD(d.getMonth() + 1)}-${PAD(d.getDate())}`;
}

function sameMonday(a, b) {
  return startOfWeekMonday(a).getTime() === startOfWeekMonday(b).getTime();
}

function isSameDayIndex(date, dow1to7) {
  const js = date.getDay();
  return (js === 0 ? 7 : js) === dow1to7;
}

function normalizeDow(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  if (n === 0) return 7;
  if (n < 0) return null;
  if (n > 7) return n % 7 || 7;
  return n;
}

function parseTimeLike(v) {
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
}

function toMins(hhmm) {
  const s = parseTimeLike(hhmm);
  if (!s) return null;
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}

function minsToTime(m) {
  return `${PAD(Math.floor(m / 60))}:${PAD(m % 60)}`;
}

function resolveStartEndMins(l) {
  const s = toMins(l?.start ?? l?.start_time ?? l?.from ?? l?.hour_from);
  const e = toMins(l?.end ?? l?.end_time ?? l?.to ?? l?.hour_to);
  if (s != null && e != null && e > s) return [s, e];
  if (l?.period) {
    const idx = parseInt(String(l.period), 10);
    if (Number.isFinite(idx) && idx >= 1) {
      const start = 9 * 60 + (idx - 1) * 90;
      return [start, start + 90];
    }
  }
  return null;
}

function hashInt(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function colorForKey(key, useSubjectMap = true) {
  const k = String(key ?? "default");
  if (useSubjectMap && subjectColors[k]) return subjectColors[k];
  const hue = (hashInt(k) * 137.508) % 360;
  return `hsl(${hue} 66% 42%)`;
}

function teacherFullName(l) {
  if (!l?.teacher) return l?.teacher_name || "";
  return `${l.teacher.firstname ?? ""} ${l.teacher.lastname ?? ""}`.trim();
}

function roomLabel(l) {
  return l?.room?.name ?? (typeof l?.room === "string" ? l.room : "") ?? "";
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

function formatTotalHours(totalMins) {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  if (h === 0 && m === 0) return "0h";
  return m > 0 ? `${h}h ${PAD(m)}` : `${h}h`;
}

function downloadIcs(lessons, monday, filename, mode) {
  const toIcsDate = (d) =>
    `${d.getUTCFullYear()}${PAD(d.getUTCMonth() + 1)}${PAD(d.getUTCDate())}T${PAD(
      d.getUTCHours()
    )}${PAD(d.getUTCMinutes())}00Z`;

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Takwa Etablissement//Emploi du temps//FR",
  ];

  for (const l of lessons) {
    const dow = normalizeDow(l.day_of_week);
    const mins = resolveStartEndMins(l);
    if (!dow || !mins) continue;
    const date = addDays(monday, dow - 1);
    const start = new Date(date);
    const end = new Date(date);
    start.setHours(Math.floor(mins[0] / 60), mins[0] % 60, 0, 0);
    end.setHours(Math.floor(mins[1] / 60), mins[1] % 60, 0, 0);

    const subj = l?.subject?.name ?? "Cours";
    const deg = l?.degree?.name ?? "";
    const grp = mode === "teacher" ? l?.group?.name ?? "" : "";
    const teacher = teacherFullName(l);
    const room = roomLabel(l);

    const summary =
      mode === "teacher"
        ? `${deg}${grp ? ` (${grp})` : ""} — ${subj}`
        : subj;
    const descParts = [];
    if (deg) descParts.push(`Niveau : ${deg}`);
    if (grp) descParts.push(`Groupe : ${grp}`);
    if (teacher && mode !== "teacher") descParts.push(`Enseignant : ${teacher}`);
    if (l?.title) descParts.push(`Note : ${l.title}`);

    lines.push(
      "BEGIN:VEVENT",
      `UID:${l.id ?? Math.random().toString(36).slice(2)}@takwa`,
      `DTSTAMP:${toIcsDate(new Date())}`,
      `DTSTART:${toIcsDate(start)}`,
      `DTEND:${toIcsDate(end)}`,
      `SUMMARY:${summary}`,
      room ? `LOCATION:${room}` : "",
      descParts.length ? `DESCRIPTION:${descParts.join("\\n")}` : "",
      "END:VEVENT"
    );
  }

  lines.push("END:VCALENDAR");
  const blob = new Blob([lines.filter(Boolean).join("\r\n")], {
    type: "text/calendar;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ───────────────────────────── Component ───────────────────────────── */
export default function TimetableBoard({
  mode = "student", // 'teacher' | 'student' | 'parent'
  title,
  subtitle,
  lessons = [],
  loading = false,
  error = "",
  weekOffset = 0,
  onWeekOffsetChange,
  headerExtra = null,
  icsFilename = "emploi-du-temps.ics",
}) {
  const [view, setView] = useState(() =>
    typeof window !== "undefined" && window.innerWidth < 768 ? "agenda" : "grid"
  );
  const [degreeFilter, setDegreeFilter] = useState("");
  const [groupFilter, setGroupFilter] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [selectedLesson, setSelectedLesson] = useState(null);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 640) setView("agenda");
    };
    window.addEventListener("resize", onResize, { passive: true });
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const monday = useMemo(
    () => startOfWeekMonday(addDays(new Date(), weekOffset * 7)),
    [weekOffset]
  );

  // Filter options derived from loaded lessons
  const degreeOptions = useMemo(() => {
    const map = new Map();
    for (const l of lessons) {
      const id = l?.degree?.id ?? l?.degree_id;
      const name = l?.degree?.name ?? (id ? `Niveau #${id}` : null);
      if (id && name) map.set(String(id), name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [lessons]);

  const groupOptions = useMemo(() => {
    if (mode !== "teacher") return [];
    const map = new Map();
    for (const l of lessons) {
      if (degreeFilter && String(l?.degree?.id ?? l?.degree_id) !== String(degreeFilter)) {
        continue;
      }
      if (l?.group?.id && l?.group?.name) {
        map.set(String(l.group.id), l.group.name);
      }
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [lessons, degreeFilter, mode]);

  const subjectOptions = useMemo(() => {
    const map = new Map();
    for (const l of lessons) {
      const id = l?.subject?.id ?? l?.subject_id;
      const name = l?.subject?.name ?? "Matière";
      if (id != null) map.set(String(id), name);
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }));
  }, [lessons]);

  // Visible lessons for the selected week + filters
  const filteredLessons = useMemo(() => {
    return (lessons ?? []).filter((l) => {
      if (l.week_start) {
        const ws = new Date(`${l.week_start}T00:00:00`);
        if (Number.isNaN(ws.getTime()) || !sameMonday(ws, monday)) return false;
      }
      if (mode === "teacher") {
        if (degreeFilter && String(l?.degree?.id ?? l?.degree_id) !== String(degreeFilter)) {
          return false;
        }
        if (groupFilter === "none" && (l?.group?.id ?? l?.group_id)) return false;
        if (
          groupFilter &&
          groupFilter !== "none" &&
          String(l?.group?.id ?? l?.group_id ?? "") !== String(groupFilter)
        ) {
          return false;
        }
      } else {
        if (subjectFilter && String(l?.subject?.id ?? l?.subject_id) !== String(subjectFilter)) {
          return false;
        }
      }
      return true;
    });
  }, [lessons, monday, mode, degreeFilter, groupFilter, subjectFilter]);

  // Group by day
  const byDay = useMemo(() => {
    const m = new Map(DAYS.map((d) => [d.val, []]));
    for (const l of filteredLessons) {
      const dow = normalizeDow(l?.day_of_week);
      if (!dow) continue;
      m.get(dow)?.push(l);
    }
    for (const [k, arr] of m) {
      arr.sort((a, b) => (resolveStartEndMins(a)?.[0] ?? 0) - (resolveStartEndMins(b)?.[0] ?? 0));
      m.set(k, arr);
    }
    return m;
  }, [filteredLessons]);

  // Weekly KPIs
  const stats = useMemo(() => {
    let totalMins = 0;
    const uniqueGroupsOrSubjects = new Set();
    for (const l of filteredLessons) {
      const mins = resolveStartEndMins(l);
      if (mins) totalMins += mins[1] - mins[0];
      if (mode === "teacher") {
        const dName = l?.degree?.name ?? String(l?.degree_id ?? "");
        const gName = l?.group?.name ?? "Classe entière";
        uniqueGroupsOrSubjects.add(`${dName}|${gName}`);
      } else {
        uniqueGroupsOrSubjects.add(l?.subject?.name ?? String(l?.subject_id ?? ""));
      }
    }

    // Find current or next upcoming lesson
    const now = new Date();
    const nowDow = now.getDay() === 0 ? 7 : now.getDay();
    const nowMins = now.getHours() * 60 + now.getMinutes();

    let liveLesson = null;
    let nextLesson = null;
    let bestDelta = Infinity;

    for (const l of filteredLessons) {
      const dow = normalizeDow(l?.day_of_week);
      const mins = resolveStartEndMins(l);
      if (!dow || !mins) continue;
      if (weekOffset === 0 && dow === nowDow && nowMins >= mins[0] && nowMins < mins[1]) {
        liveLesson = { l, mins, dow };
        break;
      }
      const dayDelta = (dow - nowDow + 7) % 7;
      const delta = dayDelta * 1440 + (mins[0] - nowMins);
      if (delta > 0 && delta < bestDelta) {
        bestDelta = delta;
        nextLesson = { l, mins, dow };
      }
    }

    const detectedDegree = lessons[0]?.degree?.name || "";

    return {
      count: filteredLessons.length,
      totalHours: formatTotalHours(totalMins),
      contextCount: uniqueGroupsOrSubjects.size,
      detectedDegree,
      liveLesson,
      nextLesson,
    };
  }, [filteredLessons, lessons, mode, weekOffset]);

  // Grid hour bounds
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
      max = 17 * 60;
    }
    min = Math.max(7 * 60, Math.floor((min - 30) / 30) * 30);
    max = Math.min(22 * 60, Math.ceil((max + 30) / 30) * 30);
    if (max - min < 120) max = min + 120;
    return { minM: min, maxM: max };
  }, [byDay]);
  const range = maxM - minM;

  // Color picker per mode
  const getLessonColor = (l) => {
    if (mode === "teacher") {
      const key = `${l?.degree?.id ?? l?.degree_id ?? "deg"}-${l?.group?.id ?? "all"}`;
      return colorForKey(key, false);
    }
    const key = l?.subject?.id ?? l?.subject_id ?? l?.subject?.name ?? "subj";
    return colorForKey(key, true);
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1440px] mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CalendarDays className="h-6 w-6 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
            {mode !== "teacher" && stats.detectedDegree && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-3 py-0.5 text-xs font-semibold">
                <GraduationCap className="h-3.5 w-3.5" />
                {stats.detectedDegree}
              </span>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-0.5">
            {subtitle || (
              <>
                Semaine du{" "}
                <strong className="text-foreground">
                  {monday.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
                </strong>{" "}
                au{" "}
                <strong className="text-foreground">
                  {addDays(monday, 6).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
                </strong>
              </>
            )}
          </p>
        </div>

        {/* Always-visible toolbar */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="inline-flex rounded-xl border bg-card overflow-hidden">
            <button
              type="button"
              onClick={() => onWeekOffsetChange?.(weekOffset - 1)}
              className="px-2.5 py-1.5 hover:bg-muted/60"
              aria-label="Semaine précédente"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onWeekOffsetChange?.(0)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium border-x hover:bg-muted/60 ${
                weekOffset === 0 ? "text-primary font-semibold" : ""
              }`}
            >
              Cette semaine
            </button>
            <button
              type="button"
              onClick={() => onWeekOffsetChange?.(weekOffset + 1)}
              className="px-2.5 py-1.5 hover:bg-muted/60"
              aria-label="Semaine suivante"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="inline-flex rounded-xl border bg-card overflow-hidden">
            <button
              type="button"
              onClick={() => setView("grid")}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 ${
                view === "grid"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-muted/60"
              }`}
            >
              <Calendar className="h-3.5 w-3.5" />
              Grille
            </button>
            <button
              type="button"
              onClick={() => setView("agenda")}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 border-l ${
                view === "agenda"
                  ? "bg-primary text-primary-foreground"
                  : "hover:bg-muted/60"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Agenda
            </button>
          </div>

          <button
            type="button"
            disabled={!filteredLessons.length}
            onClick={() => downloadIcs(filteredLessons, monday, icsFilename, mode)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border bg-card text-xs sm:text-sm hover:bg-muted/60 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            .ics
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border bg-card text-xs sm:text-sm hover:bg-muted/60"
          >
            <Printer className="h-3.5 w-3.5" />
            Imprimer
          </button>
        </div>
      </div>

      {/* Extra slot (e.g. Parent child selector pills) */}
      {headerExtra}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 print:hidden">
        {/* Live or Next Lesson */}
        <div className="sm:col-span-2 rounded-2xl border bg-gradient-to-br from-primary/10 via-card to-card p-4 flex items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            {stats.liveLesson ? (
              <>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  En cours maintenant
                </span>
                <div className="text-base font-bold truncate">
                  {mode === "teacher"
                    ? `${stats.liveLesson.l.degree?.name ?? "Classe"}${
                        stats.liveLesson.l.group?.name
                          ? ` • ${stats.liveLesson.l.group.name}`
                          : ""
                      } — ${stats.liveLesson.l.subject?.name ?? "Cours"}`
                    : stats.liveLesson.l.subject?.name ?? "Cours"}
                </div>
                <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                  <span>
                    {minsToTime(stats.liveLesson.mins[0])}–{minsToTime(stats.liveLesson.mins[1])}
                  </span>
                  {roomLabel(stats.liveLesson.l) && (
                    <span>• {roomLabel(stats.liveLesson.l)}</span>
                  )}
                  {mode !== "teacher" && teacherFullName(stats.liveLesson.l) && (
                    <span>• {teacherFullName(stats.liveLesson.l)}</span>
                  )}
                </div>
              </>
            ) : stats.nextLesson ? (
              <>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  Prochain cours
                </span>
                <div className="text-base font-bold truncate">
                  {mode === "teacher"
                    ? `${stats.nextLesson.l.degree?.name ?? "Classe"}${
                        stats.nextLesson.l.group?.name
                          ? ` • ${stats.nextLesson.l.group.name}`
                          : ""
                      } — ${stats.nextLesson.l.subject?.name ?? "Cours"}`
                    : stats.nextLesson.l.subject?.name ?? "Cours"}
                </div>
                <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                  <span className="font-medium text-foreground">
                    {DAYS.find((d) => d.val === stats.nextLesson.dow)?.full}
                  </span>
                  <span>
                    {minsToTime(stats.nextLesson.mins[0])}–{minsToTime(stats.nextLesson.mins[1])}
                  </span>
                  {roomLabel(stats.nextLesson.l) && (
                    <span>• {roomLabel(stats.nextLesson.l)}</span>
                  )}
                </div>
              </>
            ) : (
              <>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Prochain cours
                </span>
                <div className="text-sm font-medium text-muted-foreground">
                  Aucune séance programmée cette semaine
                </div>
              </>
            )}
          </div>
          <div className="h-11 w-11 rounded-xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">Séances cette semaine</div>
            <div className="text-2xl font-bold mt-0.5">{stats.count}</div>
          </div>
          <div className="h-10 w-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Calendar className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-muted-foreground">
              {mode === "teacher" ? "Volume horaire / Classes" : "Volume horaire"}
            </div>
            <div className="text-2xl font-bold mt-0.5">{stats.totalHours}</div>
            <div className="text-[11px] text-muted-foreground">
              {mode === "teacher"
                ? `${stats.contextCount} classe(s)/groupe(s)`
                : `${stats.contextCount} matière(s)`}
            </div>
          </div>
          <div className="h-10 w-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            {mode === "teacher" ? (
              <Users className="h-5 w-5" />
            ) : (
              <BookOpen className="h-5 w-5" />
            )}
          </div>
        </div>
      </div>

      {/* Filters & Color Legend */}
      {(degreeOptions.length > 0 || subjectOptions.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 print:hidden">
          {mode === "teacher" ? (
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={degreeFilter}
                onChange={(e) => {
                  setDegreeFilter(e.target.value);
                  setGroupFilter("");
                }}
                className="px-3 py-1.5 rounded-lg border bg-background text-xs sm:text-sm"
              >
                <option value="">Tous mes niveaux</option>
                {degreeOptions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>

              {groupOptions.length > 0 && (
                <select
                  value={groupFilter}
                  onChange={(e) => setGroupFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border bg-background text-xs sm:text-sm"
                >
                  <option value="">Tous les groupes</option>
                  <option value="none">Classe entière uniquement</option>
                  {groupOptions.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              )}

              {(degreeFilter || groupFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setDegreeFilter("");
                    setGroupFilter("");
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground underline"
                >
                  Réinitialiser
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSubjectFilter("")}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                  !subjectFilter
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background hover:bg-muted/60"
                }`}
              >
                Toutes les matières
              </button>
              {subjectOptions.map((s) => {
                const active = String(subjectFilter) === String(s.id);
                const c = colorForKey(s.id, true);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSubjectFilter(active ? "" : String(s.id))}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition ${
                      active
                        ? "ring-2 ring-primary/40 border-primary bg-primary/10"
                        : "bg-background hover:bg-muted/60"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: c }}
                    />
                    {s.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Body States */}
      {loading ? (
        <div className="rounded-2xl border bg-card p-12 text-center text-sm text-muted-foreground">
          Chargement de l&apos;emploi du temps…
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-red-300/60 bg-red-500/10 p-6 text-center text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      ) : filteredLessons.length === 0 ? (
        <div className="rounded-2xl border bg-card p-12 text-center space-y-2">
          <Calendar className="h-10 w-10 text-muted-foreground/50 mx-auto" />
          <div className="font-semibold text-base">Aucune séance cette semaine</div>
          <p className="text-xs text-muted-foreground">
            Utilisez les flèches ci-dessus pour consulter une autre semaine ou réinitialisez vos filtres.
          </p>
        </div>
      ) : view === "grid" ? (
        <BoardGrid
          mode={mode}
          monday={monday}
          byDay={byDay}
          minM={minM}
          maxM={maxM}
          range={range}
          getLessonColor={getLessonColor}
          onSelectLesson={setSelectedLesson}
        />
      ) : (
        <BoardAgenda
          mode={mode}
          monday={monday}
          byDay={byDay}
          getLessonColor={getLessonColor}
          onSelectLesson={setSelectedLesson}
        />
      )}

      {/* Detail Modal */}
      {selectedLesson && (
        <LessonDetailModal
          lesson={selectedLesson}
          mode={mode}
          color={getLessonColor(selectedLesson)}
          onClose={() => setSelectedLesson(null)}
        />
      )}
    </div>
  );
}

/* ───────────────────────────── Weekly Grid ───────────────────────────── */
function BoardGrid({
  mode,
  monday,
  byDay,
  minM,
  maxM,
  range,
  getLessonColor,
  onSelectLesson,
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

  const gridHeight = Math.max(460, Math.round(range * 1.1));

  return (
    <div className="rounded-2xl border bg-card overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <div className="min-w-[860px]">
          {/* Days Header */}
          <div className="grid grid-cols-8 bg-muted/50 border-b text-xs sm:text-sm sticky top-0 z-20">
            <div className="px-3 py-2.5 text-muted-foreground font-medium sticky left-0 bg-muted/80 backdrop-blur-xs z-30">
              Heure
            </div>
            {DAYS.map((d, idx) => {
              const date = addDays(monday, idx);
              const isToday = isSameDayIndex(new Date(), d.val) && sameMonday(new Date(), monday);
              return (
                <div
                  key={d.val}
                  className={`px-2.5 py-2 border-l ${
                    isToday ? "bg-primary/10 text-primary font-semibold" : "font-medium"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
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

          {/* Grid Body */}
          <div className="grid grid-cols-8">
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

            {DAYS.map((d) => {
              const items = byDay.get(d.val) ?? [];
              const [lanes, laneCount] = buildLanes(items);
              const isToday = isSameDayIndex(new Date(), d.val) && sameMonday(new Date(), monday);

              return (
                <div
                  key={d.val}
                  className={`relative border-l ${
                    isToday ? "bg-primary/[0.03]" : "bg-background/40"
                  }`}
                  style={{ height: `${gridHeight}px` }}
                >
                  {hourMarks.map(({ m }) => {
                    const pct = ((m - minM) / range) * 100;
                    return (
                      <div
                        key={`h-${m}`}
                        className="absolute left-0 right-0 h-px bg-border/50"
                        style={{ top: `${pct}%` }}
                      />
                    );
                  })}
                  {halfHourMarks.map((m) => {
                    const pct = ((m - minM) / range) * 100;
                    return (
                      <div
                        key={`hh-${m}`}
                        className="absolute left-0 right-0 h-px bg-border/25"
                        style={{ top: `${pct}%` }}
                      />
                    );
                  })}

                  {lanes.map((lane, laneIndex) =>
                    lane.map(({ l, s, e }, i) => {
                      const s2 = Math.max(minM, Math.min(e, Math.max(s, minM)));
                      const e2 = Math.min(maxM, Math.max(s2, Math.min(e, maxM)));
                      if (e2 <= minM || s2 >= maxM) return null;

                      const topPct = ((s2 - minM) / range) * 100;
                      const heightPct = Math.max(((e2 - s2) / range) * 100, 5);
                      const widthPct = 100 / laneCount;
                      const leftPct = laneIndex * widthPct;

                      const color = getLessonColor(l);
                      const subj = l?.subject?.name ?? "Cours";
                      const deg = l?.degree?.name ?? "";
                      const grp = mode === "teacher" ? l?.group?.name ?? "" : "";
                      const teacher = teacherFullName(l);
                      const room = roomLabel(l);
                      const timeStr = `${minsToTime(s2)}–${minsToTime(e2)}`;

                      return (
                        <button
                          key={l.id ?? `${d.val}-${i}`}
                          type="button"
                          onClick={() => onSelectLesson(l)}
                          className="absolute text-left rounded-xl text-[11px] overflow-hidden shadow-sm hover:shadow-md hover:brightness-105 hover:z-20 transition-all border border-white/20 p-2 flex flex-col justify-between"
                          style={{
                            top: `${topPct}%`,
                            height: `${heightPct}%`,
                            left: `calc(${leftPct}% + 3px)`,
                            width: `calc(${widthPct}% - 6px)`,
                            backgroundColor: color,
                            color: "#fff",
                          }}
                        >
                          <div className="space-y-0.5 min-w-0">
                            {mode === "teacher" ? (
                              <>
                                <div className="font-bold leading-tight truncate">{deg || subj}</div>
                                <div className="flex items-center gap-1 flex-wrap">
                                  <span className="inline-block text-[10px] font-semibold px-1.5 py-0.2 rounded bg-black/25 truncate max-w-full">
                                    {grp || "Classe entière"}
                                  </span>
                                </div>
                                <div className="text-[10px] opacity-90 truncate">{subj}</div>
                              </>
                            ) : (
                              <>
                                <div className="font-bold leading-tight truncate">{subj}</div>
                                <div className="text-[10px] opacity-95 font-medium">{timeStr}</div>
                                {teacher && (
                                  <div className="text-[10px] opacity-90 truncate">{teacher}</div>
                                )}
                              </>
                            )}
                          </div>

                          <div className="text-[10px] opacity-90 truncate pt-0.5 flex items-center justify-between gap-1">
                            {mode === "teacher" ? (
                              <>
                                <span>{timeStr}</span>
                                {room && <span className="truncate font-medium">{room}</span>}
                              </>
                            ) : (
                              <>
                                {room ? <span className="truncate font-medium">{room}</span> : <span />}
                                {l?.title && (
                                  <span className="px-1 rounded bg-white/20 truncate max-w-[60%]">
                                    {l.title}
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </button>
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

/* ───────────────────────────── Agenda List ───────────────────────────── */
function BoardAgenda({ mode, monday, byDay, getLessonColor, onSelectLesson }) {
  return (
    <div className="space-y-4">
      {DAYS.map((d, idx) => {
        const list = byDay.get(d.val) ?? [];
        const date = addDays(monday, idx);
        const isToday = isSameDayIndex(new Date(), d.val) && sameMonday(new Date(), monday);

        return (
          <div
            key={d.val}
            className={`rounded-2xl border bg-card overflow-hidden ${
              isToday ? "border-primary/50 ring-1 ring-primary/20" : ""
            }`}
          >
            <div
              className={`px-4 py-2.5 border-b flex items-center justify-between ${
                isToday ? "bg-primary/10" : "bg-muted/30"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`font-semibold text-sm ${isToday ? "text-primary" : ""}`}>
                  {d.full}
                </span>
                <span className="text-xs text-muted-foreground">
                  {date.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
                </span>
                {isToday && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary text-primary-foreground">
                    Aujourd&apos;hui
                  </span>
                )}
              </div>
              <span className="text-xs text-muted-foreground">
                {list.length} séance{list.length > 1 ? "s" : ""}
              </span>
            </div>

            {list.length === 0 ? (
              <div className="px-4 py-3 text-xs text-muted-foreground">Aucun cours</div>
            ) : (
              <div className="divide-y">
                {list.map((l, i) => {
                  const color = getLessonColor(l);
                  const mins = resolveStartEndMins(l);
                  const timeStr = mins
                    ? `${minsToTime(mins[0])} – ${minsToTime(mins[1])}`
                    : "Horaire libre";
                  const subj = l?.subject?.name ?? "Cours";
                  const deg = l?.degree?.name ?? "";
                  const grp = mode === "teacher" ? l?.group?.name ?? "" : "";
                  const teacher = teacherFullName(l);
                  const room = roomLabel(l);

                  return (
                    <button
                      key={l.id ?? `${d.val}-${i}`}
                      type="button"
                      onClick={() => onSelectLesson(l)}
                      className="w-full text-left px-4 py-3 hover:bg-muted/40 transition flex items-center gap-3.5"
                    >
                      <div
                        className="w-1.5 self-stretch rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />

                      <div className="w-24 sm:w-28 shrink-0">
                        <div className="text-xs sm:text-sm font-bold text-foreground font-mono">
                          {mins ? minsToTime(mins[0]) : "--:--"}
                        </div>
                        <div className="text-[11px] text-muted-foreground font-mono">
                          {mins ? minsToTime(mins[1]) : ""}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-foreground truncate">
                            {mode === "teacher" ? deg || subj : subj}
                          </span>
                          {mode === "teacher" && (
                            <span
                              className="text-[11px] font-semibold px-2 py-0.5 rounded-full text-white"
                              style={{ backgroundColor: color }}
                            >
                              {grp || "Classe entière"}
                            </span>
                          )}
                          {l?.title && (
                            <span className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground font-medium">
                              {l.title}
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-3">
                          {mode === "teacher" ? (
                            <span className="inline-flex items-center gap-1">
                              <BookOpen className="h-3.5 w-3.5" />
                              {subj}
                            </span>
                          ) : (
                            teacher && (
                              <span className="inline-flex items-center gap-1">
                                <User className="h-3.5 w-3.5" />
                                {teacher}
                              </span>
                            )
                          )}
                          {room && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5" />
                              {room}
                            </span>
                          )}
                          <span className="hidden sm:inline text-[11px] opacity-70">{timeStr}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ───────────────────────────── Detail Modal ───────────────────────────── */
function LessonDetailModal({ lesson, mode, color, onClose }) {
  const day = DAYS.find((d) => d.val === normalizeDow(lesson?.day_of_week))?.full ?? "—";
  const mins = resolveStartEndMins(lesson);
  const timeStr = mins ? `${minsToTime(mins[0])} – ${minsToTime(mins[1])}` : "Non précisé";
  const subj = lesson?.subject?.name ?? "Cours";
  const deg = lesson?.degree?.name ?? "";
  const grp = mode === "teacher" ? lesson?.group?.name ?? "" : "";
  const teacher = teacherFullName(lesson);
  const room = roomLabel(lesson);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border bg-background shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="p-4 text-white flex items-start justify-between gap-2"
          style={{ backgroundColor: color }}
        >
          <div>
            <div className="text-xs uppercase tracking-wider opacity-85 font-semibold">
              {day} • {timeStr}
            </div>
            <h3 className="text-lg font-bold mt-0.5">{subj}</h3>
            {lesson?.title && (
              <div className="text-xs opacity-90 mt-0.5">{lesson.title}</div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg bg-black/20 hover:bg-black/35"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-sm">
          {deg && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4" /> Niveau
              </span>
              <span className="font-semibold">{deg}</span>
            </div>
          )}

          {mode === "teacher" && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <Users className="h-4 w-4" /> Groupe
              </span>
              <span className="font-semibold">{grp || "Classe entière"}</span>
            </div>
          )}

          {mode !== "teacher" && teacher && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground flex items-center gap-1.5">
                <User className="h-4 w-4" /> Enseignant
              </span>
              <span className="font-semibold">{teacher}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <MapPin className="h-4 w-4" /> Salle
            </span>
            <span className="font-semibold">{room || "Non précisée"}</span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-muted-foreground flex items-center gap-1.5">
              <Repeat className="h-4 w-4" /> Fréquence
            </span>
            <span className="font-medium">
              {!lesson?.week_start ? "Chaque semaine (fixe)" : `Semaine du ${lesson.week_start}`}
            </span>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2 rounded-xl border text-sm font-medium hover:bg-muted/60"
            >
              Fermer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
