# Test navigateur (Playwright) : notifications (11b + sw.src.js) dans la vraie page, avec le vrai service worker.
# Usage : python3 build.py --test ; python3 tests/navigateur/notif_page.py DOSSIER [PORT]  (le test écrit DOSSIER/sw.js depuis sw.src.js)
import asyncio, http.server, threading, functools, json, time, sys, os
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8858
SRC = os.path.join(os.path.dirname(__file__), '..', '..', 'sw.src.js')
open(os.path.join(ROOT, 'sw.js'), 'w', encoding='utf-8').write(open(SRC, encoding='utf-8').read().replace('__VERSION__', 'test' + str(int(time.time()))))
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:600], '[%ds]' % (time.time() - T0), flush=True)
NOTIFS = "async()=>{ const r=await navigator.serviceWorker.ready; return (await r.getNotifications()).map(n=>({t:n.title, b:n.body, tag:n.tag})) }"
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(channel='chromium', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])   # Chromium complet : le « headless shell » annonce les notifications refusées même accordées
        ctx = await br.new_context(viewport={'width': 400, 'height': 480}, timezone_id='Asia/Bangkok')
        await ctx.grant_permissions(['notifications'], origin='http://127.0.0.1:%d' % PORT)
        pg = await ctx.new_page(); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');localStorage.setItem('aiko.memsem','0');localStorage.setItem('aiko.voice','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
        for _ in range(150):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.NOTIF)"): break
        await pg.evaluate("()=>{ window.__norender=1; window.__nogest=1; }")
        sw = await pg.evaluate("async()=>{ const r=await Promise.race([navigator.serviceWorker.ready, new Promise(x=>setTimeout(()=>x(null),20000))]); return !!(r&&r.active) }")
        ok('le vrai service worker est actif', sw, sw)
        async def dire(txt):
            await pg.fill('#chat-input', txt); await pg.press('#chat-input', 'Enter'); await pg.wait_for_timeout(2500)
            return await pg.evaluate("()=>document.querySelector('#log').lastElementChild.textContent")

        # 1 commande : activation (permission accordée par le navigateur de test)
        r1 = await dire('active les notifications')
        a = await pg.evaluate("()=>({on:__T.lifeRef().notifs, act:__T.notifActives()})")
        ok('« active les notifications » : activé et expliqué', a['on'] and a['act'] and 'activé' in r1, json.dumps([r1, a], ensure_ascii=False))
        r0 = await pg.evaluate("()=>[__T.notifCommande('je veux comprendre les notifications push'), __T.notifCommande('les notifs de mon téléphone sont nulles')]")
        ok('phrase qui parle de notifications sans les demander : pas une commande', r0 == [None, None], r0)

        # 2 page en arrière-plan : le rappel part en notification (pas à voix haute)
        b = await pg.evaluate("""async()=>{ const T=__T, L=T.lifeRef(); Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
          L.reminders.push({at:Date.now()-1500, text:'appeler maman', done:false}); await new Promise(r=>setTimeout(r,5500));
          const dit=[...document.querySelectorAll('#log *')].some(e=>/Petit rappel : appeler maman/.test(e.textContent));
          return {dit, done:L.reminders.find(x=>x.text==='appeler maman').done} }""")
        n2 = await pg.evaluate(NOTIFS)
        ok('arrière-plan : rappel « appeler maman » en notification, pas dit à voix haute, marqué fait', any(x['t'] == 'Aiko — petit rappel' and x['b'] == 'appeler maman' for x in n2) and not b['dit'] and b['done'], json.dumps([b, n2], ensure_ascii=False))

        # 3 arrière-plan : alerte de rendez-vous et routine programmée
        c = await pg.evaluate("""async()=>{ const T=__T, L=T.lifeRef(); L.alerteAvant=10; L.alertes=[]; T.ROUT.prochains=[{cle:'r1', t:Date.now()+6*60000, titre:'Kiné', lieu:'Sukhumvit', jour:false}];
          const a=T.routTick(); const h=new Date(); h.setMinutes(h.getMinutes()-2,0,0); L.routines=[{type:'brief', rec:{jours:[0,1,2,3,4,5,6], h:h.getHours(), m:h.getMinutes()}, cree:0, dernier:0}]; L.dernierBrief=0;
          L.tasks.push({text:'payer le loyer', done:false, at:Date.now()}); const b=T.routTick(); await new Promise(r=>setTimeout(r,2500)); return [a,b] }""")
        n3 = await pg.evaluate(NOTIFS)
        rdv = [x for x in n3 if x['t'] == 'Aiko — rendez-vous']; pj = [x for x in n3 if x['t'] == 'Aiko — ton point du jour']
        ok('arrière-plan : « Dans 6 minutes : Kiné, Sukhumvit. » en notification', c[0] == 'alerte' and rdv and rdv[0]['b'] == 'Dans 6 minutes : Kiné, Sukhumvit.', json.dumps([c, rdv], ensure_ascii=False))
        ok('arrière-plan : la routine envoie le point du jour composé (tâche incluse)', c[1] == 'brief' and pj and 'payer le loyer' in pj[0]['b'], json.dumps(pj, ensure_ascii=False))
        await pg.evaluate("()=>{ delete document.hidden; }")

        # 4 planning écrit pour le service worker, puis rattrapage « page fermée » (même code que le réveil périodique)
        d = await pg.evaluate("""async()=>{ const T=__T, L=T.lifeRef(), now=Date.now(); const h=new Date(now-20*60000);
          L.reminders.push({at:now-30*60000, text:'prendre ses vitamines', done:false, rep:{jours:[0,1,2,3,4,5,6], h:h.getHours(), m:h.getMinutes()}});
          L.follow=[{text:'Son entretien chez Agoda.', at:now-60000, done:false, raised:0}];
          T.ROUT.prochains=[{cle:'e9', t:now+25*60000, titre:'Dîner avec Léa', lieu:'', jour:false}]; L.alerteAvant=30; L.routines=[];
          await T.notifPlanning(); const c=await caches.open('aiko-planning'); const p=await (await c.match('planning.json')).json();
          await c.put('sw-etat.json', new Response(JSON.stringify({derniere:now-3600e3, vues:[], initiative:''})));
          const reg=await navigator.serviceWorker.ready; const ask=(m)=>new Promise(r=>{ const ch=new MessageChannel(); ch.port1.onmessage=e=>r(e.data); reg.active.postMessage(m,[ch.port2]); });
          const r1=await ask({aiko:'rattraper', now}); const r2=await ask({aiko:'rattraper', now:now+60000});
          return {planning:{rappels:p.rappels.length, suivis:p.suivis.length, ev:p.evenements.length}, r1, r2} }""")
        corps = [x['corps'] for x in d['r1']] if isinstance(d['r1'], list) else []
        ok('planning écrit pour le service worker (rappels, rendez-vous, sujets à suivre)', d['planning']['rappels'] >= 1 and d['planning']['suivis'] == 1 and d['planning']['ev'] == 1, json.dumps(d['planning']))
        ok('page fermée : le rappel récurrent passé est rattrapé (« À …h… : prendre ses vitamines »)', any('prendre ses vitamines' in c and c.startswith('À ') for c in corps), json.dumps(d['r1'], ensure_ascii=False))
        ok('page fermée : rendez-vous dans 25 min annoncé', any('Dîner avec Léa' in c for c in corps), corps)
        ok('page fermée : son initiative — « Je repense à ton entretien chez Agoda… tu me racontes ? » (adressé à lui)', 'Je repense à ton entretien chez Agoda… tu me racontes ?' in corps, corps)
        ok('deuxième réveil : rien en double', d['r2'] == [], json.dumps(d['r2'], ensure_ascii=False))
        r9 = await dire('désactive les notifications')
        ok('« désactive les notifications »', 'plus de notifications' in r9 and not await pg.evaluate("()=>__T.notifActives()"), r9)
        ok('aucune erreur de page', not errs, errs[:5])
        print('RESULTAT', sum(R), '/', len(R)); await br.close()
asyncio.run(main())
