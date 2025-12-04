// Service Worker do FIXE - app shell + fallback offline
const CACHE_SHELL = 'fixe-shell-v3';
const CACHE_RUNTIME = 'fixe-runtime-v3';
const STATIC_FILES = [
  'index.html',
  'style.css',
  'script.js',
  'manifest.webmanifest',
  'icone.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_SHELL).then((cache) =>
      cache.addAll(['./', ...STATIC_FILES.map((f) => `./${f}`)])
    )
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_SHELL && key !== CACHE_RUNTIME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Navegacao: tenta rede, volta para shell
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, true));
    return;
  }

  // Assets estaticos
  if (url.origin === location.origin && isStaticAsset(url)) {
    event.respondWith(cacheFirst(req));
    return;
  }

  // Chamadas PHP/JSON: rede primeiro, com resposta offline simples
  if (url.pathname.endsWith('.php')) {
    event.respondWith(networkFirst(req, false, true));
  }
});

function isStaticAsset(url) {
  return STATIC_FILES.some((file) => url.pathname.endsWith(file)) ||
    url.pathname === '/' ||
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html');
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE_SHELL);
  const cached = await cache.match(req);
  if (cached) {
    // Atualiza em background
    fetch(req).then((fresh) => {
      if (fresh && fresh.ok) cache.put(req, fresh.clone());
    }).catch(() => {});
    return cached;
  }
  const res = await fetch(req);
  if (res && res.ok) cache.put(req, res.clone());
  return res;
}

async function networkFirst(req, fallbackToShell = false, isApi = false) {
  const cacheName = isApi ? CACHE_RUNTIME : CACHE_SHELL;
  try {
    const res = await fetch(req);
    if (res && res.ok) {
      const cache = await caches.open(cacheName);
      cache.put(req, res.clone());
    }
    return res;
  } catch (err) {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(req);
    if (cached) return cached;
    if (fallbackToShell) return cache.match('./index.html') || cache.match('./');
    if (isApi) {
      return new Response(JSON.stringify({ erro: true, mensagem: 'Offline' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    throw err;
  }
}
