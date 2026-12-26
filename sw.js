// 홈 화면 앱용 오프라인 저장
// 페이지는 항상 인터넷에서 새로 받아오고(최신 일정), 신호가 없거나 4초 넘게 느리면 저장해 둔 걸 보여줍니다.
// 글꼴(Google Fonts)은 한 번 받으면 저장해 두고 씁니다. Google 지도는 저장하지 않아요 (오프라인이면 간이 지도로 바뀜).
// 지하철 경로는 페이지의 "오프라인 저장" 버튼이 localStorage에 따로 저장합니다.
const CACHE = 'nyc-trip-v3';
const FONTS = 'nyc-trip-fonts-v1';
const FILES = ['./', 'index.html', 'checklist.html', 'sos.html', 'english.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 글꼴: 저장본 먼저 (글꼴 파일은 바뀌지 않음)
  if (FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      try {
        const res = await fetch(req);
        if (res.ok || res.type === 'opaque') c.put(req, res.clone());
        return res;
      } catch (err) {
        return Response.error();
      }
    }));
    return;
  }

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
