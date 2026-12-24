/**
 * Service worker for /admin only (its scope), and only there to show an alert
 * when a feedback note comes in (worker/alerts.ts). It keeps nothing and never
 * answers a request: the arcade's own worker is sw.js.
 *
 * The push arrives empty on purpose, so the words live here.
 */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  event.waitUntil(
    self.registration.showNotification("New note from the arcade", {
      body: "Someone sent you feedback. Tap to read it.",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "feedback-note",
      renotify: true,
    }),
  );
});

// Tapping it opens the notes, in the open dashboard if there is one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then(async (windows) => {
      const open = windows.find((w) => new URL(w.url).pathname === "/admin");
      if (!open) return self.clients.openWindow("/admin#feedback");
      open.postMessage("show-feedback");
      return open.focus();
    }),
  );
});
