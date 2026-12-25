/* 易占演示可视化 · 手机版 Service Worker
 * 离线可用：缓存主页面 + manifest + 图标，断网也能打开当 App 用。
 */
const CACHE_NAME = 'yizhan-mobile-v1';
const ASSETS = [
  './',
  './可视化手机版.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      // cache.addAll 部分失败也不阻断安装，用逐个 add 容错
      return Promise.all(
        ASSETS.map(function (url) {
          return cache.add(url).catch(function () { /* 忽略单个失败 */ });
        })
      );
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(
        keys.filter(function (k) { return k !== CACHE_NAME; })
            .map(function (k) { return caches.delete(k); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  // 仅处理同源 GET 请求
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached; // 离线命中缓存
      return fetch(event.request).then(function (resp) {
        // 成功则回填缓存（仅同源、基本类型）
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        }
        return resp;
      }).catch(function () {
        // 断网且无缓存：导航请求回退到主页面
        if (event.request.mode === 'navigate') {
          return caches.match('./可视化手机版.html');
        }
      });
    })
  );
});
