// 홈 화면 앱용 오프라인 저장
// 페이지는 항상 인터넷에서 새로 받아오고(최신 일정), 신호가 없거나 4초 넘게 느리면 저장해 둔 걸 보여줍니다.
// Google 지도·글꼴처럼 다른 사이트 파일은 건드리지 않아요 (오프라인이면 간이 지도로 바뀜).
const CACHE = 'nyc-trip-v1';
const FILES = ['./', 'index.html', 'checklist.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  const fresh = fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    return res;
  });
  const saved = () => caches.match(req, { ignoreSearch: true })
    .then(hit => hit || (req.mode === 'navigate' ? caches.match('./') : undefined));
  const slow = new Promise(resolve => setTimeout(resolve, 4000)).then(saved);

  e.respondWith(
    Promise.race([fresh.catch(saved), slow.then(hit => hit || fresh)])
      .then(res => res || fresh)
      .catch(() => saved().then(hit => hit || Response.error()))
  );
  e.waitUntil(fresh.catch(() => {}));
});
