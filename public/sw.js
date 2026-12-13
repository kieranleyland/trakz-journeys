// Service worker for journey notifications only: it doesn't cache or intercept any requests.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
// Closed-app notifications: the push carries nothing; fetch what's waiting for this phone and show it
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let messages = [];
    try {
      const sub = await self.registration.pushManager.getSubscription();
      const r = await fetch('/api/push/pending', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub?.endpoint }) });
      messages = (await r.json()).messages || [];
    } catch { /* show the fallback */ }
    if (!messages.length) messages = [{ id: 'update', title: 'Journey update', body: 'Open your saved journey for the latest times.', trip: null }];
    for (const m of messages) {
      await self.registration.showNotification(m.title, { body: m.body, tag: `${m.trip}|${m.id}`, icon: '/icons/icon-192.png', data: { trip: m.trip } });
    }
  })());
});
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
