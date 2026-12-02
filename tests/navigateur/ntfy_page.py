# Test navigateur (Playwright) : alertes à l'heure exacte via ntfy (11d) dans la vraie page. ntfy.sh est SIMULÉ (on vérifie ce qu'Aiko envoie).
# Usage : python3 build.py --test ; python3 tests/navigateur/ntfy_page.py DOSSIER [PORT]
import asyncio, http.server, threading, functools, json, time, sys
from urllib.parse import unquote
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8862
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time(); APP = []
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:600], '[%ds]' % (time.time() - T0), flush=True)
async def route(rt):
    q = rt.request; from urllib.parse import urlsplit, parse_qs; u = urlsplit(q.url); qs = {k: v[0] for k, v in parse_qs(u.query).items()}
    APP.append({'m': q.method, 'chemin': unquote(u.path[1:]), 'at': qs.get('at'), 'titre': qs.get('title'), 'corps': q.post_data, 'entetes_perso': [k for k in q.headers if k in ('title', 'at', 'tags', 'click')]})
    await rt.fulfill(status=200, content_type='application/json', body='{"id":"x"}', headers={'access-control-allow-origin': '*'})
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 400, 'height': 760}, timezone_id='Europe/Zurich'); pg = await ctx.new_page(); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.route('https://ntfy.sh/**', route)
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');localStorage.setItem('aiko.memsem','0');localStorage.setItem('aiko.voice','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
        for _ in range(240):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.NTFY)"): break
        async def dire(txt):
            await pg.fill('#chat-input', txt); await pg.press('#chat-input', 'Enter')
            for _ in range(40):
                await pg.wait_for_timeout(500)
                d = await pg.evaluate("()=>document.querySelector('#log').lastElementChild.textContent")
                if not d.startswith('Vous'): return d
            return d
        r0 = await pg.evaluate("()=>[__T.ntfyCommande('mon téléphone est cassé, active le wifi'), __T.ntfyCommande('mon portable sonne tout le temps')]")
        ok('phrases ordinaires sur le téléphone : pas des commandes', r0 == [None, None], r0)
        r1 = await dire('relie mon téléphone')
        tp = await pg.evaluate("()=>__T.lifeRef().ntfy")
        ok('« relie mon téléphone » : sujet secret créé, consignes données (appli ntfy, sujet, ntfy.sh)', tp and tp['on'] and tp['topic'].startswith('aiko-') and len(tp['topic']) >= 20 and tp['topic'] in r1 and 'ntfy' in r1, json.dumps([r1, tp], ensure_ascii=False))
        topic = tp['topic']
        # rappels, routine, rendez-vous → programmés à l'heure exacte
        a = await pg.evaluate("""async()=>{ const T=__T, L=T.lifeRef(), n=Date.now(); await new Promise(r=>setTimeout(r,1500));
          L.reminders.push({at:n+2*36e5, text:'appeler le notaire', done:false});
          const h=new Date(n+5*36e5); L.reminders.push({at:T.routProchaine({jours:[0,1,2,3,4,5,6],h:h.getHours(),m:h.getMinutes()},n), text:'vitamines', done:false, rep:{jours:[0,1,2,3,4,5,6],h:h.getHours(),m:h.getMinutes()}});
          L.routines=[{type:'brief', rec:{jours:[0,1,2,3,4,5,6], h:8, m:0}, cree:n, dernier:n}]; L.alerteAvant=15;
          T.ROUT.prochains=[{cle:'ev1', t:n+3*36e5, titre:'Dentiste', lieu:'Lausanne', jour:false}];
          T.NTFY.enCours=false; const b=await T.ntfySync(n); return {b, n} }""")
        posts = [x for x in APP if x['m'] == 'POST' and x['at']]
        notaire = [x for x in posts if x['corps'] == 'appeler le notaire']
        vit = [x for x in posts if x['corps'] == 'vitamines']
        brief = [x for x in posts if x['titre'] == 'Aiko — ton point du jour']
        rdv = [x for x in posts if x['titre'] == 'Aiko — rendez-vous']
        n = a['n']
        ok('rappel simple programmé à la seconde près (At = heure exacte)', len(notaire) == 1 and abs(int(notaire[0]['at']) - round((n + 2 * 3600e3) / 1000)) <= 1 and notaire[0]['chemin'].startswith(topic + '/'), json.dumps(notaire, ensure_ascii=False))
        ok('rappel quotidien : les 3 prochains jours programmés', len(vit) == 3, len(vit))
        ok('routine du matin : programmée sur 3 jours', 2 <= len(brief) <= 3, len(brief))
        ok('rendez-vous : alerte 15 min avant (« Dans 15 minutes : Dentiste, Lausanne. »)', len(rdv) == 1 and rdv[0]['corps'] == 'Dans 15 minutes : Dentiste, Lausanne.' and abs(int(rdv[0]['at']) - round((n + 3 * 3600e3 - 15 * 60e3) / 1000)) <= 1, json.dumps(rdv, ensure_ascii=False))
        nb0 = len(APP)
        b = await pg.evaluate("async()=>{ __T.NTFY.enCours=false; return await __T.ntfySync() }")
        ok('deuxième passage : rien en double', b['envoyes'] == 0 and len(APP) == nb0, json.dumps(b))
        # rappel supprimé → annulé sur ntfy
        c = await pg.evaluate("async()=>{ const L=__T.lifeRef(); L.reminders.find(x=>x.text==='appeler le notaire').done=true; __T.NTFY.enCours=false; return await __T.ntfySync() }")
        dels = [x for x in APP[nb0:] if x['m'] == 'DELETE']
        ok('rappel coché : son message programmé est annulé (DELETE)', c['annules'] == 1 and len(dels) == 1 and dels[0]['chemin'] == notaire[0]['chemin'], json.dumps([c, dels]))
        # page visible à l'approche de l'heure : annulé, c'est elle qui le dira (pas de doublon)
        nb1 = len(APP)
        d = await pg.evaluate("""async()=>{ const T=__T, L=T.lifeRef(), n=Date.now(); L.reminders.push({at:n+60*60e3, text:'sortir le chien', done:false}); T.NTFY.enCours=false; await T.ntfySync(n);
          T.NTFY.enCours=false; const r=await T.ntfySync(n+60*60e3-60000); return r }""")
        chien = [x for x in APP[nb1:] if x['m'] == 'POST' and x['corps'] == 'sortir le chien']; delc = [x for x in APP[nb1:] if x['m'] == 'DELETE']
        ok('à 1 min de l\'heure, page visible : le message ntfy est annulé (elle le dit elle-même)', len(chien) == 1 and any(x['chemin'] == chien[0]['chemin'] for x in delc), json.dumps([d, len(chien), len(delc)]))
        r2 = await dire('teste mon téléphone')
        t2 = [x for x in APP if x['m'] == 'POST' and not x['at']]
        ok('« teste mon téléphone » : un message immédiat', 'Envoyé' in r2 and len(t2) == 1 and t2[0]['chemin'] == topic, json.dumps([r2, t2], ensure_ascii=False))
        nb2 = len(APP)
        r3 = await dire('coupe mon téléphone')
        dl = [x for x in APP[nb2:] if x['m'] == 'DELETE']
        on = await pg.evaluate("()=>__T.ntfyActif()")
        ok('« coupe mon téléphone » : tout ce qui était programmé est annulé, plus rien n\'est envoyé', 'coupé' in r3 and len(dl) >= 5 and not on, json.dumps([r3, len(dl), on], ensure_ascii=False))
        ok('aucun en-tête personnalisé (titres accentués acceptés, pas de requête préalable CORS)', all(not x['entetes_perso'] for x in APP), [x['entetes_perso'] for x in APP if x['entetes_perso']][:3])
        ok('aucune erreur de page', not errs, errs[:5])
        print('RESULTAT', sum(R), '/', len(R)); await br.close()
asyncio.run(main())
