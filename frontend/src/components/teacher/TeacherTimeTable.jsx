// src/components/teacher/TeacherTimeTable.jsx
import { useEffect, useMemo, useState } from "react";
import TimeTableApi from "../../services/api/admin/TimeTableApi";
import TimetableBoard, {
  addDays,
  startOfWeekMonday,
  toIsoDate,
} from "../timetable/TimetableBoard";

const unwrapLessons = (r) =>
  r?.data?.data?.lessons ??
  r?.data?.lessons ??
  (Array.isArray(r?.data?.data)
    ? r.data.data
    : Array.isArray(r?.data)
    ? r.data
    : []);

export default function TeacherTimeTable() {
  const [weekOffset, setWeekOffset] = useState(0);
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const mondayIso = useMemo(
    () => toIsoDate(startOfWeekMonday(addDays(new Date(), weekOffset * 7))),
    [weekOffset]
  );

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      try {
        const res = await TimeTableApi.teacher({ week_start: mondayIso });
        if (!mounted) return;
        setLessons(unwrapLessons(res));
        setError("");
      } catch (e) {
        console.error(e);
        if (!mounted) return;
        setError(
          e?.response?.data?.message || "Impossible de charger votre emploi du temps."
        );
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [mondayIso]);

  return (
    <TimetableBoard
      mode="teacher"
      title="Mon emploi du temps — Enseignant"
      lessons={lessons}
      loading={loading}
      error={error}
      weekOffset={weekOffset}
      onWeekOffsetChange={setWeekOffset}
      icsFilename={`enseignant-emploi-${mondayIso}.ics`}
    />
  );
}
