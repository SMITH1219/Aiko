/* ══ ELLE COMPREND CE QUI MARCHE AVEC LUI (31 déc., à partir du document « Raison causale » qu'il a envoyé) ══
   Le document décrit un moteur pour un autre programme (TypeScript, base SQLite, fichiers src/aiko.ts qui n'existent pas ici).
   Ce qui est repris, réécrit pour cette page (code et mémoire sur l'appareil, aucun modèle) :
   - chaque chose qu'elle fait D'ELLE-MÊME (revenir sur un projet, repartir de la dernière fois, faire un lien, taquiner) est notée
     avec le moment de la journée ;
   - sa réaction à lui juste après (dans les dix minutes) est lue : bien reçu, mal reçu, ou rien de net ;
   - une croyance par geste et par moment, mise à jour comme dans le document : Beta(2,2), confiance = a / (a + b) ;
   - elle s'en sert : un geste mal reçu au moins trois fois (confiance sous 0,35) est arrêté à ce moment-là ; elle le retente une
     fois au bout de sept jours (c'est l'« expérience » du document) et garde ce que ça donne ;
   - « tes hypothèses » dit ce qu'elle a compris, avec les comptes.
   Non repris : les « hypothèses » à confiance fixe (0,35 / 0,40 / 0,30) du document, qui ne viennent d'aucune observation.
   Réglage : localStorage aiko.causal = '0' pour couper. */
