// ---- 📱 Ouvrir Aiko sur le téléphone : QR code à scanner (disponible quand la page vient du serveur Aiko) ----
(function () {
  const b = document.getElementById('btn-phone'); if (!b) return;
  b.addEventListener('click', async () => {
    let d = null;
    try { const r = await fetch((SERVER || '') + '/api/phone', { cache: 'no-store' }); if (r.ok) d = await r.json(); } catch (_) {}
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(10,8,12,.86);display:flex;align-items:center;justify-content:center;padding:18px';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;color:#18101a;border-radius:18px;padding:18px;max-width:340px;width:100%;text-align:center;font:14px/1.4 system-ui,sans-serif';
    if (!d) {
      box.innerHTML = '<b>Disponible avec l\'application sur ton PC</b><p>Lance Aiko avec <i>Lancer-Aiko.bat</i> : ce bouton affichera alors un code à scanner avec ton téléphone.</p>';
    } else {
      box.innerHTML = '<b>Scanne avec l\'appareil photo du téléphone</b>'
        + '<div style="margin:12px auto;width:230px;height:230px">' + (d.svg || '') + '</div>'
        + '<p style="margin:6px 0;font-size:12px;color:#555">Même Wi‑Fi que le PC. Puis « Ajouter à l\'écran d\'accueil ».</p>'
        + '<a href="' + d.url + '" style="display:block;word-break:break-all;font-size:12px;color:#7a2a6a">' + d.url + '</a>';
      const sv = box.querySelector('svg'); if (sv) { sv.style.width = '100%'; sv.style.height = '100%'; }
    }
    const x = document.createElement('button'); x.textContent = 'Fermer'; x.type = 'button';
    x.style.cssText = 'margin-top:12px;padding:9px 22px;border:0;border-radius:10px;background:#18101a;color:#fff;font-size:14px';
    x.onclick = () => ov.remove(); box.appendChild(x); ov.appendChild(box); ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    document.body.appendChild(ov);
  });
})();

