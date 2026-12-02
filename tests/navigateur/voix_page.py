# Test navigateur (Playwright) : voix incarnée + voix neuronale (07a). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/voix_page.py DOSSIER PORT
# Le serveur audio de Pollinations est SIMULÉ (réponse WAV valide) : on vérifie la chaîne d'Aiko, pas leur service.
import asyncio, http.server, threading, functools, json, time, sys, struct
from urllib.parse import unquote
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8856
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:520], '[%ds]' % (time.time() - T0), flush=True)
def wav(sec=0.4, sr=8000):
    n = int(sec * sr); data = b'\x00\x00' * n
    return b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 1, sr, sr * 2, 2, 16) + b'data' + struct.pack('<I', len(data)) + data
APPELS = []; MODE = {'statut': 200}
async def route_audio(route):
    req = route.request; APPELS.append({'url': unquote(req.url), 'auth': req.headers.get('authorization', '')})
    if MODE['statut'] != 200: await route.fulfill(status=MODE['statut'], body='refusé'); return
    await route.fulfill(status=200, content_type='audio/wav', body=wav())
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'])
        ctx = await br.new_context(viewport={'width': 400, 'height': 480}); pg = await ctx.new_page(); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.route('https://gen.pollinations.ai/audio/**', route_audio)
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');localStorage.setItem('aiko.memsem','0');localStorage.setItem('aiko.voice','1')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
        for _ in range(150):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.VOIX)"): break
        await pg.evaluate("()=>{ window.__norender=1; window.__nogest=1; }")
        texte = "Je sors du tapis de course et franchement je suis contente parce que j'ai tenu tout le fractionné sans m'arrêter une seule fois, tu te rends compte ? Bon, on en parle."

        # 1 sans clé : aucun appel réseau, voix du navigateur modulée par son corps
        a = await pg.evaluate("""async(tx)=>{ const T=__T; localStorage.removeItem('aiko.polkey'); T.EFFORT.fr=15; const p=T.voixNeuronalePossible(); await T.speak(tx); return {possible:p} }""", texte)
        ok('sans clé Pollinations : jamais d\'appel au service, voix du navigateur', a['possible'] is False and len(APPELS) == 0, json.dumps(a))

        # 2 avec clé, essoufflée : appel avec la clé, texte DIT découpé en groupes de souffle, vitesse de lecture = celle voulue par son corps
        b = await pg.evaluate("""async(tx)=>{ const T=__T; localStorage.setItem('aiko.polkey','sk_test_aiko'); T.VOIX.pol.coupeJusqua=0; T.VOIX.pol.echecs=0; T.EFFORT.fr=34; await T.speak(tx);
          await new Promise(r=>setTimeout(r,600)); return {prosodie:T.VOIX.dernier, echecs:T.VOIX.pol.echecs, lecture:T.playerRef().playbackRate, hauteurGardee:T.playerRef().preservesPitch} }""", texte)
        ap = APPELS[-1] if APPELS else {}
        ok('avec clé : voix neuronale appelée avec la clé en en-tête (jamais dans l\'URL) et une voix féminine', ap and ap.get('auth') == 'Bearer sk_test_aiko' and 'sk_test' not in ap.get('url', '') and 'voice=shimmer' in ap.get('url', ''), json.dumps(ap, ensure_ascii=False)[:300])
        ok('essoufflée : le texte DIT porte des pauses de souffle (les mots, eux, sont intacts)', '…' in ap.get('url', '') and 'fractionné' in ap.get('url', ''), ap.get('url', '')[:260])
        ok('la prosodie de son corps est appliquée au son : essoufflée → lecture plus rapide (= débit voulu), timbre préservé', b['prosodie'] and b['prosodie']['souffle'] and b['prosodie']['rate'] > 1.03 and abs(b['lecture'] - b['prosodie']['rate']) < 0.001 and b['hauteurGardee'] is True and b['echecs'] == 0, json.dumps(b))

        # 3 clé refusée (402) : repli immédiat sur la voix du navigateur, et on n'insiste pas pendant une heure
        MODE['statut'] = 402; n0 = len(APPELS)
        c = await pg.evaluate("""async(tx)=>{ const T=__T; T.VOIX.pol.coupeJusqua=0; T.EFFORT.fr=15; await T.speak(tx); const coupe=T.VOIX.pol.coupeJusqua-Date.now(); const p=T.voixNeuronalePossible(); await T.speak('Deuxième phrase.'); return {coupe_min:Math.round(coupe/60000), possible_apres:p} }""", texte)
        ok('clé refusée (402) : repli sur la voix du navigateur, pause d\'une heure, pas de second appel', c['coupe_min'] >= 55 and c['possible_apres'] is False and len(APPELS) == n0 + 1, json.dumps(c))
        MODE['statut'] = 200
        ok('aucune erreur de page', not errs, errs[:5])
        print('RESULTAT', sum(R), '/', len(R)); await br.close()
asyncio.run(main())
