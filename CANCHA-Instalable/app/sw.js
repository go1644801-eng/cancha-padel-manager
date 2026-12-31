const CACHE_NAME='cancha-padel-manager-v3-4-5-themes1';
const paths=['./','index.html','admin.html','web-manager.css','web-manager.js','sync-manager.js','themes.js','appearance-init.js','appearance.js','manager-themes.css','hdmi-themes.css','hdmi-protocol.js','hdmi-remote.js','hdmi-remote.css','qr-admin.svg','pantalla.html','pantalla.css','pantalla.js','club-brand.js','club-settings.js','club-settings.css','update-ui.js','updates.css','icons/club-3mas1.png','compartir.css','compartir.js','conexion-tv.js','conexion-tv-sdk.js','deporte.js','torneo-ui.js','torneo.css','publicacion.js','firebase-cloud.js','grilla.js','qr-tv.svg','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE_NAME).then(c=>c.addAll(paths)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('cancha-padel-manager-')&&k!==CACHE_NAME).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request,u=new URL(req.url);
  if(req.method!=='GET'||u.origin!==location.origin)return;
  if(!paths.some(path=>new URL(path,self.registration.scope).pathname===u.pathname))return;
  e.respondWith(fetch(req).catch(async()=> (await caches.open(CACHE_NAME)).match(req,{ignoreSearch:true})));
});
