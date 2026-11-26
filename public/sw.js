// Service worker da PeakON.
// Só trata notificações push e o clique nelas. Não faz cache de nada,
// por isso não pode servir versões antigas da app.

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }

  const title = data.title || 'PeakON';
  const url = typeof data.url === 'string' && data.url.startsWith('/') && !data.url.startsWith('//') ? data.url : '/';

  // Os browsers exigem que cada push mostre uma notificação (userVisibleOnly).
  // O ponto no ícone da app instalada também é pedido aqui; a app acerta o número quando abre.
  const badge = self.navigator && typeof self.navigator.setAppBadge === 'function'
    ? self.navigator.setAppBadge().catch(() => {})
    : Promise.resolve();

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: data.body || '',
        icon: '/icon-192.png',
        tag: data.tag || undefined,
        data: { url },
      }),
      badge,
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) {
        try {
          await open.focus();
          if (typeof open.navigate === 'function') {
            await open.navigate(target);
            return;
          }
        } catch {
          // cai para abrir uma janela nova
        }
      }
      await self.clients.openWindow(target);
    })()
  );
});
