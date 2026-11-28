// Service worker PronostBet : l'app s'ouvre sans internet (pages, styles, scripts et bibliothèque Supabase gardés en cache).
// Pages, scripts et styles du site : copie en cache servie tout de suite, mise à jour en arrière-plan (la nouvelle version s'applique au chargement suivant). Les données (Supabase, SportScore) ne sont jamais mises en cache ici :
// le dashboard enregistre lui-même sa dernière liste de matchs sur le téléphone.
const V="pronostbet-v58";
const SB="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js";
const FONTS="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,800&family=Hanken+Grotesk:wght@400;500;700&display=swap";
const PAGES=["index.html","auth.html","telecharger.html","dashboard.html","historique.html","match.html","sport.html","legal.html","conditions.html","confidentialite.html","regles.html","mentions-legales.html","jeu-responsable.html","reglages.html","balance.html","retrait.html","abonnement.html","actualites.html","favoris.html"];
const FILES=["config.js","firebase-config.js","push.js","i18n.js","menu.js","nav.js","maj.js","pwa.js","splash.js","cards.js","ads.js","sportscore.js","ticker.js","ticker.css","matchview.js","matchview.css","predview.css","style.css","theme.css","news.css","news-white.css","manifest.webmanifest","icons/icon-192.png","telecharger-hero.jpg","icons/icon-512.png"];
const EXT=[SB,FONTS];

self.addEventListener("install",e=>{
  e.waitUntil((async()=>{
    const c=await caches.open(V);
    await Promise.all(PAGES.concat(FILES).map(u=>c.add(u).catch(()=>{})));
    await Promise.all(EXT.map(u=>fetch(u,{mode:"no-cors"}).then(r=>c.put(u,r)).catch(()=>{})));
    await self.skipWaiting()
  })())
});

self.addEventListener("activate",e=>{
  e.waitUntil(
    caches.keys()
      .then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x))))
      .then(()=>self.clients.claim())
  )
});

self.addEventListener("fetch",e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=="GET")return;
  if(/\/version\.json$/.test(u.pathname))return;
  if(/\.apk$/i.test(u.pathname))return;

  if(u.origin!==location.origin){
    if(r.url===SB||u.hostname==="fonts.googleapis.com"||u.hostname==="fonts.gstatic.com"){
      e.respondWith(caches.match(r).then(m=>{
        const net=fetch(r).then(res=>{
          if(res.ok||res.type==="opaque"){
            const cp=res.clone();
            caches.open(V).then(c=>c.put(r,cp))
          }
          return res
        }).catch(()=>m);
        return m||net
      }));
    }
    return;
  }

  const key=u.origin+u.pathname;
  const net=()=>fetch(r).then(res=>{
    if(res.ok){
      const cp=res.clone();
      caches.open(V).then(c=>c.put(key,cp))
    }
    return res
  });

  e.respondWith(caches.match(key).then(m=>{
    if(m){
      e.waitUntil(net().catch(()=>{}));
      return m
    }
    return net().catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||(r.mode==="navigate"?caches.match("dashboard.html"):Response.error())))
  }))
});

// Notifications push
self.addEventListener("push",e=>{
  let j={};
  try{
    j=e.data?e.data.json():{}
  }catch(_){
    try{
      j={title:"PronostBet",body:e.data.text()}
    }catch(__){}
  }

  const d=Object.assign({},j.notification||{},j.data||{},(j.title||j.body)?{title:j.title,body:j.body}:{});
  const ok=u=>/^https:\/\//i.test(u||"")||/^(icons\/|\/icons\/)/.test(u||"")?u:undefined;

  e.waitUntil(self.registration.showNotification(d.title||"PronostBet",{
    body:d.body||"",
    icon:ok(d.icon)||"icons/icon-192.png",
    badge:"icons/icon-192.png",
    image:ok(d.image),
    tag:d.tag||undefined,
    renotify:!!d.tag,
    lang:"fr",
    data:{url:d.url||"dashboard.html"}
  }))
});

// Clic sur notification
self.addEventListener("notificationclick",e=>{
  e.notification.close();
  let u;
  try{
    u=new URL((e.notification.data&&e.notification.data.url)||"dashboard.html",self.registration.scope)
  }catch(_){
    u=new URL("dashboard.html",self.registration.scope)
  }
  if(u.origin!==self.location.origin)u=new URL("dashboard.html",self.registration.scope);

  e.waitUntil(clients.matchAll({type:"window",includeUncontrolled:true}).then(async cs=>{
    for(const c of cs){
      if(new URL(c.url).origin!==u.origin)continue;
      try{
        await c.focus();
        if("navigate" in c){
          await c.navigate(u.href)
        }
        return
      }catch(_){}
    }
    return clients.openWindow(u.href)
  }))
});