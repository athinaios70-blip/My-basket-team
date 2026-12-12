const C='skor-a9c069690b';
const F=['./', 'index.html', 'fonts.css', 'manifest.webmanifest', 'icon-192-4704a10c.png', 'icon-512-4704a10c.png', 'icon-maskable-4704a10c.png', 'apple-touch-icon-4704a10c.png', 'fonts/FiraSans-400-greek.woff2', 'fonts/FiraSans-400-latin.woff2', 'fonts/FiraSans-500-greek.woff2', 'fonts/FiraSans-500-latin.woff2', 'fonts/FiraSans-600-greek.woff2', 'fonts/FiraSans-600-latin.woff2', 'fonts/FiraSansCondensed-600-greek.woff2', 'fonts/FiraSansCondensed-600-latin.woff2', 'fonts/FiraSansCondensed-800-greek.woff2', 'fonts/FiraSansCondensed-800-latin.woff2'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  if(e.request.mode==='navigate'){e.respondWith(fetch(e.request,{cache:'no-cache'}).then(res=>{const cp=res.clone();if(res.ok)caches.open(C).then(c=>c.put('index.html',cp));return res}).catch(()=>caches.match('index.html')));return}
  e.respondWith(caches.match(e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request).then(res=>{const cp=res.clone();if(res.ok&&new URL(e.request.url).origin===location.origin)caches.open(C).then(c=>c.put(e.request,cp));return res}).catch(()=>caches.match('index.html'))));
});
