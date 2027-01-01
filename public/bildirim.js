// Android tarayıcıları bildirimi yalnız servis çalışanından gösterir (src/web/bildirimler.ts). Önbellek tutmaz.
self.addEventListener('notificationclick', (o) => {
  o.notification.close();
  o.waitUntil(self.clients.matchAll({ type: 'window' }).then((p) => (p[0] ? p[0].focus() : self.clients.openWindow('/'))));
});
