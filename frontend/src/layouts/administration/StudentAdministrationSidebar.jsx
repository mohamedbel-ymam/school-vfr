import React, { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "../../components/ui/scroll-area.tsx";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import SidebarNotificationsLink from "../../components/notifications/SidebarNotificationsLink.jsx";
import SidebarInformatiqueLink from "../../components/informatique/SidebarInformatiqueLink.jsx";
import SidebarAcademyLink from "../../components/academy/SidebarAcademyLink.jsx";
import ElabApi from "../../services/api/ElabApi.js";
import StudentDeployApi from "../../services/api/StudentDeployApi.js";
import { LOGIN_ROUTE } from "../../router/pahts.js";

// Icons
import {
  House,
  BookOpen,
  ClipboardList,
  CalendarDays,
  BarChart2,
  MessageSquare,
  FileText,
  Settings,
  LogOut,
  StarIcon,
  FlaskConical,
  Lock,
  Rocket,
} from "lucide-react";

/**
 * StudentAdministrationSidebar
 * Responsive, glass-compatible sidebar aligned with the new layouts.
 * - Works full-width inside the mobile drawer and fixed on desktop (parent controls width)
 * - Active styles via NavLink; icons + labels; truncation when needed
 * - Optional `collapsed` prop for icons-only mode
 */
export function StudentAdministrationSidebar({ className, collapsed = false }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const canAccessInformatique = user?.can_access_informatique === true;
  const [elabRestricted, setElabRestricted] = useState(false);
  const [deployLocked, setDeployLocked] = useState(false);

  useEffect(() => {
    let alive = true;
    ElabApi.getAccessStatus()
      .then((res) => {
        if (!alive) return;
        setElabRestricted(res?.data?.can_open_elab === false);
      })
      .catch(() => {
        // Ignore network errors cleanly
      });

    if (canAccessInformatique) {
      StudentDeployApi.getMyProject()
        .then((res) => {
          if (!alive) return;
          setDeployLocked(res?.data?.deploy_enabled === false);
        })
        .catch(() => {});
    }

    return () => {
      alive = false;
    };
  }, [canAccessInformatique]);

  const items = [
    { label: "Tableau de bord", to: "/élève/tableau de bord", icon: House },
    { label: "E-Lab Sciences",  to: "/élève/elab",            icon: FlaskConical },
    { label: "Devoirs",         to: "/élève/devoirs",         icon: ClipboardList },
    { label: "Emploi du temps", to: "/élève/emploi du temps", icon: CalendarDays },
    { label: "Notes & relevés", to: "/élève/notes",           icon: BarChart2 },
    { label: "Discipline",      to: "/élève/discipline",      icon: StarIcon },
    { label: "Examens",         to: "/élève/tests",           icon: BookOpen },
    { label: "Événements",      to: "/élève/événements",      icon: CalendarDays },
    { label: "Documents",       to: "/élève/documents",       icon: FileText },
    { label: "Paramètres",      to: "/élève/paramètres",      icon: Settings },
  ];

  const handleLogout = async () => {
    try {
      await logout();
      navigate(LOGIN_ROUTE || "/connexion", { replace: true });
    } catch (error) {
      console.error("Déconnexion failed:", error);
    }
  };

  return (
    <nav
      aria-label="Navigation élève"
      className={cn("pb-2 text-sm", className)}
    >
      <ScrollArea className="h-[calc(100vh-140px)] pr-1">
        {!collapsed && (
          <div className="px-3 py-1">
            <h2 className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/90">
              Espace élève
            </h2>
          </div>
        )}

        <ul className="mt-1 space-y-1 px-1">
          {items.map(({ label, to, icon: Icon }) => (
            <li key={to}>
              <NavLink
                to={to}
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
                title={collapsed ? label : undefined}
              >
                {Icon && (
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400",
                      "group-hover:text-indigo-500",
                      "group-aria-[current=page]:text-indigo-500"
                    )}
                  />
                )}
                {!collapsed && <span className="truncate flex-1">{label}</span>}
                {!collapsed && to === "/élève/elab" && elabRestricted && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-semibold">
                    <Lock className="h-2.5 w-2.5" /> Fermé
                  </span>
                )}
              </NavLink>
            </li>
          ))}
        </ul>

        {/* Espace Informatique, Académie Pratique & Déploiement Web (masqués si can_access_informatique !== true) */}
        {canAccessInformatique && (
          <div className="mt-2 px-1 space-y-1">
            <SidebarInformatiqueLink collapsed={collapsed} />
            <SidebarAcademyLink collapsed={collapsed} />
            <NavLink
              to="/informatique/deployer"
              className={({ isActive }) =>
                cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2 text-slate-700 dark:text-slate-200 ring-1 ring-transparent",
                  "hover:bg-white/50 hover:dark:bg-white/5 hover:text-slate-900 hover:dark:text-white",
                  isActive
                    ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 ring-indigo-500/30 font-semibold"
                    : ""
                )
              }
              title={collapsed ? "Déployer mon site" : undefined}
            >
              <Rocket className="h-4 w-4 shrink-0 text-indigo-500" />
              {!collapsed && <span className="truncate flex-1">Déployer mon site</span>}
              {!collapsed && deployLocked && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-semibold">
                  <Lock className="h-2.5 w-2.5" /> Fermé
                </span>
              )}
            </NavLink>
          </div>
        )}

        {/* Notifications */}
        <div className="mt-2 px-1">
          <SidebarNotificationsLink to="/élève/notifications" label="Notifications" />
        </div>

        {/* Logout */}
        <div className="mt-2 px-1">
          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              "inline-flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left",
              "text-red-600 hover:bg-red-500/10 hover:text-red-700 dark:text-red-400 dark:hover:bg-red-500/15 dark:hover:text-red-300",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/50"
            )}
          >
            <LogOut className="h-4 w-4" />
            {!collapsed && <span>Se déconnecter</span>}
          </button>
        </div>
      </ScrollArea>
    </nav>
  );
}
