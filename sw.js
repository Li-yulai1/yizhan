/* 易占演示可视化 · 手机版 Service Worker
 * 离线可用：缓存主页面 + manifest + 图标，断网也能打开当 App 用。
 * YY7 修复：导航请求改为「网络优先」——每次先取网络新版，取到就更新缓存，
 * 取不到才回退缓存（旧版缓存优先策略导致手机一直看不到新版 index.html）。
 * CACHE_NAME 升级为 v2：activate 时自动清理 v1 旧缓存，强制手机重新拉新版。
 */
const CACHE_NAME = 'yizhan-mobile-v2';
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

// 回退到主页面（断网且无缓存时的兜底）
function fallbackPage(event) {
  return caches.match('./可视化手机版.html').then(function (resp) {
    return resp || caches.match('./');
  });
}

self.addEventListener('fetch', function (event) {
  // 仅处理同源 GET 请求
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== location.origin) return;

  // ===== 导航请求（打开页面）：网络优先 =====
  // 每次先取网络新版；取到就更新缓存（手机能看到最新 index.html）；
  // 网络失败（断网）才回退缓存。
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).then(function (resp) {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        }
        return resp;
      }).catch(function () {
        return fallbackPage(event);
      })
    );
    return;
  }

  // ===== 非导航请求（manifest / 图标 / 静态资源）：缓存优先 =====
  // 命中缓存直接返回；未命中再取网络并回填。
  event.respondWith(
    caches.match(event.request).then(function (cached) {
      if (cached) return cached;
      return fetch(event.request).then(function (resp) {
        if (resp && resp.status === 200 && resp.type === 'basic') {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(event.request, copy); });
        }
        return resp;
      }).catch(function () {
        // 断网且无缓存：导航请求回退到主页面（此处一般不会走到）
        if (event.request.mode === 'navigate') {
          return fallbackPage(event);
        }
      });
    })
  );
});
