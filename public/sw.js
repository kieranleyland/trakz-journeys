// Service worker for journey notifications only: it doesn't cache or intercept any requests.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// Tapping a notification opens the app at that saved journey
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const key = e.notification.data?.trip || null;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const win = all[0];
    if (win) {
      await win.focus();
      win.postMessage({ openTrip: key });
      return;
    }
    await self.clients.openWindow(`/#trips${key ? `?trip=${encodeURIComponent(key)}` : ''}`);
  })());
});
