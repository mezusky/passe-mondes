// Passe-Mondes : notifications « un boss est là » (seulement pour les joueurs qui les ont demandées).
// Ce fichier ne met rien en cache et ne touche pas au chargement du site.
const API = 'https://passe-mondes.mezusky.workers.dev';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  e.waitUntil((async () => {
    let title = 'Un nouveau boss est arrivé !'; let body = 'Viens porter tes 30 attaques avec la communauté.'; let icon = 'img/app/icone-192.png';
    try {
      const r = await fetch(API + '/api/boss?reel=1', { cache: 'no-store' });
      const b = (await r.json()).boss;
      if (b && b.status === 'active' && !b.errant) {
        title = `${b.name} est arrivé !`;
        body = b.video && b.video.title ? `Réveillé par la vidéo : ${b.video.title}` : b.special ? 'Un boss spécial : XP doublée et un butin en plus.' : body;
        icon = `img/boss/${b.kind}.webp`;
      }
    } catch { /* hors ligne : message simple */ }
    await self.registration.showNotification(title, { body, icon, tag: 'pm-boss', data: { url: './#combat' } });
  })());
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const url = new URL((e.notification.data && e.notification.data.url) || './#combat', self.registration.scope).href;
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const t = tabs.find((c) => c.url.startsWith(self.registration.scope));
    if (t) { await t.focus(); try { await t.navigate(url); } catch { /* */ } return; }
    await self.clients.openWindow(url);
  })());
});
