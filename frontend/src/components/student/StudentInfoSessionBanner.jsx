import React, { useEffect, useState } from "react";
import { Terminal, CalendarClock, Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PushApi } from "@/services/api/PushApi.js";
import NotificationApi from "@/services/api/NotificationApi.js";
import PushNotificationBanner from "@/components/notifications/PushNotificationBanner.jsx";

export default function StudentInfoSessionBanner() {
  const [reminder, setReminder] = useState(null);
  const [group, setGroup] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const loadReminder = async () => {
    try {
      const res = await PushApi.getStudentReminder();
      setReminder(res?.data?.reminder || null);
      setGroup(res?.data?.group || null);
    } catch {
      // Non-blocking on dashboard
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    loadReminder();
  }, []);

  const markReminderRead = async () => {
    if (!reminder?.id) return;
    try {
      await NotificationApi.markRead(reminder.id);
      setReminder((prev) => (prev ? { ...prev, read_at: new Date().toISOString() } : null));
    } catch {
      // ignore
    }
  };

  if (!loaded) return null;

  return (
    <div className="space-y-3">
      {/* Latest Informatique Session Reminder Banner */}
      {reminder && (
        <div className="rounded-2xl border border-indigo-500/35 bg-gradient-to-r from-indigo-600/10 via-violet-600/10 to-sky-500/10 p-4 sm:p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="h-11 w-11 shrink-0 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
                <Terminal className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge className="bg-indigo-600 text-white gap-1">
                    <CalendarClock className="h-3 w-3" />
                    Prochaine séance d'informatique :{" "}
                    {reminder.session_datetime || reminder.session_time || "Horaire communiqué"}
                  </Badge>
                  {(reminder.group_name || group?.name) && (
                    <Badge variant="outline" className="text-xs">
                      {reminder.group_name || group?.name}
                    </Badge>
                  )}
                  {!reminder.read_at && (
                    <Badge className="bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30 text-[10px]">
                      Nouveau
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-foreground font-medium whitespace-pre-line">
                  {reminder.message}
                </p>
              </div>
            </div>

            {!reminder.read_at && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={markReminderRead}
                className="rounded-xl shrink-0 gap-1.5"
              >
                <Check className="h-4 w-4" /> J'ai pris note
              </Button>
            )}
          </div>
        </div>
      )}

      {/* 1-Click Web Push Activation Banner */}
      <PushNotificationBanner authenticated compact />
    </div>
  );
}
