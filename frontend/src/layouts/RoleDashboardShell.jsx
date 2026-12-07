import React, { useState } from "react";
import { Link, NavLink, Outlet, Navigate, useLocation } from "react-router-dom";
import {
  GaugeIcon,
  Menu,
  X,
  ArrowLeft,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import Logo from "../components/Logo.jsx";
import { ModeToggle } from "../components/mode-toggle.jsx";
import NotificationBell from "../components/notifications/NotificationBell.jsx";
import { DashboardSkeleton } from "../components/dashboard/DashboardPrimitives.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { LOGIN_ROUTE, startPathForUser } from "../router/pahts.js";

/**
 * Shared responsive dashboard shell with collapsible sidebar, top navbar,
 * dark/light theme support, mobile drawer, and skeleton loading feedback.
 */
export default function RoleDashboardShell({
  allowedRoles,
  dashboardRoute,
  loadingText,
  mobileMenuTitle,
  badgeClassName,
  badgeIcon: BadgeIcon,
  badgeLabel,
  displayName,
  subtitle,
  sidebar,
  dropdownMenu,
}) {
  const { user, loading, anyRole } = useAuth();
  const location = useLocation();
  const [asideOpen, setAsideOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-6 max-w-7xl mx-auto">
        <p className="text-xs text-muted-foreground mb-4">{loadingText}</p>
        <DashboardSkeleton />
      </div>
    );
  }

  if (!user) {
    return <Navigate to={LOGIN_ROUTE} replace />;
  }

  if (!anyRole(allowedRoles)) {
    return <Navigate to={startPathForUser(user)} replace />;
  }

  const sidebarNode = React.isValidElement(sidebar)
    ? React.cloneElement(sidebar, { collapsed })
    : sidebar;

  const mobileSidebarNode = React.isValidElement(sidebar)
    ? React.cloneElement(sidebar, { collapsed: false })
    : sidebar;

  const DashboardLink = ({ onClick }) => (
    <NavLink
      to={dashboardRoute}
      end
      onClick={onClick}
      className={({ isActive }) =>
        `flex items-center gap-2 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-all ${
          isActive
            ? "bg-primary text-primary-foreground shadow-sm"
            : "text-muted-foreground hover:text-foreground hover:bg-muted"
        }`
      }
    >
      <GaugeIcon className="h-4 w-4" />
      <span>Tableau de bord</span>
    </NavLink>
  );

  // Derive subtle active section label from pathname
  const activeSegment = decodeURIComponent(location.pathname)
    .split("/")
    .filter(Boolean)
    .slice(-1)[0];

  return (
    <div className="min-h-screen bg-muted/25 dark:bg-background text-foreground flex flex-col antialiased">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] rounded-xl bg-primary text-primary-foreground px-4 py-2 text-xs font-semibold shadow-lg"
      >
        Aller au contenu principal
      </a>

      {/* STICKY TOP NAVIGATION BAR */}
      <header className="sticky top-0 z-50 w-full transition-all duration-200 backdrop-blur-xl bg-background/85 border-b border-border/60">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-xl border border-border bg-background text-foreground hover:bg-muted active:scale-95 transition-all"
                aria-label="Ouvrir le menu"
                onClick={() => setAsideOpen(true)}
              >
                <Menu className="h-5 w-5" />
              </button>

              <button
                type="button"
                className="hidden md:inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border/70 bg-background text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label={collapsed ? "Déplier la barre latérale" : "Réduire la barre latérale"}
                title={collapsed ? "Déplier la barre latérale" : "Réduire la barre latérale"}
                onClick={() => setCollapsed((c) => !c)}
              >
                {collapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>

              <Link
                to={dashboardRoute}
                className="flex items-center gap-3 transition-opacity hover:opacity-95 min-w-0"
              >
                <div className="h-9 w-9 shrink-0 rounded-xl bg-slate-900 dark:bg-white/10 p-1 flex items-center justify-center shadow-sm border border-slate-800/20 dark:border-white/15">
                  <Logo />
                </div>
                <div className="hidden sm:flex flex-col min-w-0">
                  <span className="text-sm font-bold tracking-tight text-foreground leading-tight">
                    Takwa Établissement
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground font-medium">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md font-semibold text-[10px] ${badgeClassName}`}
                    >
                      {BadgeIcon && <BadgeIcon className="h-3 w-3" />} {badgeLabel}
                    </span>
                    <span className="truncate max-w-[140px] font-semibold text-foreground">
                      {displayName}
                    </span>
                    {subtitle && (
                      <span className="text-muted-foreground/80 hidden lg:inline truncate max-w-[160px]">
                        • {subtitle}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            </div>

            <nav className="hidden md:flex items-center gap-2">
              {activeSegment && (
                <span className="hidden xl:inline-flex items-center rounded-full bg-muted px-3 py-1 text-[11px] font-medium text-muted-foreground capitalize mr-1">
                  {activeSegment.replace(/-/g, " ")}
                </span>
              )}
              <Link
                to="/"
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground px-2.5 py-1.5 rounded-lg hover:bg-muted transition-colors"
                title="Consulter le site public"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Site public</span>
              </Link>
              <DashboardLink />
              <div className="mx-1 h-5 w-px bg-border" />
              <NotificationBell />
              <ModeToggle />
              {dropdownMenu}
            </nav>

            <div className="flex md:hidden items-center gap-2">
              <NotificationBell />
              <ModeToggle />
              {dropdownMenu}
            </div>
          </div>
        </div>
      </header>

      {/* MOBILE DRAWER */}
      <div
        className={`${asideOpen ? "fixed" : "hidden"} inset-0 z-[60] md:hidden`}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === "Escape") setAsideOpen(false);
        }}
      >
        <div
          className="absolute inset-0 bg-black/50 backdrop-blur-sm animate-in fade-in-50"
          onClick={() => setAsideOpen(false)}
        />

        <aside
          id="mobile-aside"
          className="absolute left-0 top-0 h-full w-80 max-w-[85%] overflow-y-auto border-r border-border bg-card p-4 shadow-2xl animate-in slide-in-from-left duration-200"
          onClick={(e) => {
            const el = e.target.closest("a,button,[data-close-drawer]");
            if (el) setAsideOpen(false);
          }}
        >
          <div className="mb-4 flex items-center justify-between pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg bg-slate-900 dark:bg-white/10 p-1 flex items-center justify-center">
                <Logo />
              </div>
              <span className="text-xs font-bold text-foreground">
                {mobileMenuTitle}
              </span>
            </div>
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-foreground hover:bg-muted"
              aria-label="Fermer le menu"
              onClick={() => setAsideOpen(false)}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mb-3">
            <DashboardLink onClick={() => setAsideOpen(false)} />
          </div>

          {mobileSidebarNode}
        </aside>
      </div>

      {/* MAIN CONTENT WITH COLLAPSIBLE SIDEBAR */}
      <main id="main" className="flex-1 w-full flex flex-col">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8 py-6 w-full flex-1">
          <div className="flex gap-6 items-start">
            <aside
              className={`hidden md:block shrink-0 sticky top-[84px] self-start rounded-2xl border border-border/70 bg-card/95 p-2.5 shadow-xs transition-all duration-200 ${
                collapsed ? "w-[70px]" : "w-68"
              }`}
            >
              {sidebarNode}
            </aside>

            <section className="min-w-0 flex-1 w-full">
              <Outlet />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
