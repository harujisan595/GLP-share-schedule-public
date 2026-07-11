const CACHE_NAME = 'share-schedule-demo-v1';
const ASSETS = [
  'index.html',
  'css/style.css',
  'js/app.js',
  'js/common.js',
  'manifest.json',
  'images/icon-192.png',
  'images/icon-512.png'
];

// インストール時にキャッシュ
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        return cache.addAll(ASSETS);
      })
      .then(() => self.skipWaiting())
  );
});

// アクティベート時に古いキャッシュをクリーンアップ
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// フェッチ処理 (Cache-First / Network Fallback)
self.addEventListener('fetch', event => {
  // 外部CDN (SheetJSなど) やローカルファイルをキャッシュ
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then(response => {
          // 有効なレスポンスかつHTTP/HTTPSプロトコルの場合のみキャッシュに追加
          if (response && response.status === 200 && response.type === 'basic' && event.request.url.startsWith('http')) {
            const responseToCache = response.clone();
            caches.open(CACHE_NAME).then(cache => {
              cache.put(event.request, responseToCache);
            });
          }
          return response;
        }).catch(() => {
          // オフライン時のフォールバック
        });
      })
  );
});
