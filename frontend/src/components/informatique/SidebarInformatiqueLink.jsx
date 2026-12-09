import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { Terminal } from "lucide-react";
import { cn } from "@/lib/utils";
import InformatiqueApi from "../../services/api/InformatiqueApi";

/**
 * Renders the "Espace Informatique" sidebar link ONLY for authorized users:
 * - Informatique teachers -> /informatique/enseignant
 * - Enrolled Informatique students -> /informatique/eleve
 * - Admins (read-only oversight) -> /informatique/enseignant
 */
export default function SidebarInformatiqueLink({ collapsed = false }) {
  const [access, setAccess] = useState(null);

  useEffect(() => {
    let alive = true;
    InformatiqueApi.checkAccess()
      .then((res) => {
        if (alive) setAccess(res?.data || { allowed: false });
      })
      .catch(() => {
        if (alive) setAccess({ allowed: false });
      });
    return () => {
      alive = false;
    };
  }, []);

  if (!access?.allowed) return null;

  const to = access.role === "student" ? "/informatique/eleve" : "/informatique/enseignant";

  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "group flex items-center gap-3 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-200 ring-1 ring-transparent",
          "hover:bg-white/50 hover:dark:bg-white/5 hover:text-slate-900 hover:dark:text-white",
          isActive
            ? "bg-white/70 dark:bg-white/10 text-slate-900 dark:text-white ring-white/20"
            : ""
        )
      }
      title={collapsed ? "Espace Informatique" : undefined}
    >
      <Terminal className="h-4 w-4 shrink-0 text-indigo-500" />
      {!collapsed && <span className="truncate font-medium">Espace Informatique</span>}
    </NavLink>
  );
}