const CAUS = { dern: null, memo: { k: '', at: 0, r: null } };
const causOn = () => { try { return localStorage.getItem('aiko.causal') !== '0'; } catch (_) { return true; } };
const CAUS_NOM = { rappel: 'revenir sur ce que tu avais prévu', bonjour: 'repartir de ce que tu me disais la dernière fois', lien: 'faire le lien avec une confidence', taquine: 'te taquiner sur ce qui revient' };
const CAUS_MOMENT = { matin: 'le matin', aprem: 'l\'après-midi', soir: 'le soir', nuit: 'la nuit' };
function causMoment(t) { const h = new Date(t || Date.now()).getHours(); return h >= 5 && h < 12 ? 'matin' : h >= 12 && h < 18 ? 'aprem' : h >= 18 && h < 23 ? 'soir' : 'nuit'; }
function causEdges() { const d = complLire(); if (!d.caus || typeof d.caus !== 'object') d.caus = {}; return d.caus; }
function causConf(e) { return e ? e.a / (e.a + e.b) : 0.5; }
/* a-t-elle le droit de refaire ce geste maintenant ? */
function causPeut(action) {
  if (!causOn()) return true; const e = causEdges()[action + '@' + causMoment()]; if (!e) return true;
  if (e.a + e.b >= 7 && causConf(e) < 0.35) { if (Date.now() - (e.der || 0) > 7 * 86400000) { e.essai = Date.now(); complGarder(); return true; } return false; }
  return true;
}
function causNote(action) { if (causOn()) CAUS.dern = { action, at: Date.now(), m: causMoment() }; }
function causObserve(action, m, bon) {
  const E = causEdges(), k = action + '@' + m, e = E[k] = E[k] || { a: 2, b: 2, n: 0 };
  if (bon) e.a++; else e.b++; e.n++; e.der = Date.now(); if (e.essai) { e.essaiOk = bon ? 1 : 0; delete e.essai; }
  complGarder(); window.__caus = { k, a: e.a, b: e.b, conf: +causConf(e).toFixed(2) }; return e;
}
const CAUS_MAL = /(^|[^a-zà-ÿ])(non|nan|pas [çc]a|pas maintenant|pas le temps|pas envie|arr[êe]te|laisse|l[âa]che[- ]moi|tu te trompes|on s'en fout|je m'en fous|change de sujet|veux pas en parler|pas en parler|tu m'[ée]nerves|tu me saoules|c'est lourd|oublie)(?![a-zà-ÿ])/i;
const CAUS_BIEN = /(^|[^a-zà-ÿ])(oui|ouais|merci|exactement|c'est [çc]a|grave|carr[ée]ment|bien vu|tu as raison|t'as raison|justement|en effet)(?![a-zà-ÿ])/i;
{ const _f = complRappel; complRappel = function () { if (!causPeut('rappel')) return ''; const r = _f.apply(this, arguments); if (r) causNote('rappel'); return r; }; }
{ const _f = sensBonjour; sensBonjour = function () { if (!causPeut('bonjour')) return ''; const r = _f.apply(this, arguments); if (r) causNote('bonjour'); return r; }; }
{ const _f = sensLien; sensLien = function () { if (!causPeut('lien')) return ''; const r = _f.apply(this, arguments); if (r) causNote('lien'); return r; }; }
{ const _f = complTaquine; complTaquine = function () { if (!causPeut('taquine')) return ''; const r = _f.apply(this, arguments); if (r) causNote('taquine'); return r; }; }
{ const _clK = cerveauLocal; cerveauLocal = function (t, brut) {
    const k = String(t || '') + '\u0001' + String(brut || ''), now = Date.now();
    if (k === CAUS.memo.k && now - CAUS.memo.at < 4000) return CAUS.memo.r !== undefined ? CAUS.memo.r : _clK.apply(this, arguments);
    let r;
    try { const D = CAUS.dern, s = String(brut || t || '').trim();
      if (causOn() && D && s && now - D.at > 400) { CAUS.dern = null;
        const pasFait = D.action === 'rappel' && /(pas encore|pas eu le temps|pas fait|pas pu|j'ai oubli[ée]|plus tard|toujours pas|pas trouv[ée] le temps)/i.test(s), fait = D.action === 'rappel' && !pasFait && /(je l'ai fait|c'est fait|c'est bon|c'est r[ée]gl[ée]|j'ai (appel|envoy|fini|rang|termin|publi|fait)|oui[, ].*fait|nickel)/i.test(s);
        if (now - D.at < 600000 && pasFait) { r = { reply: complDire(['Pas grave. Qu\'est-ce qui t\'a retenu ?', 'Ça arrive. C\'est le temps qui a manqué, ou l\'envie ?', 'D\'accord. C\'est toujours d\'actualité, ou tu laisses tomber ?']), expr: 'relaxed', conf: 0.9, fil: 'ecoute', compl: true }; try { filNoter(r); } catch (_) {} }   // « pas encore » répond à sa question : ce n'est pas un refus qu'elle en parle
        else if (now - D.at < 600000 && fait) { causObserve(D.action, D.m, true); r = { reply: complDire(['Bien joué. Une chose de moins dans la tête. Ça s\'est passé comme tu voulais ?', 'Voilà qui est fait. Tu te sens plus léger, ou il reste une suite ?', 'Je suis contente que ce soit derrière toi. C\'était aussi pénible que prévu ?']), expr: 'happy', conf: 0.9, fil: 'detailPos', compl: true }; try { filNoter(r); } catch (_) {} }
        else if (now - D.at < 600000 && s.length <= 240) { const mal = CAUS_MAL.test(s) && s.length < 80, bien = !mal && (CAUS_BIEN.test(s) || s.length >= 25);
          if (mal || bien) { const e = causObserve(D.action, D.m, bien);
            if (mal) { const stop = e.a + e.b >= 7 && causConf(e) < 0.35;
              r = { reply: complDire(['D\'accord, je laisse ça.', 'Ok, pas maintenant. Je n\'insiste pas.', 'Compris. On n\'en parle pas.']) + (stop ? ' Et je retiens : ' + CAUS_MOMENT[D.m] + ', j\'arrête de ' + CAUS_NOM[D.action] + '.' : '') + ' ' + complDire(['Dis-moi plutôt ce que tu veux, là.', 'De quoi tu as envie de parler ?', 'Je te suis : c\'est toi qui mènes.']), expr: 'relaxed', conf: 0.9, compl: true }; } } } } } catch (_) { r = undefined; }
    if (r === undefined) { CAUS.memo = { k, at: now, r: undefined }; r = _clK.apply(this, arguments); }
    CAUS.memo = { k, at: now, r }; return r;
  }; }
{ const _rlK = reflexeLocal; reflexeLocal = function (t) {
    try { const n = String(t || '').trim().toLowerCase().replace(/\s*[?.!]+$/, '');
      if (/^(tes hypoth[èe]ses|ce que tu as compris de moi|qu'as[- ]tu compris de moi|ce qui marche avec moi)$/.test(n)) { const E = causEdges(), L = [];
        for (const k of Object.keys(E)) { const e = E[k], [a, m] = k.split('@'), bons = e.a - 2, mauv = e.b - 2, c = causConf(e); if (!e.n) continue;
          L.push(complMaj(CAUS_NOM[a] || a) + ', ' + (CAUS_MOMENT[m] || m) + ' : bien reçu ' + bons + ' fois, mal reçu ' + mauv + ' fois (confiance ' + c.toFixed(2).replace('.', ',') + ')'
            + (e.a + e.b >= 7 && c < 0.35 ? ' — j\'ai arrêté ; je retenterai une fois, sept jours après le dernier refus' : e.essaiOk === 1 ? ' — retenté après une pause, bien reçu' : '')); }
        return L.length ? 'Ce que j\'ai compris de ce qui marche avec toi, d\'après tes réactions. ' + L.join('. ') + '.' : 'Je n\'ai encore rien observé : je note ta réaction chaque fois que je fais quelque chose de moi-même (revenir sur un projet, faire un lien, te taquiner), et je m\'ajuste.'; } } catch (_) {}
    return _rlK.apply(this, arguments);
  }; }
