/* Public offline fallback only. Never store the main app, auth, user records,
 * AI responses, or arbitrary fetches in Cache Storage. Scope works at / and /Read-Reveal/. */
const scope = new URL(self.registration.scope);
const cachePrefix = 'rr-pwa-public-' + encodeURIComponent(scope.href) + '-';
const cacheName = cachePrefix + 'v2';
const offlineURL = new URL('assets/pwa/offline/',scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    // Hosting platforms may respond with the main SPA for a missing file.
    // Reject redirects, unexpected types, URLs and missing public-page marker.
    const response=await fetch(new Request(offlineURL,{cache:'reload',credentials:'omit',redirect:'error'}));
    if(!response.ok||response.url!==offlineURL||!/^text\/html(?:;|$)/i.test(response.headers.get('content-type')||'')) {
      throw new Error('Public offline page unavailable');
    }
    const html=await response.text();
    const marker='<meta name="rr-offline-public" content="v1">';
    if(html.length>65536||!html.includes(marker)||!html.includes('href="../../../"')||/<script\b/i.test(html)) {
      throw new Error('Public offline page failed validation');
    }
    // Absolute scoped retry URL works on a failed root/index launch and direct
    // fallback navigation, including GitHub Pages subpaths.
    const escapedRoot=scope.href.replace(/[&"<>]/g,char=>({'&':'&amp;','"':'&quot;','<':'&lt;','>':'&gt;'}[char]));
    const publicHTML=html.replace('href="../../../"','href="'+escapedRoot+'"');
    const cache=await caches.open(cacheName);
    await cache.put(offlineURL,new Response(publicHTML,{headers:{
      'Content-Type':'text/html; charset=utf-8',
      'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",
      'Cache-Control':'no-store'
    }}));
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