// ---- 🧠 Cerveau d'Aiko : état réel de ses modules + choix de son moteur ----
(function () {
  const b = document.getElementById('btn-brain'); if (!b) return;
  b.textContent = '🧠 Cerveau d\'Aiko';
  const PRESETS_B = [
    ['Pollinations (sans clé)', 'https://text.pollinations.ai/openai', 'openai-fast'],
    ['OpenRouter (clé gratuite)', 'https://openrouter.ai/api/v1', 'mistralai/mistral-small-3.2-24b-instruct'],
    ['Gemini (clé gratuite Google AI Studio)', 'https://generativelanguage.googleapis.com/v1beta/openai', 'gemini-3.5-flash'],
    ['Groq (clé gratuite)', 'https://api.groq.com/openai/v1', 'openai/gpt-oss-120b'],   // llama-3.3-70b-versatile arrêté par Groq le 16 août 2026 (changelog officiel)
    ['DeepSeek (clé)', 'https://api.deepseek.com/v1', 'deepseek-chat'],
    ['Grok / xAI (clé payante)', 'https://api.x.ai/v1', 'grok-4.7'],
    ['Kimi / Moonshot (clé)', 'https://api.moonshot.ai/v1', 'kimi-k2-0711-preview'],
    ['LLM7 (sans clé : mets « unused »)', 'https://api.llm7.io/v1', 'gpt-oss:20b'],
    ['Pollinations (ta clé pk_)', 'https://gen.pollinations.ai/v1', 'openai-fast'],
    ['LM Studio (sur ton ordi)', 'http://localhost:1234/v1', 'local-model'],
    ['Ollama (sur ton ordi)', 'http://localhost:11434/v1', 'llama3.2'],
  ];
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function stats() {
    const B = brainState(), now = Date.now(), h = [];
    const sec = (t, body) => h.push('<div style="margin:10px 0 4px;font-weight:700">' + t + '</div>' + body);
    const usingBrain = cap.sample ? 'Claude (dans l\'app Claude)' : (ownOk && !DIRECT) ? 'ton serveur' : 'ses propres moteurs (sans Claude)';
    h.push('<div style="font-size:12px;color:#555">Elle pense en ce moment avec : <b>' + esc(usingBrain) + '</b> · ' + (B.turns || 0) + ' messages analysés</div>');
    sec('Lexa — moteurs', '<table style="width:100%;font-size:12px;border-collapse:collapse">' + engineList().map((e) => { const st = B.eng[e.id] || {}; const pause = st.until > now;
      return '<tr><td>' + esc(e.name) + '</td><td style="text-align:right">' + (st.ok || 0) + ' ✓ · ' + (st.fail || 0) + ' ✗' + (st.ms ? ' · ' + (st.ms / 1000).toFixed(1) + ' s' : '') + '</td><td style="text-align:right;color:' + (pause ? '#b3261e' : st.ok ? '#1b7a3a' : '#777') + '">' + (pause ? 'en pause' : st.ok ? 'actif' : 'pas encore essayé') + '</td></tr>' + (st.err && !st.ok ? '<tr><td colspan=3 style="color:#999;font-size:11px">' + esc(st.err) + '</td></tr>' : ''); }).join('') + '</table>');
    const tot = Object.values(B.dom).reduce((a, v) => a + v, 0);
    const doms = Object.entries(B.dom).filter((x) => x[1] > 0.05).sort((x, y) => y[1] - x[1]).slice(0, 6);
    sec('DomainProfiler — ce qui compte pour toi', doms.length ? doms.map(([k, v]) => { const p = Math.round(100 * v / (tot || 1)); return '<div style="font-size:12px">' + esc(DOMAINS[k].n) + ' <span style="color:#777">' + p + ' %</span><div style="height:6px;background:#eee;border-radius:3px"><div style="height:6px;width:' + p + '%;background:#d5560f;border-radius:3px"></div></div></div>'; }).join('') : '<div style="font-size:12px;color:#777">Pas encore assez de messages.</div>');
    const sat = Object.entries(B.sat);
    sec('Kaizen — tes 👍 / 👎 par domaine', sat.length ? '<div style="font-size:12px">' + sat.map(([k, v]) => esc(DOMAINS[k] ? DOMAINS[k].n : 'Conversation perso') + ' : ' + (v.up || 0) + ' 👍 · ' + (v.down || 0) + ' 👎').join('<br>') + '</div>' : '<div style="font-size:12px;color:#777">Réagis avec 👍 / 👎 sous ses réponses.</div>');
    sec('Guardian — protection', '<div style="font-size:12px">' + B.guard.n + ' intervention' + (B.guard.n > 1 ? 's' : '') + (B.guard.log.length ? '<br>' + B.guard.log.slice(-3).reverse().map((g) => '· ' + esc(g.k) + ' : ' + esc(g.w)).join('<br>') : '') + '</div>');
    sec('Missions', B.missions.length ? '<div style="font-size:12px">' + B.missions.slice(-5).reverse().map((m) => '· ' + esc(m.goal) + ' — <b>' + esc(m.status) + '</b> (' + m.steps.filter((x) => x.status === 'fait').length + '/' + m.steps.length + ' étapes)').join('<br>') + '</div>' : '<div style="font-size:12px;color:#777">Écris « mission : … » pour lui confier un objectif : elle planifie, exécute, vérifie et corrige chaque étape.</div>');
    const cp = Object.entries(B.comp || {}).sort((x, y) => y[1] - x[1]).slice(0, 6);
    sec('Compétences — méthodes les plus utilisées', cp.length ? '<div style="font-size:12px">' + cp.map(([k, v]) => esc(COMPS[k] ? COMPS[k].n : k) + ' ' + v).join(' · ') + '</div>' : '<div style="font-size:12px;color:#777">2 toujours actives (raisonnement, fiabilité) + jusqu\'à 4 choisies selon ton message.</div>');
    const C = B.cur || { log: [], auto: false };
    sec('Curriculum — ce qu\'elle a étudié seule', '<div style="font-size:12px">' + (C.log.length ? C.log.slice(-5).reverse().map((x) => (x.ok ? '✓ ' : '· ') + esc(x.t) + ' — ' + esc(x.note)).join('<br>') : 'Rien étudié pour l\'instant.') + '<br><button id="b-study" type="button" style="margin:8px 0;padding:7px 12px;border:1px solid #d5560f;border-radius:14px;background:#fff;color:#d5560f;font-size:12px">Étudier maintenant</button> <label style="font-size:12px"><input id="b-auto" type="checkbox"' + (C.auto !== false ? ' checked' : '') + '> apprendre seule toutes les 20 min (page ouverte)</label></div>');
    return h.join('');
  }
  b.addEventListener('click', () => {
    const c = directCfg();
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(10,8,12,.86);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;color:#18101a;border-radius:18px;padding:16px;max-width:420px;width:100%;font:14px/1.4 system-ui,sans-serif;margin:auto';
    const inp = 'width:100%;box-sizing:border-box;padding:9px;margin:4px 0 10px;border:1px solid #ccc;border-radius:8px;font:14px system-ui';
    box.innerHTML = '<b style="font-size:16px">🧠 Cerveau d\'Aiko</b><div id="b-stats">' + stats() + '</div>'
      + '<hr style="border:0;border-top:1px solid #eee;margin:14px 0"><b>Ton moteur</b><p style="margin:6px 0;font-size:12px;color:#555">Facultatif. S\'il est réglé, Lexa l\'essaie en premier ; sinon elle utilise ses moteurs gratuits. Ses limites sont celles du moteur choisi.</p><div id="pr" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px"></div>'
      + '<label>Adresse</label><input id="b-url" style="' + inp + '"><label>Modèle</label><input id="b-model" style="' + inp + '"><label>Clé (laisser vide si aucune)</label><input id="b-key" type="password" autocomplete="off" style="' + inp + '">'
      + '<button id="b-test" type="button" style="width:100%;padding:8px;margin:-4px 0 6px;border:1px solid #2e7d32;border-radius:10px;background:#fff;color:#2e7d32;font-size:13px">🔌 Tester ce moteur (sans rien enregistrer)</button><div id="b-test-res" style="font-size:12px;line-height:1.45;margin:0 0 10px"></div>' + '<button id="b-add" type="button" style="width:100%;padding:8px;margin:-4px 0 10px;border:1px solid #d5560f;border-radius:10px;background:#fff;color:#d5560f;font-size:13px">＋ Ajouter aussi comme moteur supplémentaire</button>'
      + '<div id="b-extra" style="font-size:12px;margin-bottom:10px"></div>'
      + '<label>Clé Pollinations (gratuite sur enter.pollinations.ai) : débloque les grands modèles (openai-large, gemini-large, deepseek-pro) et lève la limite d\'une demande toutes les 30 s</label><input id="b-pk" type="password" autocomplete="off" style="' + inp + '">'
      + '<label>Clé Gemini (gratuite sur aistudio.google.com) : le meilleur moteur gratuit, passe en tête</label><input id="b-gem" type="password" autocomplete="off" style="' + inp + '">'
      + '<label>Clé Groq (gratuite sur console.groq.com) : le plus rapide, prend le relais</label><input id="b-groq" type="password" autocomplete="off" style="' + inp + '">'
      + '<label>Clé Grok / xAI (payante à l\'usage, console.x.ai) : si tu en mets une, Grok passe devant tous les autres</label><input id="b-xai" type="password" autocomplete="off" style="' + inp + '">'
      + '<label>Clé Jina (facultative : vraie recherche web, gratuite sur jina.ai)</label><input id="b-jina" type="password" autocomplete="off" style="' + inp + '">'
      + '<label style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input id="b-on" type="checkbox"> Penser avec ses propres moteurs (sans serveur ni Claude)</label>'
      + '<label>Rôle de Claude (dans l\'app Claude)</label><select id="b-mode" style="' + inp + '"><option value="internet">Ses moteurs internet d\'abord, Claude seulement en secours</option><option value="hybride">Hybride : Claude pour la compétence, ses moteurs internet dès qu\'il refuse ou échoue</option><option value="jamais">Jamais Claude</option></select>'
      + '<div style="border:1px solid #ccc;border-radius:10px;padding:8px;margin-bottom:10px"><div style="font-weight:600;font-size:13px;margin-bottom:4px">Son propre moteur (sur l\'appareil, sans clé)</div><div id="b-pr-etat" style="font-size:12px;margin-bottom:6px"></div>'
      + '<div style="display:flex;gap:6px;margin-bottom:6px"><select id="b-pr-mode" style="flex:1;font-size:12px;padding:4px"><option value="dabord">Il pense d\'abord avec</option><option value="relais">En relais des autres</option><option value="off">Désactivé</option></select><select id="b-pr-taille" style="flex:1;font-size:12px;padding:4px"><option value="auto">Taille : selon l\'appareil</option><option value="petit">Petit (≈ 0,5 Go)</option><option value="fort">Fort (≈ 1,4 Go, PC)</option><option value="tresfort">Très fort (≈ 2,8 Go, PC avec WebGPU)</option><option value="perso">Modèle au choix (ci-dessous)</option></select></div>'
      + '<input id="b-pr-modele" placeholder="Modèle au choix : auteur/dépôt Hugging Face (ONNX pour Transformers.js)" autocomplete="off" style="' + inp + '">'
      + '<button id="b-pr-go" type="button" style="width:100%;padding:8px;border:0;border-radius:10px;background:#5b2a86;color:#fff;font-size:13px">Installer / charger son moteur</button></div>'
      + '<div style="display:flex;gap:8px;margin-bottom:10px"><button id="b-exp" type="button" style="flex:1;padding:8px;border:1px solid #555;border-radius:10px;background:#fff;color:#18101a;font-size:13px">⬇ Exporter les réglages</button><button id="b-imp" type="button" style="flex:1;padding:8px;border:1px solid #555;border-radius:10px;background:#fff;color:#18101a;font-size:13px">⬆ Importer</button></div>'
      + '<div id="b-imp-zone" style="display:none;margin-bottom:10px"><input id="b-imp-file" type="file" accept=".json,application/json" style="font-size:12px;margin-bottom:6px"><textarea id="b-imp-txt" placeholder="…ou colle ici le texte exporté" style="' + inp + 'height:64px;font-size:12px"></textarea><button id="b-imp-ok" type="button" style="width:100%;padding:8px;border:0;border-radius:10px;background:#2e7d32;color:#fff;font-size:13px">Appliquer</button></div>'
      + '<div style="display:flex;gap:8px"><button id="b-ok" type="button" style="flex:1;padding:10px;border:0;border-radius:10px;background:#d5560f;color:#fff;font-size:14px">Enregistrer</button><button id="b-x" type="button" style="padding:10px 16px;border:0;border-radius:10px;background:#18101a;color:#fff;font-size:14px">Fermer</button></div>';
    ov.appendChild(box); document.body.appendChild(ov);
    const g = (id) => box.querySelector('#' + id);
    g('b-url').value = c.url; g('b-model').value = c.model; g('b-key').value = c.key || ''; g('b-on').checked = DIRECT; g('b-mode').value = modeCerveau();
    try { g('b-pk').value = localStorage.getItem('aiko.polkey') || ''; g('b-gem').value = localStorage.getItem('aiko.gemkey') || ''; g('b-groq').value = localStorage.getItem('aiko.groqkey') || ''; g('b-xai').value = localStorage.getItem('aiko.xaikey') || ''; g('b-jina').value = localStorage.getItem('aiko.jinakey') || ''; } catch (_) {}
    const xs = () => { try { return JSON.parse(localStorage.getItem('aiko.engines')) || []; } catch (_) { return []; } };
    const drawExtra = () => { const L = xs(); g('b-extra').innerHTML = L.length ? '<b>Moteurs supplémentaires</b> (Lexa les essaie tous)<br>' + L.map((x, i) => esc(x.name || 'Moteur') + ' · ' + esc(x.model) + ' <button type="button" data-rm="' + i + '" style="border:0;background:none;color:#b3261e;cursor:pointer">✕</button>').join('<br>') : '';
      g('b-extra').querySelectorAll('[data-rm]').forEach((bt) => bt.onclick = () => { const L2 = xs(); L2.splice(+bt.dataset.rm, 1); try { localStorage.setItem('aiko.engines', JSON.stringify(L2)); } catch (_) {} drawExtra(); g('b-stats').innerHTML = stats(); wireCur(); }); };
    g('b-test').onclick = async () => {
      const bt = g('b-test'), out = g('b-test-res'); bt.disabled = true; out.textContent = 'Test en cours…';
      try { const r = await testerMoteur({ url: g('b-url').value.trim(), model: g('b-model').value.trim(), key: g('b-key').value.trim() }); out.innerHTML = r.lignes.map(esc).join('<br>') + (r.ok ? '<br><span style="color:#666">Rien n\'est enregistré : appuie sur Enregistrer pour l\'utiliser.</span>' : ''); }
      catch (e) { out.textContent = '❌ ' + (e && e.message || e); } finally { bt.disabled = false; }
    };
    g('b-add').onclick = () => { const u = g('b-url').value.trim(), m = g('b-model').value.trim(); if (!u || !m) { showToast('Adresse et modèle requis'); return; }
      const nm = (PRESETS_B.find((p) => p[1] === u) || [u.replace(/^https?:\/\//, '').split('/')[0]])[0];
      const L = xs(); if (!L.some((x) => x.url === u && x.model === m)) L.push({ name: nm, url: u, model: m, key: g('b-key').value.trim() }); try { localStorage.setItem('aiko.engines', JSON.stringify(L)); } catch (_) {}
      drawExtra(); g('b-stats').innerHTML = stats(); wireCur(); showToast('Moteur ajouté : Lexa l\'essaiera aussi'); };
    PRESETS_B.forEach(([n, u, m]) => { const p = document.createElement('button'); p.type = 'button'; p.textContent = n; p.style.cssText = 'padding:6px 10px;border:1px solid #d5560f;border-radius:14px;background:#fff;color:#d5560f;font-size:12px'; p.onclick = () => { g('b-url').value = u; g('b-model').value = m; }; g('pr').appendChild(p); });
    const wireCur = () => {
      g('b-auto').onchange = () => { const q = brainState(); q.cur = q.cur || { log: [], auto: false }; q.cur.auto = g('b-auto').checked; brainSave(q); };
      g('b-study').onclick = async () => { g('b-study').disabled = true; g('b-study').textContent = 'Elle étudie…'; await studyOnce(null, true); g('b-stats').innerHTML = stats(); wireCur(); };
    };
    wireCur(); drawExtra();
    // Export / import des réglages du cerveau (moteurs, clés, mode) : le stockage est propre à chaque adresse
    // (artefact, github.io, APK) — ce fichier les porte de l'une à l'autre. Les notes de Lexa (aiko.brain) voyagent aussi.
    const REGL = ['aiko.direct', 'aiko.directOn', 'aiko.engines', 'aiko.polkey', 'aiko.gemkey', 'aiko.groqkey', 'aiko.xaikey', 'aiko.jinakey', 'aiko.cerveau', 'aiko.brain', 'aiko.polModels'];
    g('b-exp').onclick = async () => {
      const o = { aiko: 'reglages-cerveau', date: new Date().toISOString(), reglages: {} };
      try { for (const k of REGL) { const v = localStorage.getItem(k); if (v !== null) o.reglages[k] = v; } } catch (_) {}
      const txt = JSON.stringify(o, null, 1);
      let copie = false; try { await navigator.clipboard.writeText(txt); copie = true; } catch (_) {}
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = 'aiko-reglages-cerveau.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); } catch (_) {}
      showToast(Object.keys(o.reglages).length + ' réglage(s) exporté(s)' + (copie ? ' (fichier + presse-papiers)' : ' (fichier)'));
    };
    g('b-imp').onclick = () => { const z = g('b-imp-zone'); z.style.display = z.style.display === 'none' ? 'block' : 'none'; };
    g('b-imp-file').onchange = () => { const f = g('b-imp-file').files && g('b-imp-file').files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { g('b-imp-txt').value = String(r.result || ''); }; r.readAsText(f); };
    g('b-imp-ok').onclick = () => {
      let o = null; try { o = JSON.parse(g('b-imp-txt').value); } catch (_) {}
      const R = o && o.aiko === 'reglages-cerveau' && o.reglages && typeof o.reglages === 'object' ? o.reglages : null;
      if (!R) { showToast('Ce n\'est pas un export de réglages Aiko'); return; }
      let n = 0; try { for (const k of REGL) if (typeof R[k] === 'string') { localStorage.setItem(k, R[k]); n++; } } catch (_) {}
      try { localStorage.removeItem('aiko.sansClaude'); } catch (_) {}
      const c2 = directCfg(); g('b-url').value = c2.url; g('b-model').value = c2.model; g('b-key').value = c2.key || '';
      try { g('b-on').checked = localStorage.getItem('aiko.directOn') === '1'; g('b-pk').value = localStorage.getItem('aiko.polkey') || ''; g('b-gem').value = localStorage.getItem('aiko.gemkey') || ''; g('b-groq').value = localStorage.getItem('aiko.groqkey') || ''; g('b-xai').value = localStorage.getItem('aiko.xaikey') || ''; g('b-jina').value = localStorage.getItem('aiko.jinakey') || ''; } catch (_) {}
      g('b-mode').value = modeCerveau(); drawExtra(); g('b-stats').innerHTML = stats(); wireCur();
      const jamais = g('b-mode').value === 'jamais'; DIRECT = IN_APP || /\.github\.io$/.test(location.host) || g('b-on').checked || jamais; if (jamais) cap.sample = null; else if (cap.claude && !cap.sample) cap.sample = cap.claude;
      try { polDecouvrir(true); } catch (_) {} setStatus(); showToast(n + ' réglage(s) importé(s) et actifs');
    };
    const prMaj = () => { try { g('b-pr-etat').textContent = propreResume(); g('b-pr-mode').value = propreMode(); g('b-pr-taille').value = _pLS('aiko.propre.taille', 'auto'); if (document.activeElement !== g('b-pr-modele')) g('b-pr-modele').value = _pLS('aiko.propre.modele', ''); } catch (_) {} };
    prMaj(); const prT = setInterval(() => { if (!document.body.contains(ov)) return clearInterval(prT); prMaj(); }, 1000);
    g('b-pr-mode').onchange = () => { try { localStorage.setItem('aiko.propre.mode', g('b-pr-mode').value); } catch (_) {} g('b-stats').innerHTML = stats(); prMaj(); };
    g('b-pr-taille').onchange = () => { try { localStorage.setItem('aiko.propre.taille', g('b-pr-taille').value); } catch (_) {} if (PROPRE.etat !== 'chargement') { propreOublier(); } prMaj(); };
    g('b-pr-modele').onchange = () => { try { localStorage.setItem('aiko.propre.modele', g('b-pr-modele').value.trim()); } catch (_) {} if (_pLS('aiko.propre.taille', 'auto') === 'perso' && PROPRE.etat !== 'chargement') propreOublier(); prMaj(); };
    g('b-pr-go').onclick = async () => { if (PROPRE.etat === 'chargement') return; if (propreMode() === 'off') { try { localStorage.setItem('aiko.propre.mode', 'dabord'); } catch (_) {} } const c = propreChoix(); showToast('Son propre moteur : ' + c.taille + ' (' + c.poids + '), téléchargé une seule fois'); await propreCharger(true); prMaj(); g('b-stats').innerHTML = stats(); };
    g('b-x').onclick = () => ov.remove(); ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    g('b-ok').onclick = () => {
      try { localStorage.setItem('aiko.direct', JSON.stringify({ url: g('b-url').value.trim(), model: g('b-model').value.trim(), key: g('b-key').value.trim() })); localStorage.setItem('aiko.directOn', g('b-on').checked ? '1' : '0'); localStorage.setItem('aiko.cerveau', g('b-mode').value); localStorage.removeItem('aiko.sansClaude');
        localStorage.setItem('aiko.polkey', g('b-pk').value.trim()); localStorage.setItem('aiko.gemkey', g('b-gem').value.trim()); localStorage.setItem('aiko.groqkey', g('b-groq').value.trim()); localStorage.setItem('aiko.xaikey', g('b-xai').value.trim()); localStorage.setItem('aiko.jinakey', g('b-jina').value.trim()); } catch (_) {}
      try { polDecouvrir(true); } catch (_) {}   // nouvelle clé : liste réelle des modèles relue tout de suite
      try { const q = brainState(); if (q.eng && q.eng.perso && q.eng.perso.aveugle) { delete q.eng.perso.aveugle; brainSave(q); } } catch (_) {}   // moteur changé : on lui redonne sa chance avec les images
      const jamais = g('b-mode').value === 'jamais'; DIRECT = IN_APP || /\.github\.io$/.test(location.host) || g('b-on').checked || jamais; if (jamais) cap.sample = null; else if (cap.claude && !cap.sample) cap.sample = cap.claude; ov.remove(); setStatus(); showToast('Cerveau enregistré');
    };
  });
})();