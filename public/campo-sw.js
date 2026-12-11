/* OneMedia Campo: faz a tela /campo abrir sem sinal.
 * Só controla /campo (escopo). Não guarda respostas da API: as ordens e as fotos
 * pendentes ficam no IndexedDB do app. Arquivos com hash (/assets/) vêm do cache. */
const CACHE = 'onemedia-campo-v1';
const MATCH = { ignoreVary: true };

async function cacheShell() {
  const cache = await caches.open(CACHE);
  const res = await fetch('/index.html', { cache: 'no-store' });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put('/index.html', res);
  const urls = new Set(['/route-restore.js', '/favicon.png', '/campo-icon-192.png']);
  for (const m of html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)) urls.add(m[1]);
  await Promise.all([...urls].map((u) => cache.add(u).catch(() => undefined)));
}

self.addEventListener('install', (event) => {
  event.waitUntil(cacheShell().catch(() => undefined).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('onemedia-campo-') && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

// A página manda a lista de arquivos que carregou (inclui os pedaços lazy da tela).
self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'CACHE_URLS' && Array.isArray(data.urls)) {
    event.waitUntil(
      caches.open(CACHE).then((cache) =>
        Promise.all(
          data.urls
            .filter((u) => typeof u === 'string' && u.startsWith(self.location.origin + '/'))
            .map((u) => cache.match(u).then((hit) => hit || cache.add(u).catch(() => undefined))),
        ),
      ),
    );
  }
  if (data.type === 'REFRESH_SHELL') event.waitUntil(cacheShell().catch(() => undefined));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API e CDN: direto na rede

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('/index.html', copy)).catch(() => undefined);
          }
          return res;
        })
        .catch(async () => (await caches.match('/index.html', MATCH)) || Response.error()),
    );
    return;
  }

  if (url.pathname.startsWith('/assets/') || /\.(png|ico|svg|webmanifest|js|css)$/.test(url.pathname)) {
    if (url.pathname === '/version.json') return;
    event.respondWith(
      caches.match(req, MATCH).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok && url.pathname.startsWith('/assets/')) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
            }
            return res;
          }),
      ),
    );
  }
});
