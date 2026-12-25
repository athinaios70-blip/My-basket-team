import os,shutil,re,hashlib,sys
from PIL import Image,ImageDraw
src=os.path.dirname(os.path.abspath(__file__)); out=sys.argv[1]
os.makedirs(out,exist_ok=True)
_ih=hashlib.sha1(b''.join(open(f'{src}/icons/{n}','rb').read() for n in sorted(os.listdir(f'{src}/icons')))).hexdigest()[:8]
IC={n:n.replace('.png',f'-{_ih}.png') for n in ['icon-192.png','icon-512.png','icon-maskable.png','apple-touch-icon.png']}
html=open(f'{src}/index.html').read()
html=re.sub(r'<link rel="preconnect"[^>]*>\n','',html)
html=re.sub(r'<link href="https://fonts.googleapis.com[^>]*>','<link rel="stylesheet" href="fonts.css">',html)
html=html.replace('<!--PWA-->','<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon-192.png">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="My Basket Team">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">')
html=re.sub(r'<meta name="claude:search"[^>]*>\n','',html)
open(f'{out}/index.html','w').write(html)
shutil.copy(f'{src}/fonts.local.css',f'{out}/fonts.css')
shutil.copytree(f'{src}/fonts',f'{out}/fonts',dirs_exist_ok=True)
def icon(sz,pad,name):
    im=Image.new('RGB',(sz*4,sz*4),'#2a1a10');d=ImageDraw.Draw(im);S=sz*4;r=S*(0.5-pad);c=S/2
    d.ellipse([c-r,c-r,c+r,c+r],fill='#e8611a')
    d.pieslice([c-r,c-r,c+r,c+r],-90,90,fill='#c64d12')
    w=max(4,int(S*0.022))
    d.line([c-r,c,c+r,c],fill='#2a1a10',width=w);d.line([c,c-r,c,c+r],fill='#2a1a10',width=w)
    d.arc([c-r*1.9,c-r*0.92,c-r*0.35,c+r*0.92],-50,50,fill='#2a1a10',width=w)
    d.arc([c+r*0.35,c-r*0.92,c+r*1.9,c+r*0.92],130,230,fill='#2a1a10',width=w)
    im.resize((sz,sz),Image.LANCZOS).save(f'{out}/{name}')
for n in ['icon-192.png','icon-512.png','icon-maskable.png','apple-touch-icon.png']: shutil.copy(f'{src}/icons/{n}',f'{out}/{IC[n]}')
open(f'{out}/manifest.webmanifest','w').write('''{
 "name":"My Basket Team","short_name":"My Basket Team","lang":"el","start_url":"./","scope":"./","display":"standalone",
 "background_color":"#15100c","theme_color":"#2a1a10",
 "icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"},{"src":"icon-maskable.png","sizes":"512x512","type":"image/png","purpose":"maskable"}]
}''')
files=['./','index.html','fonts.css','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable.png','apple-touch-icon.png']+['fonts/'+f for f in sorted(os.listdir(f'{out}/fonts'))]
_hh=hashlib.sha1(html.encode())
for _n in sorted(os.listdir(f'{src}/icons')):_hh.update(open(f'{src}/icons/{_n}','rb').read())
h=_hh.hexdigest()[:10]
open(f'{out}/sw.js','w').write(f'''const C='skor-{h}';
const F={files!r};
self.addEventListener('install',e=>{{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))}});
self.addEventListener('activate',e=>{{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))}});
self.addEventListener('fetch',e=>{{
  if(e.request.method!=='GET')return;
  if(e.request.mode==='navigate'){{e.respondWith(fetch(e.request,{{cache:'no-cache'}}).then(res=>{{const cp=res.clone();if(res.ok)caches.open(C).then(c=>c.put('index.html',cp));return res}}).catch(()=>caches.match('index.html')));return}}
  e.respondWith(caches.match(e.request,{{ignoreSearch:true}}).then(r=>r||fetch(e.request).then(res=>{{const cp=res.clone();if(res.ok&&new URL(e.request.url).origin===location.origin)caches.open(C).then(c=>c.put(e.request,cp));return res}}).catch(()=>caches.match('index.html'))));
}});
''')
print('built',out,h)
# versioned icon names so phones never reuse an old cached icon
for _f in ['index.html','manifest.webmanifest','sw.js']:
    _t=open(f'{out}/{_f}').read()
    for _a,_b in IC.items(): _t=re.sub(r'(?<![\w-])'+re.escape(_a),_b,_t)
    open(f'{out}/{_f}','w').write(_t)
