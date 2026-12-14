import { PushApi } from "@/services/api/PushApi.js";

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export function isIosDevice() {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isStandalonePwa() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator.standalone === true
  );
}

export function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    throw new Error("Ce navigateur ne prend pas en charge les Service Workers.");
  }
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  return registration;
}

export async function getExistingPushSubscription() {
  if (!isPushSupported()) return null;
  try {
    const registration = await navigator.serviceWorker.getRegistration("/");
    if (!registration) return null;
    return await registration.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeToWebPush() {
  if (!isPushSupported()) {
    throw new Error("Les notifications Web Push ne sont pas supportées par ce navigateur.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      "Permission refusée. Autorisez les notifications dans les paramètres de votre navigateur."
    );
  }

  const vapidRes = await PushApi.getVapidPublicKey();
  const publicKey = vapidRes?.data?.public_key;
  if (!publicKey) {
    throw new Error(
      "Les clés VAPID ne sont pas encore configurées côté serveur (contactez l'administration)."
    );
  }

  const registration = await registerServiceWorker();
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const json = subscription.toJSON();
  const res = await PushApi.subscribe(json);
  return {
    subscription,
    subscriptions_count: res?.data?.subscriptions_count ?? 1,
  };
}

export async function unsubscribeFromWebPush() {
  const existing = await getExistingPushSubscription();
  if (!existing) return { subscriptions_count: 0 };

  const endpoint = existing.endpoint;
  try {
    await existing.unsubscribe();
  } catch {
    // Ignore browser unsubscribe errors and still clean server record
  }
  const res = await PushApi.unsubscribe(endpoint);
  return {
    subscriptions_count: res?.data?.subscriptions_count ?? 0,
  };
}
