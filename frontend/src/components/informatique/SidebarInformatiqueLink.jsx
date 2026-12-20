import React from "react";
import { NavLink } from "react-router-dom";
import { Terminal } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "../../context/AuthContext.jsx";

/**
 * Renders the "Espace Informatique" sidebar link ONLY when `user.can_access_informatique === true`:
 * - Informatique teachers -> /informatique/enseignant
 * - Enrolled Informatique students -> /informatique/eleve
 * - Admins -> /informatique/enseignant
 */
export default function SidebarInformatiqueLink({ collapsed = false }) {
  const { user } = useAuth();

  if (user?.can_access_informatique !== true) {
    return null;
  }

  const to =
    user?.informatique_role === "student" || user?.role === "student"
      ? "/informatique/eleve"
      : "/informatique/enseignant";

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
