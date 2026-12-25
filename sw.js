/* Garde l'application sur l'appareil : elle s'ouvre sans Internet */
const V='cartes-8498ee1b67',F=["./", "cards.js", "bougies.js", "marche.js", "regles.js", "graphe.js", "manifest.webmanifest", "onest.woff2", "icone-180.png", "icone-192.png", "icone-512.png"];
addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'})))).then(()=>skipWaiting())));
addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('cartes-')&&x!==V).map(x=>caches.delete(x)))).then(()=>clients.claim())));
addEventListener('fetch',e=>{if(e.request.method==='GET'&&new URL(e.request.url).origin===location.origin)e.respondWith(caches.match(e.request.mode==='navigate'?'./':e.request,{ignoreSearch:true}).then(r=>r||fetch(e.request)))});
