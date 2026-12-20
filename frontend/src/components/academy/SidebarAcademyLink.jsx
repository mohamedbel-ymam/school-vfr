import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { Gamepad2, Lock, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "../../context/AuthContext.jsx";
import { academyApi } from "../../services/api/AcademyApi";

/**
 * Renders the "Académie Pratique" sidebar link ONLY for students who have
 * `user.can_access_informatique === true`.
 */
export default function SidebarAcademyLink({ collapsed = false }) {
  const { user } = useAuth();
  const canAccess = user?.can_access_informatique === true;
  const [status, setStatus] = useState({ loaded: false, restricted: false, xp: 0 });

  useEffect(() => {
    if (!canAccess) return undefined;
    let alive = true;
    academyApi
      .studentAccess()
      .then((res) => {
        if (!alive) return;
        const d = res.data || {};
        setStatus({
          loaded: true,
          restricted: Boolean(d.restricted),
          xp: Number(d.level_stats?.xp_points || 0),
        });
      })
      .catch(() => {
        if (alive) {
          setStatus({ loaded: true, restricted: false, xp: 0 });
        }
      });
    return () => {
      alive = false;
    };
  }, [canAccess]);

  if (!canAccess) {
    return null;
  }

  return (
    <NavLink
      to="/élève/academie"
      end
      className={({ isActive }) =>
        cn(
          "group flex items-center gap-3 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-200 ring-1 ring-transparent",
          "hover:bg-white/50 hover:dark:bg-white/5 hover:text-slate-900 hover:dark:text-white",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/50",
          isActive
            ? "bg-white/70 dark:bg-white/10 text-slate-900 dark:text-white ring-white/20"
            : ""
        )
      }
      title={collapsed ? "Académie Pratique" : undefined}
    >
      <Gamepad2 className="h-4 w-4 shrink-0 text-indigo-500" />
      {!collapsed && <span className="truncate flex-1 font-medium">Académie Pratique</span>}
      {!collapsed &&
        status.loaded &&
        (status.restricted ? (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-red-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
            <Lock className="h-2.5 w-2.5" /> Restreint
          </span>
        ) : (
          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
            <Trophy className="h-2.5 w-2.5" /> {status.xp}
          </span>
        ))}
    </NavLink>
  );
}
