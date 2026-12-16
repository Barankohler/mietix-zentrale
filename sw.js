/* Mietix: Seite auch ohne Internet (31.10.2026). Netz zuerst, Speicher ohne Netz oder wenn das Netz länger als 3 Sekunden braucht. */
/* Stufe 2b (16.12.2026), Speicher zuerst beim Seitenwechsel: Liegt eine Kopie der Seite auf dem Handy, die jünger als 12 Stunden ist, kommt sie sofort.
   Das Netz holt im Hintergrund die neue Fassung für das nächste Öffnen, die Seite meldet dann wie bisher „Neue Version da“. Neu laden geht immer zuerst ins Netz.
   Ältere Kopie oder keine: wie bisher Netz zuerst, nach 3 Sekunden die Kopie. Daten (Supabase) werden nie zwischengespeichert. */
const C="mietix-seiten-1",FRISCH=12*3600*1000;
const alter=m=>{const t=Date.parse((m&&m.headers&&m.headers.get("date"))||"");return isNaN(t)?Infinity:Date.now()-t};
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",e=>e.waitUntil(self.clients.claim()));
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET")return;const u=new URL(r.url);
  if(/supabase\.co$/.test(u.hostname))return;
  if(!(u.origin===self.location.origin||/fonts\.(googleapis|gstatic)\.com$|jsdelivr\.net$|unpkg\.com$|cdnjs\.cloudflare\.com$/.test(u.hostname)))return;
  if(r.cache==="no-store"||r.cache==="force-cache")return;   // Versionsprüfung der Seite selbst nicht stören
  const glatt=u.origin+u.pathname,seite=r.mode==="navigate"&&u.origin===self.location.origin;
  /* Stufe 2b: bei Seiten zuerst die Kopie ohne „?…“ (die ist seit 16.12.2026 immer die neueste), sonst wie bisher */
  const ausSpeicher=()=>(seite?caches.match(glatt):Promise.resolve()).then(m=>m||caches.match(r,{ignoreSearch:u.origin===self.location.origin})).then(m=>m||caches.match(glatt));
  /* Ablegen im Speicher: der Helfer bleibt wach, bis die Kopie wirklich liegt (sonst beendet das iPhone ihn mitten im Schreiben) */
  const ablegen=paare=>{const p=caches.open(C).then(c=>Promise.all(paare.map(x=>c.put(x[0],x[1])))).catch(()=>{});try{e.waitUntil(p)}catch(x){}return p};
  /* Seiten zusätzlich ohne „?…“ ablegen: so ist die Kopie für jeden Aufruf der Seite frisch */
  const holen=()=>fetch(r).then(res=>{if(res&&(res.ok||res.type==="opaque")){const paare=[[r,res.clone()]];if(seite&&res.ok&&!res.redirected&&r.url!==glatt)paare.push([glatt,res.clone()]);ablegen(paare)}return res});
  if(r.mode==="navigate"){const neuLaden=r.cache==="reload"||r.cache==="no-cache";
    // Seitenaufruf bei schlechtem Netz (Tiefgarage, Übergabe): nach 3 Sekunden die Kopie vom Handy zeigen, das Netz holt im Hintergrund weiter (31.10.2026)
    const wieBisher=()=>new Promise(ok=>{const netz=holen();let fertig=false;const gib=x=>{if(!fertig&&x){fertig=true;ok(x)}};
      const t=setTimeout(()=>ausSpeicher().then(gib),3000);
      netz.then(res=>{clearTimeout(t);gib(res)}).catch(()=>{clearTimeout(t);ausSpeicher().then(m=>{gib(m||Response.error());if(!m&&!fertig){fertig=true;ok(Response.error())}})});
      try{e.waitUntil(netz.catch(()=>{}))}catch(x){}});
    if(!seite||neuLaden){e.respondWith(wieBisher());return}
    /* Speicher zuerst: frische Kopie (nur aus dem eigenen Speicher C, jünger als 12 Stunden) sofort; dahinter fragt das Netz am Zwischenspeicher des Browsers vorbei nach der neuen Fassung */
    e.respondWith(caches.open(C).then(c=>c.match(glatt)).catch(()=>null).then(m=>{
      if(m&&alter(m)<FRISCH){const p=fetch(glatt,{cache:"no-cache"}).then(res=>{if(res&&res.ok&&!res.redirected)return ablegen([[glatt,res]])}).catch(()=>{});try{e.waitUntil(p)}catch(x){}return m}
      return wieBisher()}));
    return}
  e.respondWith(holen().catch(()=>ausSpeicher().then(m=>m||Response.error())))});
