const CACHE_NAME = 'catfishpro-v3';
const ASSETS = ['/', '/index.html', '/beroh-addon.js', '/manifest.json', '/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  // ไม่แคช API เพื่อให้ข้อมูลผู้ใช้และฟาร์มเป็นปัจจุบันเสมอ
  if (url.pathname.startsWith('/api/')) return;

  const isSameOrigin = url.origin === self.location.origin;
  const isCodeAsset =
    req.mode === 'navigate' ||
    url.pathname === '/' ||
    url.pathname.endsWith('.html') ||
    url.pathname.endsWith('.js');

  if (isCodeAsset) {
    // Network-First สำหรับ .html และ .js เพื่อให้ได้โค้ดเวอร์ชันล่าสุดทันที
    event.respondWith(
      fetch(req, isSameOrigin ? { cache: 'no-store' } : undefined)
        .then((res) => {
          if (res && res.status === 200 && isSameOrigin) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((cached) => cached || (req.mode === 'navigate' ? caches.match('/index.html') : undefined))
        )
    );
    return;
  }

  // สำหรับไฟล์ static อื่นๆ (icon, manifest ฯลฯ) ใช้ Cache-First และอัปเดตเมื่อมีเน็ต
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      });
    })
  );
});
