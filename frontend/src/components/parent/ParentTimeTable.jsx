// src/components/parent/ParentTimeTable.jsx
import { useEffect, useMemo, useState } from "react";
import { GraduationCap, User } from "lucide-react";
import TimeTableApi from "../../services/api/admin/TimeTableApi";
import { axiosClient } from "../../api/axios";
import TimetableBoard, {
  addDays,
  startOfWeekMonday,
  toIsoDate,
} from "../timetable/TimetableBoard";

const unwrapChildren = (r) => r?.data?.data ?? r?.data?.children ?? r?.data ?? [];
const unwrapLessons = (r) =>
  r?.data?.data?.lessons ??
  r?.data?.lessons ??
  (Array.isArray(r?.data?.data)
    ? r.data.data
    : Array.isArray(r?.data)
    ? r.data
    : []);

const childFullName = (c) =>
  c ? `${c.firstname ?? ""} ${c.lastname ?? ""}`.trim() || c.name || `Élève #${c.id}` : "";

export default function ParentTimeTable() {
  const [children, setChildren] = useState([]);
  const [childId, setChildId] = useState("");
  const [weekOffset, setWeekOffset] = useState(0);

  const [lessons, setLessons] = useState([]);
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [error, setError] = useState("");

  const mondayIso = useMemo(
    () => toIsoDate(startOfWeekMonday(addDays(new Date(), weekOffset * 7))),
    [weekOffset]
  );

  // Load linked children
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await axiosClient.get("/parent/children", { params: { per_page: 200 } });
        if (!mounted) return;
        const kids = unwrapChildren(res);
        setChildren(kids);
        if (kids.length) setChildId(String(kids[0].id));
      } catch (e) {
        console.error(e);
        if (!mounted) return;
        setError(e?.response?.data?.message || "Impossible de charger vos enfants.");
      } finally {
        if (mounted) setLoadingChildren(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  // Load selected child's timetable
  useEffect(() => {
    if (!childId) return;
    let mounted = true;
    (async () => {
      setLoadingLessons(true);
      try {
        const res = await TimeTableApi.parent({ child_id: childId, week_start: mondayIso });
        if (!mounted) return;
        setLessons(unwrapLessons(res));
        setError("");
      } catch (e) {
        console.error(e);
        if (!mounted) return;
        setError(
          e?.response?.data?.message || "Impossible de charger l'emploi du temps de l'enfant."
        );
      } finally {
        if (mounted) setLoadingLessons(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [childId, mondayIso]);

  const currentChild = useMemo(
    () => children.find((c) => String(c.id) === String(childId)) || null,
    [children, childId]
  );

  if (!loadingChildren && !children.length) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        Aucun enfant n&apos;est encore rattaché à votre compte parent.
      </div>
    );
  }

  const childSelectorBar =
    children.length > 0 ? (
      <div className="rounded-2xl border bg-card p-3 flex flex-wrap items-center gap-2 print:hidden">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mr-1">
          Enfant :
        </span>
        {children.map((c) => {
          const active = String(c.id) === String(childId);
          const degName = c?.degree?.name ?? "";
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setChildId(String(c.id))}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition-all ${
                active
                  ? "bg-primary text-primary-foreground border-primary shadow-xs"
                  : "bg-background hover:bg-muted/60"
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>{childFullName(c)}</span>
              {degName && (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full ${
                    active ? "bg-white/20 text-white" : "bg-muted text-muted-foreground"
                  }`}
                >
                  <GraduationCap className="h-3 w-3" />
                  {degName}
                </span>
              )}
            </button>
          );
        })}
      </div>
    ) : null;

  return (
    <TimetableBoard
      mode="parent"
      title={
        currentChild
          ? `Emploi du temps — ${childFullName(currentChild)}`
          : "Emploi du temps de mon enfant"
      }
      lessons={lessons}
      loading={loadingChildren || loadingLessons}
      error={error}
      weekOffset={weekOffset}
      onWeekOffsetChange={setWeekOffset}
      headerExtra={childSelectorBar}
      icsFilename={`emploi-${childFullName(currentChild).toLowerCase().replace(/\s+/g, "-") || "enfant"}-${mondayIso}.ics`}
    />
  );
}
