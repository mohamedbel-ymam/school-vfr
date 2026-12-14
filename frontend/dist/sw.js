/* Takwa Établissement — Web Push Service Worker (PWA) */

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "Takwa Établissement — Rappel",
    body: "Vous avez une nouvelle notification de séance d'informatique.",
    url: "/élève/tableau de bord",
    tag: "takwa-info-session",
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: "/App.svg",
    badge: "/App.svg",
    tag: payload.tag || "takwa-info-session",
    renotify: true,
    vibrate: [200, 100, 200],
    data: {
      url: payload.url || "/élève/tableau de bord",
      group_id: payload.group_id || null,
      session_datetime: payload.session_datetime || null,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetPath = event.notification?.data?.url || "/élève/tableau de bord";
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ("focus" in client) {
          client.focus();
          if ("navigate" in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
