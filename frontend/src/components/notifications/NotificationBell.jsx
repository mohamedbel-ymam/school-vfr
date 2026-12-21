import { useCallback, useEffect, useMemo, useState } from "react";
import { Bell, CalendarClock, Check, CheckCheck, History } from "lucide-react";
import NotificationApi from "../../services/api/NotificationApi";
import { Button } from "../../components/ui/button";
import { Badge } from "../../components/ui/badge";
import { Popover, PopoverTrigger, PopoverContent } from "../../components/ui/popover";
import { Separator } from "../../components/ui/separator";

function fmtDate(s) {
  if (!s) return "";
  try {
    return new Date(s).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(s ?? "");
  }
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [tab, setTab] = useState("all"); // 'all' | 'upcoming' | 'past'

  const load = useCallback(async () => {
    try {
      const res = await NotificationApi.list({ per_page: 25, page: 1 });
      const payload = res?.data ?? {};
      setItems(Array.isArray(payload?.data) ? payload.data : []);
      setUnread(Number(payload?.unread_count ?? 0));
    } catch {
      setItems([]);
      setUnread(0);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleOpenChange = (nextOpen) => {
    setOpen(nextOpen);
    if (nextOpen) load();
  };

  const markRead = async (id) => {
    try {
      await NotificationApi.markRead(id);
    } finally {
      await load();
    }
  };

  const markAll = async () => {
    try {
      await NotificationApi.markAllRead();
    } finally {
      await load();
    }
  };

  // Client-side guard in case time passes while popover is open
  const nowMs = Date.now();
  const normalized = useMemo(
    () =>
      items.map((n) => {
        const targetMs = n.target_at ? new Date(n.target_at).getTime() : null;
        const isPast =
          typeof n.is_past === "boolean"
            ? n.is_past || (targetMs != null && targetMs < nowMs)
            : targetMs != null && targetMs < nowMs;
        const isUpcoming =
          targetMs != null ? targetMs >= nowMs : Boolean(n.is_upcoming);
        return { ...n, _isPast: isPast, _isUpcoming: isUpcoming };
      }),
    [items, nowMs]
  );

  const upcomingCount = normalized.filter((n) => n._isUpcoming).length;
  const pastCount = normalized.filter((n) => n._isPast).length;

  const visibleItems = useMemo(() => {
    if (tab === "upcoming") return normalized.filter((n) => n._isUpcoming);
    if (tab === "past") return normalized.filter((n) => n._isPast);
    return normalized;
  }, [normalized, tab]);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button variant="ghost" className="relative" aria-label="Notifications">
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 text-[10px] font-bold bg-red-600 text-white rounded-full flex items-center justify-center">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-[360px] sm:w-[400px] p-0" align="end">
        <div className="flex items-center justify-between px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm">Notifications</span>
            {unread > 0 && (
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                {unread} non lue{unread > 1 ? "s" : ""}
              </Badge>
            )}
          </div>
          {unread > 0 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={markAll}>
              <CheckCheck className="h-3.5 w-3.5" />
              Tout lire
            </Button>
          )}
        </div>

        {/* Filter tabs: Toutes / À venir / Passées (archivées) */}
        <div className="px-3 pb-2 flex items-center gap-1.5">
          {[
            { id: "all", label: `Toutes (${normalized.length})` },
            { id: "upcoming", label: `À venir (${upcomingCount})` },
            { id: "past", label: `Passées (${pastCount})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                tab === t.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <Separator />

        <div className="max-h-96 overflow-auto divide-y divide-border/60">
          {visibleItems.map((n) => (
            <div
              key={n.id}
              className={`px-3.5 py-2.5 transition-colors ${
                n._isPast
                  ? "bg-muted/20 opacity-80 hover:opacity-100"
                  : !n.read_at
                  ? "bg-primary/[0.04] hover:bg-muted/40"
                  : "hover:bg-muted/40"
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-xs sm:text-sm text-foreground leading-snug">
                      {n.title || "Notification"}
                    </span>
                    {n._isUpcoming && (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px] px-1.5 py-0 gap-0.5">
                        <CalendarClock className="h-2.5 w-2.5" />
                        À venir
                      </Badge>
                    )}
                    {n._isPast && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 text-muted-foreground gap-0.5">
                        <History className="h-2.5 w-2.5" />
                        Passée
                      </Badge>
                    )}
                  </div>

                  {n.message && (
                    <p className="text-xs text-muted-foreground whitespace-pre-wrap leading-relaxed">
                      {n.message}
                    </p>
                  )}

                  <div className="text-[10px] text-muted-foreground/80 flex flex-wrap items-center gap-2">
                    {n.target_at && (
                      <span className="font-medium">
                        Date prévue : {fmtDate(n.target_at)}
                      </span>
                    )}
                    <span>Reçue le {fmtDate(n.created_at)}</span>
                  </div>
                </div>

                {!n.read_at && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-[11px] shrink-0"
                    onClick={() => markRead(n.id)}
                  >
                    <Check className="h-3 w-3 mr-0.5" />
                    Lu
                  </Button>
                )}
              </div>
            </div>
          ))}

          {visibleItems.length === 0 && (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              {tab === "upcoming"
                ? "Aucune notification à venir."
                : tab === "past"
                ? "Aucune notification passée archivée."
                : "Aucune notification pour le moment."}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
