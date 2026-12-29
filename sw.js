const C='skor-3f047e8aa5';
const F=['./', 'index.html', 'fonts.css', 'manifest.webmanifest', 'icon-192-91a788a3.png', 'icon-512-91a788a3.png', 'icon-maskable-91a788a3.png', 'apple-touch-icon-91a788a3.png', 'fonts/FiraSans-400-greek.woff2', 'fonts/FiraSans-400-latin.woff2', 'fonts/FiraSans-500-greek.woff2', 'fonts/FiraSans-500-latin.woff2', 'fonts/FiraSans-600-greek.woff2', 'fonts/FiraSans-600-latin.woff2', 'fonts/FiraSansCondensed-600-greek.woff2', 'fonts/FiraSansCondensed-600-latin.woff2', 'fonts/FiraSansCondensed-800-greek.woff2', 'fonts/FiraSansCondensed-800-latin.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  if(e.request.mode==='navigate'){const u=new URL(e.request.url),sc=new URL(self.registration.scope);
    if(u.origin!==sc.origin||(u.pathname!==sc.pathname&&u.pathname!==sc.pathname+'index.html')){e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));return}
    e.respondWith(fetch(e.request,{cache:'no-cache'}).then(res=>{const cp=res.clone();if(res.ok)caches.open(C).then(c=>c.put('index.html',cp));return res.ok?res:caches.match('index.html').then(r=>r||res)}).catch(()=>caches.match('index.html')));return}
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{const cp=res.clone();if(res.ok&&new URL(e.request.url).origin===location.origin)caches.open(C).then(c=>c.put(e.request,cp));return res}).catch(()=>caches.match('index.html'))));
});
