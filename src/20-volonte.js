/* ---------- sa volonté dans son monde : on peut lui demander d'aller quelque part, elle peut le décider elle-même, et sa journée suit l'heure ----------
   Tout ceci marche SANS aucun modèle de langage : les demandes simples sont comprises sur place, et ses choix autonomes
   sont calculés dans la page (besoins + fatigue + heure). Quand un moteur de conversation répond, il peut en plus écrire [vie: id]. */
const VOLONTE_MOTS = {                                    // mots cherchés dans le texte SANS accents
  restaurant: /\b(restaurant|resto)\b/, bar: /\bbar\b/, magasin: /\b(magasin|boutique|superette|faire (les|des) courses)\b/,
  courir: /\b(cour(s|ir|e)|footing|jogging|tapis de course)\b/, dormir: /\b(dor[st]|dormir|couche[- ]toi|te coucher|au lit|sieste)\b/,
  canape: /\b(canape|sofa)\b/, yoga: /\b(yoga|etire(s|r|ments?)?)\b/, taichi: /\btai[- ]?chi\b/, bronzer: /\b(bronz\w*|bain de soleil|transat|bord de la piscine)\b/,
  manger: /\b(mange[rs]?|a table|dejeune[rs]?|dine[rs]?)\b/, cuisine: /\b(frigo|cuisine)\b/, jardin: /\b(jardin|terrasse)\b/, banc: /\bbanc\b/,
  fitness: /\b(fitness|musculation|salle de sport de l'annexe)\b/, studio: /\bstudio\b/, bassin: /\b(piscine interieure|bassin)\b/ };
const VOLONTE = { tTag: 0, dernier: '' };
function volontePeut() { return typeof VIE !== 'undefined' && typeof MONDE !== 'undefined' && MONDE.on && typeof NAV !== 'undefined' && NAV.pret; }
function volonteLire(texte) {                              // une demande adressée à elle → identifiant d'action, sinon null
  const t = ' ' + String(texte || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ';
  if (!/\b(arrete|stop|reviens|reste|va|vas[- ]y|allez|viens|file|monte|descends|tu peux|tu veux|peux[- ]tu|veux[- ]tu|et si tu|j'aimerais que tu|installe[- ]toi|assieds[- ]toi|allonge[- ]toi|couche[- ]toi|repose[- ]toi|fais)\b/.test(t)) return null;
  if (/\b(ne|n')\s*(va|vas|cours|dors|fais)\b.*\bpas\b/.test(t)) return null;
  for (const id in VOLONTE_MOTS) if (VOLONTE_MOTS[id].test(t)) return id;
  return /\b(arrete|stop|reviens|reste (ici|la))\b/.test(t) ? 'stop' : null;
}
function volonteFaire(id) {                                // lance (ou arrête) une activité ; renvoie vrai si elle s'y met
  if (!volontePeut()) return false; id = String(id || '').trim().toLowerCase();
  if (id === 'stop' || id === 'rien') { if (typeof vpStop === 'function') vpStop('demande'); if (VIE.act) vieFin(true); VIE.attente = 40; return true; }
  if (!VILLA_ACTIONS.some((a) => a.id === id)) return false;
  if (typeof VP !== 'undefined' && VP.act) { if (VP.act.type === 'villa' && VIE.act && VIE.act.id === id) vpCeder('demande'); else vpStop('demande'); }   // sa demande passe avant ce qu'elle faisait d'elle-même
  if (VIE.act && VIE.act.id === id) return true;
  if (currentPose !== 'front') { try { setPose('front'); } catch (_) {} }
  const ok = vieFaire(id); if (ok) VOLONTE.dernier = id; return ok;
}
function volonteOrdre(texte) { if (typeof carteOrdre === 'function' && carteOrdre(texte)) return true; const id = volonteLire(texte); return id ? volonteFaire(id) : false; }   // message de la personne
function volonteTag(x) { const n = Date.now(); if (n - VOLONTE.tTag < 4000 && VOLONTE.dernier === String(x).trim().toLowerCase()) return; VOLONTE.tTag = n; VOLONTE.dernier = String(x).trim().toLowerCase(); volonteFaire(x); }   // balise [vie: id] écrite par Aiko
function vieHeure(a, h) {                                  // sa journée suit l'heure locale : bonus de 0 à 0,6 pour l'activité a
  if (h == null) h = new Date().getHours() + new Date().getMinutes() / 60;
  const nuit = h >= 23 || h < 7, repas = (h >= 7 && h < 9) || (h >= 12 && h < 14) || (h >= 19 && h < 21);
  if (nuit) return a.id === 'dormir' ? 0.6 : a.besoin === 'forme' ? -0.4 : 0;
  if (repas && a.besoin === 'faim') return 0.4;
  if (((h >= 9 && h < 12) || (h >= 17 && h < 19)) && a.besoin === 'forme') return 0.25;
  if (h >= 14 && h < 17 && (a.id === 'bronzer' || a.id === 'jardin')) return 0.2;
  if (h >= 21 && a.id === 'canape') return 0.3;
  return 0;
}
function volontePhrase() {                                 // ce qu'elle peut décider, pour sa pensée
  if (!volontePeut()) return '';
  return 'Tu vis dans ta villa et tu t\'y déplaces vraiment. Pour aller faire quelque chose, écris une seule balise [vie: identifiant] (ou [vie: stop]) : ' + VILLA_ACTIONS.map((a) => a.id + ' = ' + a.nom).join(' ; ') + '. Si on te le demande, vas-y tout de suite, sans discuter ni remettre à plus tard ; sinon tu peux aussi le décider toi-même, selon ton envie, ta fatigue et l\'heure.';
}
