import React, { useEffect, useState } from "react";
import { BellRing, CalendarClock, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import NotificationApi from "@/services/api/NotificationApi";

function fmtTarget(iso) {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("fr-FR", {
      weekday: "short",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

/**
 * Displays ONLY upcoming dated notifications (events, deadlines, sessions not yet passed)
 * on the Dashboard. Expired/past notifications are excluded here and stay archived in the top Bell.
 */
export default function UpcomingNotificationsBanner({ excludeTypes = [] }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const res = await NotificationApi.list({ scope: "upcoming", per_page: 5, page: 1 });
        if (!mounted) return;
        const raw = Array.isArray(res?.data?.data) ? res.data.data : [];
        const nowMs = Date.now();
        const filtered = raw.filter((n) => {
          const type = n?.meta?.type || "";
          if (excludeTypes.includes(type)) return false;
          if (n.is_past) return false;
          if (n.target_at && new Date(n.target_at).getTime() < nowMs) return false;
          return true;
        });
        setItems(filtered.slice(0, 3));
      } catch {
        // Non-blocking
      }
    })();
    return () => {
      mounted = false;
    };
  }, [excludeTypes.join(",")]);

  const markRead = async (id) => {
    try {
      await NotificationApi.markRead(id);
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
      );
    } catch {
      // ignore
    }
  };

  if (!items.length) return null;

  return (
    <div className="space-y-2.5">
      {items.map((n) => (
        <div
          key={n.id}
          className="rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-9 w-9 shrink-0 rounded-xl bg-sky-600 text-white flex items-center justify-center">
              <BellRing className="h-4 w-4" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-foreground truncate">
                  {n.title || "Notification à venir"}
                </span>
                {n.target_at && (
                  <Badge className="bg-sky-600 text-white text-[10px] gap-1">
                    <CalendarClock className="h-3 w-3" />
                    {fmtTarget(n.target_at)}
                  </Badge>
                )}
              </div>
              {n.message && (
                <p className="text-xs text-muted-foreground line-clamp-2 whitespace-pre-line">
                  {n.message}
                </p>
              )}
            </div>
          </div>

          {!n.read_at && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => markRead(n.id)}
              className="rounded-xl shrink-0 h-8 text-xs gap-1"
            >
              <Check className="h-3.5 w-3.5" />
              Lu
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
