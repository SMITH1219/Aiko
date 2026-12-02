# Test navigateur (Playwright) : routines d'assistante (11a) dans la vraie page. Usage : python3 build.py --test ; python3 tests/navigateur/routines_page.py DOSSIER [PORT]
# L'agenda Google est SIMULÉ (TOOLS.mcp remplacé) : on vérifie la chaîne d'Aiko, pas le service de Google.
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8857
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:600], '[%ds]' % (time.time() - T0), flush=True)
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 400, 'height': 480}, timezone_id='Asia/Bangkok'); pg = await ctx.new_page(); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');localStorage.setItem('aiko.memsem','0');localStorage.setItem('aiko.voice','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
        for _ in range(150):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.ROUT)"): break
        await pg.evaluate("()=>{ window.__norender=1; window.__nogest=1; }")
        await pg.wait_for_timeout(3000)
        dits = "()=>[...document.querySelectorAll('#log .ai, #log .msg.ai, #log [data-who=ai]')].map(x=>x.textContent)"
        async def dire(txt):
            await pg.fill('#chat-input', txt); await pg.press('#chat-input', 'Enter'); await pg.wait_for_timeout(1500)
            return await pg.evaluate("()=>{ const l=document.querySelector('#log'); return l ? l.lastElementChild.textContent : '' }")

        # 1 commande tapée : routine créée sur place (sans passer par le cerveau)
        r1 = await dire('Fais-moi un briefing chaque matin à 7h30')
        rt = await pg.evaluate("()=>__T.lifeRef().routines")
        ok('« briefing chaque matin à 7h30 » : compris sur place, routine enregistrée', rt and rt[0]['type'] == 'brief' and rt[0]['rec']['h'] == 7 and rt[0]['rec']['m'] == 30 and '7h30' in r1, json.dumps([r1, rt], ensure_ascii=False))

        # 2 rappel récurrent écrit par Aiko (balise) puis sonnerie : il revient au lieu de disparaître
        a = await pg.evaluate("""()=>{ const T=__T, L=T.lifeRef(); const r=T.parseBrain('Ok ! [rappel: tous les jours à 8h | boire un verre d\\'eau]'); T.applyLife(r);
          const x=L.reminders.find(y=>y.text.startsWith('boire')); return {rep:x&&x.rep, h:x&&new Date(x.at).getHours()} }""")
        ok('balise [rappel: tous les jours à 8h | …] → rappel récurrent à 8h', a['rep'] and a['rep']['jours'] == [0,1,2,3,4,5,6] and a['h'] == 8, json.dumps(a, ensure_ascii=False))
        await pg.evaluate("()=>{ const x=__T.lifeRef().reminders.find(y=>y.text.startsWith('boire')); x.at=Date.now()-2000; }")
        await pg.wait_for_timeout(5500)
        b = await pg.evaluate("()=>{ const x=__T.lifeRef().reminders.find(y=>y.text.startsWith('boire')); const l=[...document.querySelectorAll('#log *')].map(e=>e.textContent).filter(t=>/Petit rappel : boire/.test(t)); return {done:x.done, dansH:Math.round((x.at-Date.now())/36e5), dit:l.length>0} }")
        ok('à l\'heure : elle le dit, et le rappel est reprogrammé à demain (pas effacé)', b['dit'] and not b['done'] and 0 < b['dansH'] <= 24, json.dumps(b))

        # 3 alerte avant rendez-vous : agenda simulé, événement dans 7 minutes
        c = await pg.evaluate("""async()=>{ const T=__T, L=T.lifeRef(); const ev={ id:'e7', summary:'Réunion client', location:'Zoom', start:{ dateTime:new Date(Date.now()+7*60000).toISOString() } };
          T.TOOLS.list.push({server:'Google Calendar', name:'list_events', ro:true}); const vrai=T.TOOLS.mcp; const appels=[];
          T.TOOLS.mcp={ callTool: async(s,n,i)=>{ appels.push(i); return { payload: JSON.stringify({ summary:'moi', events:[ev] }) }; }, invalidate: async()=>{} };
          L.alerteAvant=10; await T.routAgendaMaj(); const res=T.routTick(); return {res, prochains:T.ROUT.prochains.length, tz:appels[0]&&appels[0].timeZone} }""")
        dit3 = await pg.evaluate("()=>[...document.querySelectorAll('#log *')].map(e=>e.textContent).filter(t=>/minutes : Réunion client, Zoom/.test(t)).length")
        ok('7 min avant « Réunion client » : « Dans 7 minutes : Réunion client, Zoom. »', c['res'] == 'alerte' and dit3 > 0, json.dumps(c))
        ok('l\'agenda est interrogé dans le fuseau de l\'appareil (Asia/Bangkok)', c['tz'] == 'Asia/Bangkok', json.dumps(c))

        # 4 briefing quand le cerveau est muet : composé sur place avec l'agenda (simulé), les tâches, une offre d'action
        d = await pg.evaluate("""async()=>{ const T=__T, L=T.lifeRef(); L.tasks.push({text:'envoyer la facture', done:false, at:Date.now()}); L.dernierBrief=0;
          const r=await T.routLancer('brief','demande'); const l=document.querySelector('#log').lastElementChild.textContent; return {r, l} }""")
        ok('briefing de secours : agenda + tâche + offre d\'action', d['r'] and 'Réunion client' in d['l'] and 'envoyer la facture' in d['l'] and '?' in d['l'], json.dumps(d, ensure_ascii=False))

        # 5 la routine programmée se déclenche à son heure
        e = await pg.evaluate("""()=>{ const T=__T, L=T.lifeRef(); const h=new Date(); h.setMinutes(h.getMinutes()-3,0,0);
          L.routines=[{type:'bilan', rec:{jours:[0,1,2,3,4,5,6], h:h.getHours(), m:h.getMinutes()}, cree:0, dernier:0}]; L.alertes.push('e7'); return T.routTick() }""")
        await pg.wait_for_timeout(4000)
        el = await pg.evaluate("()=>document.querySelector('#log').lastElementChild.textContent")
        ok('routine « bilan » ratée de 3 min : lancée, bilan dit', e == 'bilan' and ('bilan' in el.lower() or 'bouclé' in el), json.dumps([e, el], ensure_ascii=False))
        ok('bilan : un événement d\'aujourd\'hui renvoyé à tort par l\'agenda n\'est PAS annoncé pour demain', 'Réunion client' not in el, el)

        # 6 « mes routines »
        r6 = await dire('mes routines')
        ok('« mes routines » : liste du bilan, du rappel récurrent et de l\'alerte', 'Bilan du soir' in r6 and 'boire' in r6 and '10 min' in r6, r6)
        ok('aucune erreur de page', not errs, errs[:5])
        print('RESULTAT', sum(R), '/', len(R)); await br.close()
asyncio.run(main())
