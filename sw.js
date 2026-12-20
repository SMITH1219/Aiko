// Cache d'Aiko (généré par build.py : la version change dès qu'un fichier change).
// Gros fichiers (corps 3D, moteur, mouvements) : servis depuis le cache d'abord → réouverture instantanée, même hors ligne.
// Page : réseau d'abord (toujours la dernière version), cache en secours.
const V='aiko-d383ca2236f9', P='aiko-planning', B=self.registration.scope, CORE=['','index.html','manifest.webmanifest','icon-192.png','icon-512.png','lib/index.json'].map(p=>B+p), LOURDS=['aiko-3d.js','clips.json','model.json'].map(p=>B+p);
const HEAVY=/\/(aiko-3d\.js|clips\.json|model\.json|peau4k\.webp|business\.json|icon-\d+\.png|lib\/.+\.json|lib\/ia\/.+\.(?:js|mjs|wasm)|monde\/.+\.json)$/;
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.all(CORE.map(u=>c.add(new Request(u,{cache:'reload'})).catch(()=>0)))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x!==P).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
const put=(q,r)=>{if(r&&r.ok){const c=r.clone();caches.open(V).then(x=>x.put(q,c))}return r};
self.addEventListener('fetch',e=>{const q=e.request,u=new URL(q.url); if(q.method!=='GET'||u.origin!==location.origin)return;
  if(HEAVY.test(u.pathname)) e.respondWith(caches.open(V).then(c=>c.match(q,{ignoreSearch:true})).then(r=>r||fetch(q).then(x=>put(q,x))));
  else e.respondWith(fetch(q).then(x=>put(q,x)).catch(()=>caches.match(q,{ignoreSearch:true}).then(r=>r||(q.mode==='navigate'?caches.match(B+'index.html'):Response.error()))))});

// Notifications (11b) : un clic ramène à Aiko ; le réveil périodique (appli installée) rattrape ce qui est passé, page fermée.
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l)if(c.url.startsWith(B)&&'focus'in c)return c.focus();return self.clients.openWindow(B)}))});
const hm=t=>{const d=new Date(t),m=d.getMinutes();return d.getHours()+'h'+(m?String(m).padStart(2,'0'):'')};
function derniere(rec,a){for(let k=0;k<8;k++){const d=new Date(a);d.setDate(d.getDate()-k);d.setHours(rec.h,rec.m,0,0);if(rec.jours.includes(d.getDay())&&d.getTime()<=a)return d.getTime()}return null}
async function rattraper(now0){
  const now=now0||Date.now(),c=await caches.open(P),r=await c.match('planning.json');if(!r)return [];
  const p=await r.json(),er=await c.match('sw-etat.json'),et=er?await er.json():{derniere:0,vues:[],initiative:''};
  const depuis=Math.max(et.derniere||0,now-864e5),out=[],vu=new Set(et.vues||[]),aj=(cle,titre,corps,tag)=>{if(vu.has(cle))return;vu.add(cle);out.push({titre,corps,tag})};
  for(const x of p.rappels||[]){const t=x.rep?derniere(x.rep,now):x.at;if(t&&t>depuis&&t<=now)aj(x.cle+'@'+t,'Aiko — rappel','À '+hm(t)+' : '+x.text,'rappel')}
  for(const x of p.routines||[]){const t=derniere(x.rec,now);if(t&&t>depuis&&t<=now&&t>(x.cree||0))aj('rt:'+x.type+'@'+t,x.type==='bilan'?'Aiko — ton bilan du soir':'Aiko — ton point du jour',x.type==='bilan'?'C’est l’heure de ton bilan : ouvre-moi, je te le fais.':'C’est l’heure de ton point du jour : ouvre-moi, je te le fais.','routine-'+x.type)}
  const av=(p.alerteAvant===undefined?10:p.alerteAvant)*6e4;
  if(av>0)for(const e of p.evenements||[]){const d=e.t-now;if(d>0&&d<=Math.max(av,36e5))aj('ev:'+e.cle,'Aiko — rendez-vous',(d<=6e4?'Maintenant':'À '+hm(e.t))+' : '+e.titre+(e.lieu?', '+e.lieu:''),'rdv-'+e.cle)}
  const jour=new Date(now).toDateString();
  if(et.initiative!==jour){const s=(p.suivis||[]).find(x=>x.at<=now&&!vu.has(x.cle));if(s){const tx=String(s.text).replace(/[.!?…]+$/,''),t1=/^[A-ZÀ-Ý][a-zà-ÿ]/.test(tx)?tx[0].toLowerCase()+tx.slice(1):tx,t2=t1.replace(/^(son|sa|ses)(?=\s)/,m=>({son:'ton',sa:'ta',ses:'tes'})[m]);aj(s.cle,'Aiko','Je repense à '+t2+'… tu me racontes ?','initiative');et.initiative=jour}}
  for(const n of out)await self.registration.showNotification(n.titre,{body:n.corps,tag:n.tag,renotify:true,icon:B+'icon-192.png',badge:B+'icon-192.png',data:{url:B}});
  await c.put('sw-etat.json',new Response(JSON.stringify({derniere:now,vues:[...vu].slice(-200),initiative:et.initiative||''}),{headers:{'content-type':'application/json'}}));
  return out;
}
self.addEventListener('periodicsync',e=>{if(e.tag==='aiko-rappels')e.waitUntil(rattraper())});
self.addEventListener('message',e=>{if(e.data&&e.data.aiko==='rattraper'&&e.ports&&e.ports[0])rattraper(e.data.now).then(o=>e.ports[0].postMessage(o),x=>e.ports[0].postMessage({erreur:String(x)}))});
// Gros fichiers (corps 3D, moteur, mouvements) : mis en cache quand la PAGE a fini de les charger (message « precache »), repris dans le cache
// HTTP du navigateur (force-cache) : jamais téléchargés deux fois (mesuré : 2 × 10 Mo à la première visite quand ils étaient préchargés à l'installation).
self.addEventListener('message',e=>{if(e.data&&e.data.aiko==='precache')e.waitUntil(caches.open(V).then(c=>Promise.all(LOURDS.map(u=>c.match(u,{ignoreSearch:true}).then(r=>r||c.add(new Request(u,{cache:'force-cache'})).catch(()=>0))))))});
