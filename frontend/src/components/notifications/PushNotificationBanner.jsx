import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { BellRing, BellOff, CheckCircle2, Smartphone, Loader2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  isPushSupported,
  isIosDevice,
  isStandalonePwa,
  getExistingPushSubscription,
  subscribeToWebPush,
  unsubscribeFromWebPush,
} from "@/utils/webPush.js";

/**
 * Reusable 1-click Web Push (PWA) activation card with iOS Home Screen helper.
 * Pass `authenticated={false}` on public pages (e.g. post-registration screen)
 * to display the iOS/PWA setup guidance without calling authenticated endpoints.
 */
export default function PushNotificationBanner({
  authenticated = true,
  compact = false,
  onStatusChange,
}) {
  const [supported] = useState(() => isPushSupported());
  const [iosNeedsInstall] = useState(() => isIosDevice() && !isStandalonePwa());
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [permission, setPermission] = useState(() =>
    typeof Notification !== "undefined" ? Notification.permission : "default"
  );

  useEffect(() => {
    if (!authenticated || !supported) return;
    let alive = true;
    getExistingPushSubscription().then((sub) => {
      if (!alive) return;
      setSubscribed(Boolean(sub));
    });
    return () => {
      alive = false;
    };
  }, [authenticated, supported]);

  const handleEnable = async () => {
    setBusy(true);
    try {
      await subscribeToWebPush();
      setSubscribed(true);
      setPermission("granted");
      toast.success("Notifications activées sur cet appareil !");
      onStatusChange?.(true);
    } catch (err) {
      setPermission(typeof Notification !== "undefined" ? Notification.permission : "default");
      toast.error(err?.response?.data?.message || err?.message || "Impossible d'activer les notifications.");
    } finally {
      setBusy(false);
    }
  };

  const handleDisable = async () => {
    setBusy(true);
    try {
      await unsubscribeFromWebPush();
      setSubscribed(false);
      toast.info("Notifications désactivées sur cet appareil.");
      onStatusChange?.(false);
    } catch (err) {
      toast.error(err?.message || "Impossible de désactiver les notifications.");
    } finally {
      setBusy(false);
    }
  };

  if (!authenticated) {
    return (
      <div className="rounded-2xl border border-indigo-500/25 bg-indigo-500/5 p-4 text-left space-y-2">
        <div className="flex items-center gap-2 text-sm font-bold text-foreground">
          <BellRing className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          Recevez vos horaires de séance d'informatique directement sur votre téléphone
        </div>
        <p className="text-xs text-muted-foreground leading-relaxed">
          Dès que votre compte sera validé par l'administration, connectez-vous à votre Espace Élève et cliquez sur{" "}
          <strong>« Activer les notifications sur cet appareil »</strong> pour recevoir les alertes gratuites même
          lorsque le navigateur est fermé.
        </p>
        <div className="rounded-xl bg-background/80 border border-border px-3 py-2 text-[11px] text-muted-foreground flex items-start gap-2">
          <Smartphone className="h-3.5 w-3.5 shrink-0 mt-0.5 text-indigo-500" />
          <span>
            <strong>Sur iPhone / iPad (iOS) :</strong> ouvrez ce site dans Safari, touchez le bouton{" "}
            <strong>Partager</strong> puis <strong>« Sur l'écran d'accueil »</strong>, et lancez l'icône Takwa pour
            activer les notifications Push.
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-2xl border transition-all ${
        subscribed
          ? "border-emerald-500/30 bg-emerald-500/5"
          : "border-indigo-500/30 bg-indigo-500/5"
      } ${compact ? "p-3.5" : "p-4 sm:p-5"} space-y-3`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`h-10 w-10 shrink-0 rounded-xl flex items-center justify-center ${
              subscribed
                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                : "bg-indigo-600 text-white shadow-sm"
            }`}
          >
            {subscribed ? <CheckCircle2 className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}
          </div>
          <div className="space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-foreground">
                {subscribed
                  ? "Notifications Push actives sur cet appareil"
                  : "Recevez les rappels de séance d'informatique en temps réel"}
              </h3>
              <Badge
                variant="outline"
                className={
                  subscribed
                    ? "border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[10px]"
                    : "border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-[10px]"
                }
              >
                {subscribed ? "Actif" : "Gratuit • Mobile & PC"}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {subscribed
                ? "Vous serez alerté(e) automatiquement de la date et de l'heure de chaque séance, même navigateur fermé."
                : "Activez les notifications natives pour ne manquer aucune séance d'informatique de votre groupe."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!supported ? (
            <Badge variant="secondary" className="text-xs">
              Non supporté sur ce navigateur
            </Badge>
          ) : subscribed ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDisable}
              disabled={busy}
              className="rounded-xl gap-1.5 text-xs"
            >
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BellOff className="h-3.5 w-3.5" />}
              Désactiver
            </Button>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={handleEnable}
              disabled={busy || iosNeedsInstall}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white gap-1.5 shadow-sm"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}
              Activer les notifications sur cet appareil
            </Button>
          )}
        </div>
      </div>

      {permission === "denied" && !subscribed && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            Les notifications sont bloquées dans les paramètres de ce navigateur. Cliquez sur l'icône cadenas à côté de
            l'URL pour les réautoriser.
          </span>
        </div>
      )}

      {iosNeedsInstall && (
        <div className="rounded-xl bg-background/80 border border-border px-3 py-2 text-xs text-muted-foreground flex items-start gap-2">
          <Smartphone className="h-4 w-4 shrink-0 mt-0.5 text-indigo-500" />
          <span>
            <strong>Aide iPhone / iPad (iOS) :</strong> touchez l'icône <strong>Partager</strong> en bas de Safari,
            sélectionnez <strong>« Sur l'écran d'accueil »</strong>, puis ouvrez l'application depuis votre écran
            d'accueil pour activer les notifications Push.
          </span>
        </div>
      )}
    </div>
  );
}
