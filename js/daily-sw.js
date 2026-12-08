/* Displays notifications requested by an open Abay page; not remote Web Push. */
self.addEventListener('install', function (event) { event.waitUntil(self.skipWaiting()); });
self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  var target = new URL('../#/hikmet', self.location.href).href;
  event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async function (clients) {
    for (var c of clients) {
      var url = new URL(c.url);
      if (url.origin === self.location.origin && (url.pathname === '/' || url.pathname === '/index.html')) {
        await c.navigate(target); return c.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
