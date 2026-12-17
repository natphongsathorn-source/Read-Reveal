/* Public offline fallback only. Never store the main app, auth, user records,
 * AI responses, or arbitrary fetches in Cache Storage. Scope works at / and /Read-Reveal/. */
const scope = new URL(self.registration.scope);
const cachePrefix = 'rr-pwa-public-' + encodeURIComponent(scope.href) + '-';
const cacheName = cachePrefix + 'v1';
const offlineURL = new URL('offline.html',scope).href;
const publicFiles = [offlineURL];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(publicFiles.map(url => new Request(url,{cache:'reload',credentials:'omit',redirect:'error'})));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>key.startsWith(cachePrefix)&&key!==cacheName).map(key=>caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request=event.request;
  if(request.method!=='GET'||request.mode!=='navigate'||request.headers.has('authorization'))return;
  const url=new URL(request.url);
  // Only clean entry-point navigations; never intercept callback URL/query,
  // Firebase helpers, APIs, subresources, or cross-origin traffic.
  if(url.origin!==scope.origin||url.search||url.hash||
    (url.pathname!==scope.pathname&&url.pathname!==new URL('index.html',scope).pathname&&url.href!==offlineURL))return;
  event.respondWith((async()=>{
    try { return await fetch(request); }
    catch {
      const cache=await caches.open(cacheName);
      return await cache.match(offlineURL)||new Response('Read & Reveal: offline. Reconnect and retry.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }
  })());
});
