import React from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { Card, CardContent } from "../ui/card";
import { Skeleton } from "../ui/skeleton";
import { cn } from "@/lib/utils";

const ACCENT_STYLES = {
  indigo: {
    icon: "bg-indigo-500/12 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-300",
    ring: "hover:border-indigo-500/35",
    badge: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  },
  emerald: {
    icon: "bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300",
    ring: "hover:border-emerald-500/35",
    badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  amber: {
    icon: "bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300",
    ring: "hover:border-amber-500/35",
    badge: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  rose: {
    icon: "bg-rose-500/12 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300",
    ring: "hover:border-rose-500/35",
    badge: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  },
  sky: {
    icon: "bg-sky-500/12 text-sky-600 dark:bg-sky-500/20 dark:text-sky-300",
    ring: "hover:border-sky-500/35",
    badge: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  violet: {
    icon: "bg-violet-500/12 text-violet-600 dark:bg-violet-500/20 dark:text-violet-300",
    ring: "hover:border-violet-500/35",
    badge: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  },
};

export function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = "indigo",
  to,
  badge,
}) {
  const palette = ACCENT_STYLES[accent] || ACCENT_STYLES.indigo;

  const inner = (
    <Card
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-border/70 bg-card/95 shadow-xs transition-all duration-200",
        palette.ring,
        to && "hover:-translate-y-0.5 hover:shadow-md cursor-pointer"
      )}
    >
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground truncate">
              {label}
            </p>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                {value ?? "—"}
              </span>
              {badge && (
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    palette.badge
                  )}
                >
                  {badge}
                </span>
              )}
            </div>
            {subtext && (
              <p className="mt-1 text-xs text-muted-foreground truncate">
                {subtext}
              </p>
            )}
          </div>

          <div
            className={cn(
              "h-10 w-10 shrink-0 rounded-xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105",
              palette.icon
            )}
          >
            {Icon && <Icon className="h-5 w-5" />}
          </div>
        </div>

        {to && (
          <ArrowUpRight className="absolute bottom-3 right-3 h-3.5 w-3.5 text-muted-foreground/40 group-hover:text-foreground transition-colors" />
        )}
      </CardContent>
    </Card>
  );

  return to ? <Link to={to}>{inner}</Link> : inner;
}

export function SectionCard({
  title,
  subtitle,
  icon: Icon,
  accent = "indigo",
  action,
  children,
  className,
  contentClassName,
}) {
  const palette = ACCENT_STYLES[accent] || ACCENT_STYLES.indigo;

  return (
    <Card
      className={cn(
        "rounded-2xl border border-border/70 bg-card/95 shadow-xs overflow-hidden",
        className
      )}
    >
      <div className="px-4 sm:px-5 py-4 border-b border-border/60 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          {Icon && (
            <div
              className={cn(
                "h-9 w-9 shrink-0 rounded-xl flex items-center justify-center",
                palette.icon
              )}
            >
              <Icon className="h-4 w-4" />
            </div>
          )}
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-semibold tracking-tight text-foreground truncate">
              {title}
            </h3>
            {subtitle && (
              <p className="text-xs text-muted-foreground truncate">{subtitle}</p>
            )}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>

      <CardContent className={cn("p-4 sm:p-5", contentClassName)}>
        {children}
      </CardContent>
    </Card>
  );
}

export function EmptyState({
  icon: Icon = Sparkles,
  title = "Aucune donnée disponible",
  description,
  action,
  compact = false,
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center rounded-2xl border border-dashed border-border/80 bg-muted/25",
        compact ? "p-5" : "p-8 sm:p-10"
      )}
    >
      <div className="h-12 w-12 rounded-2xl bg-primary/8 text-primary/80 flex items-center justify-center mb-3 ring-1 ring-primary/15">
        <Icon className="h-5 w-5" />
      </div>
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground max-w-sm">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function DashboardSkeleton({ kpiCount = 4 }) {
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Hero banner skeleton */}
      <div className="rounded-3xl border border-border/60 bg-card p-6 sm:p-7 space-y-3">
        <Skeleton className="h-4 w-32 rounded-full" />
        <Skeleton className="h-8 w-64 sm:w-80" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>

      {/* KPI Grid skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: kpiCount }).map((_, idx) => (
          <div
            key={idx}
            className="rounded-2xl border border-border/60 bg-card p-5 space-y-3"
          >
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-9 w-9 rounded-xl" />
            </div>
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-3 w-32" />
          </div>
        ))}
      </div>

      {/* Main 2-column chart / list skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl border border-border/60 bg-card p-5 space-y-4">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
        <div className="lg:col-span-5 rounded-2xl border border-border/60 bg-card p-5 space-y-3">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export function ChartTooltip({ active, payload, label, suffix = "" }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-xl border border-border bg-popover/95 backdrop-blur-md px-3 py-2 shadow-lg text-xs">
      {label && (
        <p className="font-semibold text-foreground mb-1">{label}</p>
      )}
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.fill }}
              />
              {entry.name}
            </span>
            <span className="font-semibold text-foreground">
              {entry.value}
              {suffix}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
