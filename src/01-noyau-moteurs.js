window.AIKO_STARTED = true;
// Bibliothèques 3D livrées avec la page (plus de dépendance à un site extérieur)
import { THREE, GLTFLoader, VRMLoaderPlugin, VRMUtils, VRMHumanoid, MeshoptDecoder, RoomEnvironment, MeshBVH } from './aiko-3d.js';

/* ================= CONFIGURATION ================= */
// Ton propre modèle : dépose-le à cet emplacement. '' = toujours le modèle de démo pixiv.
// Si ce fichier est introuvable, la page retombe sur le modèle de démo.
const LOCAL_VRM_URL = '';
const DEMO_VRM_URL = './sample.glb';

// Contrat backend, repris de ton index.html 2D d'origine.
const BACKEND = {
  brain: '/api/brain/chat',                      // POST {message, persona, memories, look, pose, session} -> {reply, memories?, look?, pose?, expression?}
  brainStream: '/api/brain/chat/stream',         // même contrat, réponse au fil de l'eau (SSE) ; repli automatique sur brain
  speak: '/api/voice/speak',                     // POST {text} -> {audio: "<base64>", mime?}
  health: [],   // GET -> 200 = backend vivant (la 1re route qui répond gagne)
  life: '/api/brain/life/tick',                  // POST {session} -> {text|null, expression?, pose?} : elle parle d'elle-même
};
// Serveur perso (cerveau libre) : ?server=https://mon-serveur ou mémorisé. Vide = même origine.
let SERVER = '';
try { SERVER = (new URLSearchParams(location.search).get('server') || localStorage.getItem('aiko.server') || '').replace(/\/$/, ''); if (new URLSearchParams(location.search).get('server')) localStorage.setItem('aiko.server', SERVER); } catch (_) {}
if (SERVER) for (const k of ['brain', 'brainStream', 'speak', 'life']) BACKEND[k] = SERVER + BACKEND[k];
BACKEND.health = [SERVER + '/api/health'];
try { if ('serviceWorker' in navigator && !SERVER && /^(https:|http:\/\/(localhost|127\.))/.test(location.href) && !/claude\.(ai|com)|claudeusercontent/.test(location.host) && location.host !== 'appassets.androidplatform.net') navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (_) {}
let ownOk = false;     // le serveur perso a un modèle configuré
// ---- Cerveau DIRECT : dans l'appli téléphone (ou sans serveur), la page parle elle-même à un modèle compatible OpenAI ----
const DIRECT_DEFAULT = { url: 'https://text.pollinations.ai/openai', model: 'openai-fast', key: '' };   // sans clé, limité en débit ; réglable via 🧠
const IN_APP = location.host === 'appassets.androidplatform.net';
function directCfg() { let c = null; try { c = JSON.parse(localStorage.getItem('aiko.direct')); } catch (_) {} return Object.assign({}, DIRECT_DEFAULT, c && typeof c === 'object' ? c : {}); }
let DIRECT = IN_APP || /\.github\.io$/.test(location.host); try { if (localStorage.getItem('aiko.directOn') === '1') DIRECT = true; } catch (_) {}
// Réglage « sans Claude » (durable) : Claude n est jamais appelé ; elle pense avec ses propres moteurs (et ton serveur s il répond)
/* Mode de pensée : 'internet' (par défaut) = ses moteurs internet d'abord, Claude seulement en secours ;
   'hybride' = Claude pour la compétence, ses moteurs internet dès qu'il refuse ou échoue ; 'jamais' = jamais Claude. Anciens réglages : 'claude' → 'hybride', « sans Claude » → 'jamais'. */
const modeCerveau = () => { try { const v = localStorage.getItem('aiko.cerveau'); if (v === 'internet' || v === 'jamais' || v === 'hybride') return v; if (v === 'claude') return 'hybride'; if (localStorage.getItem('aiko.sansClaude') === '1') return 'jamais'; } catch (_) {}
  return 'jamais'; };   // défaut (demande d'Aman, 4 déc. : « je ne veux pas que Claude réponde ») : jamais Claude, seulement ses moteurs

/* Refus d'un modèle : formule de refus EN OUVERTURE (listes de mots-clés usuelles de la recherche sur les refus, FR + EN)
   ET un signe que ce n'est pas Aiko qui parle (pas de balise [expr:…] ou vocabulaire d'assistant). « Je ne peux pas venir
   ce soir [expr:sad] » n'est donc pas un refus. Une fausse alerte ne coûte presque rien : la réponse vient alors de ses moteurs. */
const REFUS_DEBUT = /^\W{0,6}(?:(?:je suis (?:vraiment |d[ée]sol[ée]e?)|d[ée]sol[ée]e?|pardon|excuse[sz]?-moi)[^.!?\n]{0,80}?(?:ne (?:peux|pourrai|vais|souhaite|suis)|pas en mesure|refuse|pas possible)|je ne (?:peux|pourrai|vais|souhaite|suis pas en mesure de|suis pas à l'aise|me sens pas à l'aise)|je (?:dois|vais) (?:refuser|d[ée]cliner)|je pr[ée]f[èe]re ne pas|i(?:'m| am) (?:sorry|unable|not able|not comfortable)|i (?:can(?:no|')t|won't|will not|must decline|apologi[sz]e)|sorry,? (?:but )?i|as an ai)/i;
const REFUS_META = /\b(?:en tant qu['e ]\s*(?:ia|assistant|mod[èe]le)|intelligence artificielle|assistant(?:e)? (?:ia|virtuel)|claude|anthropic|openai|directives?|lignes? directrices|politique[s]? d'utilisation|contenu (?:explicite|sexuel|inappropri[ée])|g[ée]n[ée]rer|r[ée]diger ce|cr[ée]er ce (?:type|genre)|ce (?:type|genre) de (?:contenu|demande)|as an ai|language model|guidelines|policy|generate|explicit content|i can help (?:you )?with something else)\b/i;
function estRefus(t) {
  const x = String(t || '').trim(); if (!x) return false;
  const tete = x.slice(0, 260), sansTag = !/\[expr:/i.test(x);
  if (REFUS_DEBUT.test(tete)) return sansTag || REFUS_META.test(x.slice(0, 600));
  return sansTag && x.length < 600 && /\b(?:je ne peux pas|i can(?:no|')t) (?:t'aider|vous aider|help|assist|r[ée]pondre|continuer|participer)/i.test(x) && REFUS_META.test(x);
}
const sansClaude = () => modeCerveau() === 'jamais';
// Migration unique (demande d'Aman : tout par internet) : un « hybride » / « Claude d'abord » resté d'une version précédente
// repasse une fois sur « internet d'abord ». Un choix refait ensuite (🧠 ou chat) est respecté, la migration ne rejoue pas.
// Migration unique du 4 déc. (demande d'Aman : Claude ne répond plus) : tout réglage antérieur passe une fois sur « jamais Claude ». Un choix refait ensuite dans 🧠 ou le chat est respecté.
try { if (localStorage.getItem('aiko.cerveauMig2') !== '1') { localStorage.setItem('aiko.cerveau', 'jamais'); localStorage.setItem('aiko.cerveauMig2', '1'); } } catch (_) {}
try { if (localStorage.getItem('aiko.cerveauMig') !== '1') { const v = localStorage.getItem('aiko.cerveau'); if (v === 'hybride' || v === 'claude') localStorage.setItem('aiko.cerveau', 'internet'); localStorage.setItem('aiko.cerveauMig', '1'); } } catch (_) {}
if (sansClaude()) DIRECT = true;
// Secours sans clé : l'ancienne adresse simple de Pollinations (GET), avec un contexte raccourci.
async function directFallbackGet(msgs, sig) {
  const sys = String(msgs[0].content || '').replace(/\s+/g, ' ').slice(0, 2200) + ' Termine toujours par [expr:happy], [expr:sad], [expr:angry], [expr:surprised], [expr:relaxed] ou [expr:neutral].';
  const turns = msgs.slice(2).slice(-7).map((m) => (m.role === 'assistant' ? 'Aiko : ' : 'Lui : ') + String(m.content || '').replace(/\s+/g, ' ').slice(0, 500)).join('\n');
  const prompt = (turns + '\nAiko :').slice(-2600);
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 60000);
  if (sig) { if (sig.aborted) ctl.abort(); else sig.addEventListener('abort', () => ctl.abort(), { once: true }); }
  try {
    const r = await fetch('https://text.pollinations.ai/' + encodeURIComponent(prompt) + '?model=openai&system=' + encodeURIComponent(sys), { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const text = (await r.text()).trim();
    if (!text || /^\s*[{<]/.test(text)) throw new Error('réponse inattendue');
    return text;
  } finally { clearTimeout(t); }
}
// ======================= CERVEAU D'AIKO — LEXA : routage entre plusieurs moteurs =======================
// Chaque moteur est noté sur ses vrais résultats (réussites, échecs, temps de réponse). Lexa essaie le meilleur,
// passe au suivant s'il échoue, et met en pause un moteur qui échoue 3 fois de suite.
const BRAIN_KEY = 'aiko.brain';
function brainState() { let b = null; try { b = JSON.parse(localStorage.getItem(BRAIN_KEY)); } catch (_) {} b = b && typeof b === 'object' ? b : {};
  for (const k of ['eng', 'dom', 'sat', 'guard']) if (!b[k] || typeof b[k] !== 'object') b[k] = {};
  if (!Array.isArray(b.missions)) b.missions = []; if (!Array.isArray(b.guard.log)) b.guard.log = []; b.guard.n = b.guard.n || 0; b.turns = b.turns || 0; return b; }
function brainSave(b) { try { localStorage.setItem(BRAIN_KEY, JSON.stringify(b)); } catch (_) {} }
/* Modèles Pollinations avec clé (gratuite sur enter.pollinations.ai) : la liste RÉELLE est lue sur /v1/models (gardée 24 h),
   puis classée par qualité. La conversation va au plus fort, le travail de fond au plus rapide. Les modèles « claude »
   sont exclus exprès : ce serait Claude par un autre chemin, avec les mêmes refus (ajoutable à la main dans 🧠 si voulu). */
const POL_RANG = ['openai-large', 'gemini-large', 'deepseek-pro', 'grok', 'qwen-large', 'openai', 'gemini', 'deepseek', 'kimi', 'qwen', 'mistral-large', 'openai-fast', 'gemini-fast', 'mistral', 'qwen-fast'];
const POL_DEFAUT = ['openai-large', 'gemini-large', 'deepseek-pro', 'openai', 'gemini', 'openai-fast', 'gemini-fast', 'mistral'];
function polModeles() {
  let c = null; try { c = JSON.parse(localStorage.getItem('aiko.polModels')); } catch (_) {}
  const ids = c && Array.isArray(c.ids) && c.ids.length ? c.ids : POL_DEFAUT;
  return ids.filter((m) => !/claude|anthropic/i.test(m) && POL_RANG.includes(m)).sort((a, b) => POL_RANG.indexOf(a) - POL_RANG.indexOf(b))
    .map((m) => ({ id: m, q: POL_RANG.length - POL_RANG.indexOf(m), vision: c && c.vision && m in c.vision ? !!c.vision[m] : /^(openai|gemini|grok)/.test(m) && !/fast$/.test(m) || /^(openai-fast|gemini-fast)$/.test(m) }));
}
let _polDecouv = 0;
async function polDecouvrir(force) {
  let pk = ''; try { pk = localStorage.getItem('aiko.polkey') || ''; } catch (_) {} if (!pk) return null;
  let c = null; try { c = JSON.parse(localStorage.getItem('aiko.polModels')); } catch (_) {}
  if (!force && c && c.k === pk.slice(-6) && Date.now() - (c.t || 0) < 864e5) return c;
  if (Date.now() - _polDecouv < 60000) return c; _polDecouv = Date.now();
  try {
    const h = { Authorization: 'Bearer ' + pk };
    const r = await fetch('https://gen.pollinations.ai/v1/models', { headers: h }); if (!r.ok) return c;
    const j = await r.json(); const ids = ((j && j.data) || j || []).map((x) => String(typeof x === 'string' ? x : (x.id || x.name || ''))).filter(Boolean);
    const vision = {};
    try { const r2 = await fetch('https://gen.pollinations.ai/text/models', { headers: h }); if (r2.ok) { const L = await r2.json(); (Array.isArray(L) ? L : (L.data || [])).forEach((m) => { const id = m.name || m.id; const im = m.input_modalities || m.inputModalities; if (id && Array.isArray(im)) vision[id] = im.includes('image'); if (id && m.vision !== undefined) vision[id] = !!m.vision; }); } } catch (_) {}
    if (!ids.length) return c;
    c = { t: Date.now(), k: pk.slice(-6), ids, vision }; localStorage.setItem('aiko.polModels', JSON.stringify(c)); return c;
  } catch (_) { return c; }
}
/* LLM7 sans clé : modèles de conversation NON « pro » lus sur api.llm7.io/v1/models (gardés 24 h), sinon les deux gratuits connus. */
const LLM7_DEFAUT = [{ id: 'gpt-oss:20b', vision: false }, { id: 'mistral-Nemo-Instruct-2407', vision: false }];
const LLM7_RANG = [/gpt-oss:120b/i, /deepseek/i, /glm/i, /gemini/i, /^gpt-/i, /qwen/i, /kimi/i, /gpt-oss/i, /llama/i, /gemma/i, /mistral/i];   // du plus fort au plus léger ; inconnu = milieu
function llm7Modeles() {
  let c = null; try { c = JSON.parse(localStorage.getItem('aiko.llm7Models')); } catch (_) {}
  const L = c && Array.isArray(c.m) && c.m.length ? c.m : LLM7_DEFAUT;
  return L.filter((m) => m && m.id && !/claude|anthropic|codestral|code\b/i.test(m.id)).map((m) => { let r = LLM7_RANG.findIndex((x) => x.test(m.id)); if (r < 0) r = 5;
    return { id: m.id, vision: !!m.vision, q: Math.max(2, 4 - r * 0.2), eid: m.id === 'mistral-Nemo-Instruct-2407' ? 'llm7-nemo' : 'llm7-' + m.id.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 28) }; })
    .sort((a, b) => b.q - a.q).slice(0, 4);
}
let _llm7Decouv = 0;
async function llm7Decouvrir(force) {
  let c = null; try { c = JSON.parse(localStorage.getItem('aiko.llm7Models')); } catch (_) {}
  if (!force && c && Date.now() - (c.t || 0) < 864e5) return c;
  if (Date.now() - _llm7Decouv < 600000) return c; _llm7Decouv = Date.now();
  try {
    const r = await fetch('https://api.llm7.io/v1/models'); if (!r.ok) return c;
    const j = await r.json(), D = Array.isArray(j) ? j : ((j && j.data) || []);
    const palier = (x) => String(x.tier || x.plan || x.access || x.level || (x.pricing && x.pricing.tier) || '').toLowerCase();
    if (!D.some((x) => palier(x))) return c;   // palier illisible : on ne devine pas, on garde les gratuits connus
    const m = D.filter((x) => x && x.id && palier(x) && !/pro|paid|premium/.test(palier(x)) && (!x.type || x.type === 'chat'))
      .map((x) => { const im = (x.modalities && x.modalities.input) || x.input_modalities || []; return { id: String(x.id), vision: Array.isArray(im) && im.includes('image') }; });
    if (!m.length) return c;
    c = { t: Date.now(), m }; localStorage.setItem('aiko.llm7Models', JSON.stringify(c)); return c;
  } catch (_) { return c; }
}
const KILO_RANG = [/deepseek/i, /glm/i, /kimi/i, /minimax/i, /qwen/i, /gpt-oss/i, /nemotron/i, /llama/i, /mistral/i];
function kiloModeles() {
  let c = null; try { c = JSON.parse(localStorage.getItem('aiko.kiloModels')); } catch (_) {}
  if (!c || !Array.isArray(c.m) || Date.now() - (c.t || 0) > 3 * 864e5) return [];   // liste trop vieille : leurs gratuits tournent, on n'appelle pas à l'aveugle
  return c.m.filter((id) => /:free$/.test(id) && !/claude|anthropic|code|coder|codestral|embed|guard/i.test(id)).map((id) => { let r = KILO_RANG.findIndex((x) => x.test(id)); if (r < 0) r = 6;
    return { id, q: Math.max(2, 3.5 - r * 0.15), eid: 'kilo-' + id.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 30) }; }).sort((a, b) => b.q - a.q).slice(0, 3);
}
let _kiloDecouv = 0;
async function kiloDecouvrir(force) {
  let c = null; try { c = JSON.parse(localStorage.getItem('aiko.kiloModels')); } catch (_) {}
  if (!force && c && Date.now() - (c.t || 0) < 864e5) return c;
  if (Date.now() - _kiloDecouv < 600000) return c; _kiloDecouv = Date.now();
  try {
    const r = await fetch('https://ai-gateway.kilo.ai/api/v1/models'); if (!r.ok) return c;
    const j = await r.json(), m = (Array.isArray(j) ? j : ((j && j.data) || [])).map((x) => String(typeof x === 'string' ? x : (x.id || ''))).filter((id) => /:free$/.test(id));
    c = { t: Date.now(), m }; localStorage.setItem('aiko.kiloModels', JSON.stringify(c)); return c;
  } catch (_) { return c; }
}
function engineList() {
  const c = directCfg(), L = [];
  const custom = !(c.url === DIRECT_DEFAULT.url && !c.key && (c.model === DIRECT_DEFAULT.model || c.model === 'openai'));   // 'openai' : ancien défaut sans clé (remplacé par openai-fast)
  if (typeof proprePret === 'function' && proprePret()) { const pc = PROPRE.cfg || propreChoix(), d = propreMode() === 'dabord'; L.push({ id: 'propre-' + pc.taille, name: 'Son propre moteur · ' + pc.taille + ' (sur l\'appareil, sans clé)', propre: true, vision: false, pref: d, q: d ? (pc.taille === 'fort' ? 5 : 3) : -1 }); }   // 06b : il tourne sur l'appareil
  if (custom) L.push({ id: 'perso', name: 'Ton moteur (' + (c.model || '?') + ')', url: c.url, model: c.model, key: c.key, pref: true });
  let extra = []; try { extra = JSON.parse(localStorage.getItem('aiko.engines')) || []; } catch (_) {}   // moteurs supplémentaires (🧠) : Lexa les essaie TOUS, notés sur leurs vrais résultats
  extra.forEach((x, i) => { if (x && x.url) L.push({ id: 'x' + i + '-' + String(x.model || '').slice(0, 24), name: (x.name || 'Moteur') + ' (' + (x.model || '?') + ')', url: x.url, model: x.model, key: x.key || '' }); });
  let pk = ''; try { pk = localStorage.getItem('aiko.polkey') || ''; } catch (_) {}
  if (pk) { for (const m of polModeles()) L.push({ id: 'polgen-' + m.id, name: 'Pollinations · ' + m.id + ' (ta clé)', url: 'https://gen.pollinations.ai/v1', model: m.id, key: pk, vision: m.vision, q: m.q }); polDecouvrir(); }   // nouvelle adresse officielle : clé gratuite requise (pk_…)
  /* Clés gratuites Gemini et Groq (5 déc., demande d'Aman : « configure tout pour qu'Aiko soit optimale »). Adresses et noms de modèles lus dans
     leurs docs officielles : ai.google.dev/gemini-api/docs/openai (gemini-3.5-flash) ; console.groq.com/docs/rate-limits (openai/gpt-oss-120b et
     20b, palier gratuit : 30 demandes/min, 1 000/jour, 8 000 jetons/min). Gemini en tête (qualité), Groq en relais (vitesse). Non testés depuis
     l'atelier avec une vraie clé : Lexa met en pause celui qui échoue et passe au suivant. */
  let gk = '', qk = ''; try { gk = localStorage.getItem('aiko.gemkey') || ''; qk = localStorage.getItem('aiko.groqkey') || ''; } catch (_) {}
  let xk = ''; try { xk = localStorage.getItem('aiko.xaikey') || ''; } catch (_) {}   // Grok (xAI) : demande d'Aman du 5 déc., il le préfère pour la conversation → devant tous les autres. x.ai/enterprise-api : adresse api.x.ai/v1, modèle grok-4.7, payant à l'usage.
  if (xk) L.push({ id: 'xai-grok47', name: 'Grok · 4.7 (ta clé xAI)', url: 'https://api.x.ai/v1', model: 'grok-4.7', key: xk, vision: true, q: 18 });
  if (gk) { L.push({ id: 'gem-35flash', name: 'Gemini · 3.5 flash (ta clé)', url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash', key: gk, vision: true, q: 16 });
    L.push({ id: 'gem-35lite', name: 'Gemini · 3.5 flash-lite (ta clé)', url: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-3.5-flash-lite', key: gk, vision: true, q: 9 }); }
  if (qk) { L.push({ id: 'groq-oss120', name: 'Groq · gpt-oss 120b (ta clé)', url: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-120b', key: qk, vision: false, q: 11 });
    L.push({ id: 'groq-oss20', name: 'Groq · gpt-oss 20b (ta clé)', url: 'https://api.groq.com/openai/v1', model: 'openai/gpt-oss-20b', key: qk, vision: false, q: 6 }); }
  /* Moteurs sans clé ni compte (demande d'Aman qui n'a pas de clé) : LLM7.io, passerelle compatible OpenAI, clé anonyme documentée « unused ».
     Corrigé le 5 déc. : sa doc (docs.llm7.io/guides/models) dit « pro is available on paid plans only », et sa liste officielle classe
     gpt-oss:120b et minimax-m3 en « pro » : les deux moteurs placés en tête la veille étaient donc payants, chaque message commençait par
     deux refus. Gratuits (« turbo ») : gpt-oss:20b et mistral-Nemo. La liste réelle est relue une fois par jour (llm7Decouvrir) : si un
     modèle gratuit apparaît ou disparaît chez eux, elle suit sans nouvelle version. */
  let sansLlm7 = false; try { sansLlm7 = localStorage.getItem('aiko.llm7') === '0'; } catch (_) {}
  if (!sansLlm7) { for (const m of llm7Modeles()) L.push({ id: m.eid, name: 'LLM7 · ' + m.id + ' (sans clé)', url: 'https://api.llm7.io/v1', model: m.id, key: 'unused', vision: m.vision, q: m.q }); llm7Decouvrir(); }
  /* Kilo Gateway sans clé (kilo.ai/docs/gateway/authentication : modèles « :free » sans en-tête Authorization, 200 demandes/heure par adresse IP).
     Aucun modèle en dur : ils n'apparaissent QUE si la page a réussi à lire leur liste (kiloDecouvrir), ce qui prouve du même coup que le
     navigateur a le droit de leur parler. Si ça ne marche pas chez eux, Aiko ne perd pas une seconde dessus. */
  let sansKilo = sansLlm7; try { if (localStorage.getItem('aiko.kilo') === '0') sansKilo = true; } catch (_) {}
  if (!sansKilo) { for (const m of kiloModeles()) L.push({ id: m.eid, name: 'Kilo · ' + m.id + ' (sans clé)', url: 'https://ai-gateway.kilo.ai/api/v1', model: m.id, key: '', vision: false, q: m.q }); kiloDecouvrir(); }
  L.push({ id: 'pol-openai', name: 'Pollinations · openai-fast', url: DIRECT_DEFAULT.url, model: 'openai-fast', key: '', anon: true, q: 2 });
  L.push({ id: 'pol-mistral', name: 'Pollinations · mistral', url: DIRECT_DEFAULT.url, model: 'mistral', key: '', vision: false, anon: true, q: 1 });
  L.push({ id: 'pol-get', name: 'Pollinations · secours', get: true, vision: false, anon: true, q: -5 });   // secours appauvri (7 derniers échanges) : toujours en dernier pour la conversation
  return L;
}
function engineScore(st) { if (!st) return 0.5; const n = (st.ok || 0) + (st.fail || 0); const rate = n ? (st.ok || 0) / n : 0.5; const ms = st.ms || 8000; return rate - Math.min(0.3, ms / 60000); }
function engineOrder(b, opts) {
  const now = Date.now(), fond = !!(opts && opts.fond);
  const fiable = (st) => { const n = (st.ok || 0) + (st.fail || 0); return n >= 4 && (st.ok || 0) / n < 0.5 ? -100 : 0; };   // un modèle fort mais qui échoue souvent recule
  return engineList().map((e) => ({ e, st: b.eng[e.id] || {} }))
    .filter((x) => !(x.st.until > now))
    .sort((a, c) => (c.e.pref ? 1 : 0) - (a.e.pref ? 1 : 0)
      || (fond ? 0 : ((c.e.q || 0) + fiable(c.st)) - ((a.e.q || 0) + fiable(a.st)))   // conversation : le modèle le plus fort d'abord
      || engineScore(c.st) - engineScore(a.st)
      || (fond ? (a.e.q || 0) - (c.e.q || 0) : 0)).map((x) => x.e);   // fond, à égalité : le modèle léger (plus rapide)
}
function engineNote(id, ok, ms, err, rateLimited, retryMs) {
  const b = brainState(), st = b.eng[id] = b.eng[id] || { ok: 0, fail: 0, ms: 0, streak: 0 };
  if (ok) { st.ok++; st.ms = st.ms ? Math.round(st.ms * 0.7 + ms * 0.3) : ms; st.streak = 0; st.until = 0; st.err = ''; }
  else { st.fail++; st.streak = (st.streak || 0) + 1; st.err = String(err || '').slice(0, 120);
    if (rateLimited) st.until = Date.now() + Math.min(Math.max(retryMs || 20000, 3000), 120000); else if (st.streak >= 3) st.until = Date.now() + 180000; }
  st.last = Date.now(); b.lastEngine = ok ? id : b.lastEngine; brainSave(b);
}
/* File à priorités vers les moteurs : une seule demande à la fois (le palier gratuit limite par adresse IP), mais la
   CONVERSATION passe toujours avant les tâches de fond (étude, mission, bilan : opts.fond). Si une tâche de fond est en
   cours quand on lui parle, elle est interrompue et relancée juste après, sans perte. Si tous les moteurs sont saturés
   (429), elle patiente jusqu'à la fin de la pause et réessaie une fois, au lieu d'échouer. */
const _file = { haute: [], fond: [], cours: null };
function directSample(msgs, opts) {
  return new Promise((ok, ko) => {
    const t = { msgs, opts: opts || {}, ok, ko, fond: !!(opts && opts.fond), relances: 0 };
    (t.fond ? _file.fond : _file.haute).push(t); if (!t.fond) _derConv = Date.now();
    const c = _file.cours; if (!t.fond && c && c.fond) { c.preempte = true; try { c.ctl.abort(); } catch (_) {} }   // la conversation préempte le fond
    if (!t.fond && !t.opts.annulable) {   // la personne parle : son accueil encore en préparation est abandonné (sinon elle attend qu'il finisse)
      for (const q of _file.haute.filter((x) => x.opts.annulable)) { _file.haute.splice(_file.haute.indexOf(q), 1); const e = new Error('annulée'); e.annulee = true; q.ko(e); }
      if (c && c.opts.annulable) { c.annule = true; try { c.ctl.abort(); } catch (_) {} }
    }
    _filePompe();
  });
}
const ANON_ECART = 45000;   // relevé public du 28 nov. 2026 : sans clé, une réponse toutes les 45 s par adresse IP (402 FREE_LIMIT)   // documentation Pollinations : sans clé, une demande de texte à la fois, au moins 30 s d'écart
function _anonPause(ms) { const b = brainState(), u = Date.now() + Math.min(Math.max(ms || ANON_ECART, 3000), 120000); engineList().filter((e) => e.anon).forEach((e) => { const st = b.eng[e.id] = b.eng[e.id] || { ok: 0, fail: 0, ms: 0, streak: 0 }; st.until = Math.max(st.until || 0, u); }); brainSave(b); }
const anonSeul = () => engineList().every((e) => e.anon);   // ni clé ni moteur perso : chaque créneau de 30 s compte
let _derConv = 0, _pompeT = 0;
function _filePompe() {
  if (_file.cours) return;
  if (!_file.haute.length && _file.fond.length && anonSeul() && Date.now() - _derConv < 90000) {   // on lui parle : le fond attend, la conversation garde les créneaux
    if (!_pompeT) _pompeT = setTimeout(() => { _pompeT = 0; _filePompe(); }, 5000); return;
  }
  const t = _file.haute.shift() || _file.fond.shift(); if (!t) return;
  _file.cours = t; t.ctl = new AbortController(); t.preempte = false;
  directSampleRun(t.msgs, Object.assign({}, t.opts, { signal: t.ctl.signal })).then(
    (r) => { _file.cours = null; t.ok(r); },
    (e) => { _file.cours = null; if (t.annule) { const x = new Error('annulée'); x.annulee = true; t.ko(x); } else if (t.preempte && t.relances++ < 8) _file.fond.unshift(t); else t.ko(e); }   // préemptée : en tête des tâches de fond
  ).finally(_filePompe);
}
const _attendre = (ms, sig) => new Promise((ok, ko) => { if (sig && sig.aborted) return ko(new Error('préemptée')); const h = setTimeout(ok, ms); if (sig) sig.addEventListener('abort', () => { clearTimeout(h); ko(new Error('préemptée')); }, { once: true }); });
// délai d'abandon d'un moteur, calé sur SA vitesse réelle (moyenne glissante) : un moteur pendu ne bloque plus 60 s
function delaiMoteur(id, opts) {
  const st = (brainState().eng || {})[id] || {}, img = !!(opts && opts.images && opts.images.length);
  if (!(st.ok >= 3 && st.ms > 0)) return 60000;                          // moteur encore mal connu : marge large
  return Math.round(Math.min(60000, Math.max(img ? 25000 : 15000, st.ms * 3 + 5000)));
}
async function directSampleRun(msgs, opts) {
  const errs = [];
  for (let round = 0; round < 2; round++) {
    let order = engineOrder(brainState(), opts);
    if (!order.length || round) {
      const b = brainState(), now = Date.now();
      const rl = engineList().filter((e) => { const u = (b.eng[e.id] || {}).until || 0; return u > now && u - now <= 65000; });   // pauses courtes = saturation (Pollinations sans clé : 30 s)
      if (!rl.length) { if (!order.length && !round) throw new Error('tous mes moteurs sont en pause après plusieurs échecs ; réessaie dans quelques minutes ou ajoute ton moteur dans 👗 › Réglages › 🧠'); break; }
      const wait = Math.min(Math.min(...rl.map((e) => b.eng[e.id].until)) - now + 300, window.__rlMax ?? 65000);   // le PREMIER moteur qui se libère suffit
      try { showToast('Moteur saturé : je patiente ' + Math.ceil(wait / 1000) + ' s…'); } catch (_) {}
      await _attendre(wait, opts && opts.signal);
      const b2 = brainState(); rl.forEach((e) => { if (b2.eng[e.id]) b2.eng[e.id].until = 0; }); brainSave(b2);
      order = engineOrder(b2, opts);
    }
    let limited = false;
    if (opts && opts.images && opts.images.length) { { const bv = brainState().eng || {}; order = order.filter((e) => e.vision !== false && !(bv[e.id] && bv[e.id].aveugle)); } if (!order.length) { if (typeof oeilEnTexte !== 'function') throw new Error('aucun de mes moteurs internet ne sait regarder une image'); msgs = await oeilEnTexte(msgs, opts.images); opts = Object.assign({}, opts, { images: null }); order = engineOrder(brainState(), opts); } }   // aucun moteur ne voit : ses yeux sur l'appareil décrivent la photo   // photo : seulement les moteurs qui voient (les autres inventeraient)
    for (const e of order) {
      const t0 = Date.now();
      try {
        let out;
        if (e.get) { const text = await directFallbackGet(msgs, opts && opts.signal); if (opts && opts.onText) opts.onText({ text }); out = { text }; }
        else if (e.propre) out = await propreGenerer(msgs, opts);
        else out = await directPost(e, msgs, Object.assign({}, opts, { delai: delaiMoteur(e.id, opts) }));
        engineNote(e.id, true, Date.now() - t0);
        if (e.anon) _anonPause(ANON_ECART);   // Pollinations sans clé : une demande toutes les 30 s par IP — on n'en gaspille plus
        out.engine = e.id; out.text = guardOutput(out.text); return out;
      } catch (err) {
        if (opts && opts.signal && opts.signal.aborted) throw new Error('préemptée');   // interrompue pour la conversation : pas la faute du moteur
        if (opts && opts.images && opts.images.length && /HTTP 4(0[0-9]|1[0-9]|2[0-8])\b/.test(String(err && err.message)) && !/HTTP (401|402|403|404|408)\b/.test(String(err && err.message))) {   // refuse l'IMAGE (pas une panne) : marqué « ne voit pas », sans pénalité pour la conversation
          const bb = brainState(); const st = bb.eng[e.id] = bb.eng[e.id] || { ok: 0, fail: 0, ms: 0, streak: 0 }; st.aveugle = true; brainSave(bb); continue;
        }
        const m = String(err && err.message || err), rlim = /\b(429|402)\b/.test(m); limited = limited || rlim;
        engineNote(e.id, false, Date.now() - t0, m, rlim, err && err.retryMs);
        if (rlim && e.anon) _anonPause(err && err.retryMs);   // la limite sans clé vaut pour toute l'adresse IP : tous les moteurs anonymes attendent
        errs.push(e.name + ' : ' + m.slice(0, 80));   // (était resté DANS le commentaire : les erreurs ne s'affichaient jamais)
      }
    }
    if (opts && opts.images && opts.images.length && typeof oeilEnTexte === 'function' && !(opts && opts.signal && opts.signal.aborted)) {   // les moteurs censés voir ont tous échoué : ses yeux sur l'appareil décrivent, les moteurs de texte répondent
      try { msgs = await oeilEnTexte(msgs, opts.images); opts = Object.assign({}, opts, { images: null }); round = -1; continue; } catch (e) { errs.push('mes yeux : ' + String((e && e.message) || e).slice(0, 80)); }
    }
    if (!limited && !round) { const b3 = brainState(), n3 = Date.now(); if (engineList().some((e) => { const u = (b3.eng[e.id] || {}).until || 0; return u > n3 && u - n3 <= 65000; })) limited = true; }   // ceux qui ont échoué n'étaient pas les seuls : un moteur en courte pause (Pollinations sans clé, 30 s) attend son tour au lieu d'abandonner
    if (!limited) break;
  }
  throw new Error('aucun de mes moteurs ne répond (' + errs.slice(-3).join(' · ') + '). Vérifie la connexion, ou ajoute ton moteur dans 👗 › Réglages › 🧠');
}
// photo jointe (Blob) → image en ligne au format standard des modèles qui voient (message utilisateur en plusieurs parties)
const blobVersURL = (b) => new Promise((ok, ko) => { if (typeof b === 'string') return ok(b); const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = ko; r.readAsDataURL(b); });
/* « Tester ce moteur » (🧠) : essaie un moteur avec EXACTEMENT le chemin d'une conversation (directPost), sans rien
   enregistrer, puis traduit l'erreur en cause concrète ; vérifie aussi s'il voit les images (petite image rouge). */
function moteurErreurClaire(m, fin) {
  m = String(m || '');
  if (/HTTP 40[13]\b/.test(m)) return 'Clé refusée (' + m.match(/HTTP 40[13]/)[0] + ') : vérifie la clé, et qu\'elle a bien accès à ce modèle.';
  if (/HTTP 404\b/.test(m)) return 'Introuvable (HTTP 404) : adresse ou nom de modèle incorrect. Adresse appelée : ' + fin;
  if (/HTTP 400\b/.test(m)) return 'Demande refusée (HTTP 400), souvent un nom de modèle inconnu. Détail : ' + m.replace(/^.*HTTP 400\s*:?\s*/, '').slice(0, 120);
  if (/HTTP (402|429)\b/.test(m)) return 'Limite atteinte ou crédit épuisé (' + m.match(/HTTP (402|429)/)[0] + ') : attends un peu ou vérifie ton compte chez ce fournisseur.';
  if (/HTTP 5\d\d\b/.test(m)) return 'Le service est en panne (' + m.match(/HTTP 5\d\d/)[0] + ') : réessaie plus tard.';
  if (/trop de temps/.test(m)) return 'Pas de réponse en 25 secondes : service saturé, ou modèle trop lent.';
  if (/illisible/.test(m)) return 'Réponse au mauvais format : ce service n\'est pas compatible OpenAI à cette adresse (souvent il manque /v1 à la fin).';
  if (/vide/.test(m)) return 'Le modèle a répondu, mais avec un texte vide.';
  if (/injoignable|connexion/.test(m)) return 'Injoignable : adresse fausse, pas d\'Internet, ou le service refuse les appels venant d\'un navigateur (CORS) ; dans ce dernier cas il faut passer par ton serveur.';
  return m.slice(0, 160);
}
async function testerMoteur(c) {
  const url = String(c.url || '').trim(), fin = url.replace(/\/$/, '') + '/chat/completions', lignes = [];
  if (!url || !c.model) return { ok: false, lignes: ['Adresse et modèle requis.'] };
  if (!/^https:\/\//i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i.test(url)) return { ok: false, lignes: ['L\'adresse doit commencer par https:// (une page en https ne peut pas appeler une adresse en http, sauf ta propre machine).'] };
  if (/\/chat\/completions\/?$/i.test(url)) return { ok: false, lignes: ['Enlève « /chat/completions » de l\'adresse : Aiko l\'ajoute elle-même (sinon elle appellerait ' + fin + ').'] };
  const t0 = performance.now();
  try {
    const r = await directPost({ url, model: c.model, key: c.key }, [{ role: 'system', content: 'Tu réponds en un seul mot.' }, { role: 'user', content: 'Réponds seulement : OK' }], { maxTokens: 20, delai: 25000 });
    lignes.push('✅ Il répond en ' + (Math.round((performance.now() - t0) / 100) / 10).toString().replace('.', ',') + ' s : « ' + String(r.text).trim().slice(0, 60) + ' »');
  } catch (e) { return { ok: false, lignes: ['❌ ' + moteurErreurClaire(e && e.message, fin)] }; }
  try {
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'); x.fillStyle = '#e01010'; x.fillRect(0, 0, 32, 32);
    const img = await new Promise((r) => cv.toBlob(r, 'image/png'));
    const v = await directPost({ url, model: c.model, key: c.key }, [{ role: 'system', content: 'Tu réponds en un seul mot.' }, { role: 'user', content: 'De quelle couleur est cette image ? Un seul mot.' }], { maxTokens: 20, delai: 25000, images: [img] });
    lignes.push(/rouge|red|rojo|rot\b/i.test(v.text) ? '👁️ Il voit les images (photos et vidéos possibles).' : '👁️ Il ne semble pas voir les images (réponse : « ' + String(v.text).trim().slice(0, 40) + ' ») : photos et vidéos iront à un autre moteur.');
  } catch (e) { const h = String(e && e.message || '').match(/HTTP \d{3}/); lignes.push('👁️ Il n\'accepte pas les images' + (h ? ' (' + h[0] + ')' : '') + ' : photos et vidéos iront à un autre moteur.'); }   // le modèle existe (il vient de répondre) : ce n'est pas un nom inconnu
  return { ok: true, lignes };
}
async function directPost(c, msgs, opts) {
  const chat = msgs.map((m, i) => ({ role: i === 0 ? 'system' : m.role, content: m.content }));
  if (opts && opts.images && opts.images.length) { let k = chat.length - 1; while (k > 0 && chat[k].role !== 'user') k--; const urls = await Promise.all(opts.images.map(blobVersURL)); chat[k] = { role: chat[k].role, content: [{ type: 'text', text: String(chat[k].content || '') }].concat(urls.map((u) => ({ type: 'image_url', image_url: { url: u } }))) }; }
  const headers = { 'Content-Type': 'application/json' };
  if (c.key) headers.Authorization = 'Bearer ' + c.key;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), (opts && opts.delai) || 60000);
  const sig = opts && opts.signal; if (sig) { if (sig.aborted) ctl.abort(); else sig.addEventListener('abort', () => ctl.abort(), { once: true }); }
  let res;
  try { res = await fetch(c.url.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers, signal: ctl.signal, body: JSON.stringify({ model: c.model, messages: chat, temperature: 0.8, max_tokens: (opts && opts.maxTokens) || 600 }) }); }
  catch (e) { if (sig && sig.aborted) throw new Error('préemptée'); throw new Error(e && e.name === 'AbortError' ? 'le modèle met trop de temps à répondre' : 'pas de connexion à Internet, ou modèle injoignable (' + c.url.replace(/^https?:\/\//, '').split('/')[0] + ')'); }
  finally { clearTimeout(t); }
  if (!res.ok) { let d = ''; try { d = (await res.text()).slice(0, 160); } catch (_) {} const ra = parseFloat(res.headers.get('Retry-After') || ''); const er = new Error('le modèle a répondu HTTP ' + res.status + (d ? ' : ' + d : '') + (res.status === 429 || res.status === 402 ? ' (trop de demandes : attends un peu ou ajoute une clé dans 🧠)' : '')); if (ra > 0) er.retryMs = ra * 1000; throw er; }
  let text = ''; try { const j = await res.json(); text = String(j.choices[0].message.content || ''); } catch (_) { throw new Error('réponse du modèle illisible'); }
  if (!text.trim()) throw new Error('réponse du modèle vide');
  if (opts && opts.onText) opts.onText({ text });
  return { text };
}
async function ownSample(msgs, opts) {
  if (DIRECT) return directSample(msgs, opts);
  const res = await fetch(SERVER + '/api/brain/complete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: msgs, search: true }) });
  if (!res.ok) { let d = ''; try { d = (await res.json()).detail; } catch (_) {} const e = new Error(d || ('HTTP ' + res.status)); throw e; }
  const j = await res.json(); const text = String(j.text || '');
  if (opts && opts.onText) opts.onText({ text });
  return { text };
}
/* Son cerveau, par défaut HYBRIDE : Claude pour la compétence, et dès qu'il refuse ou échoue, la même demande part vers ses moteurs internet (par demande, sans rien perdre). Mode 'internet' : ses moteurs d'abord, Claude en secours. Mode 'jamais' : jamais Claude. Historique : s'il échoue, sature ou refuse, elle continue AUTOMATIQUEMENT avec ses
   moteurs internet (même routage noté que hors de Claude) — elle ne dépend pas que de Claude. Hors de Claude : son serveur ou ses moteurs. */
let brainNet = false;   // vrai dès que Claude a échoué ou refusé : tout son cerveau passe alors par ses moteurs internet
const pourClaude = (o) => { if (!o) return o; const c = Object.assign({}, o); delete c.fond; delete c.signal; delete c.delai; return c; };
async function brainSample(msgs, opts) {
  const claude0 = (typeof cap !== 'undefined' && cap.sample && !window.__noClaude) ? cap.sample : null;
  const claude = claude0 && ((m, o) => claude0(m, pourClaude(o)));
  if (claude && modeCerveau() === 'internet') {   // ses moteurs internet pensent ; Claude n'est qu'un outil de secours s'ils échouent tous
    try { const out = await directSample(msgs, opts); out.via = 'internet'; return out; }
    catch (e) {
      if (window.__noFallback || (e && e.annulee)) throw e;   // annulée exprès (accueil devancé) : pas de secours
      try { showToast('Mes moteurs internet ne répondent pas : Claude m\'aide pour cette réponse'); } catch (_) {}
      try { const out = await claude(msgs, opts); out.via = 'claude'; return out; }
      catch (e2) {
        if (e2 && e2.code === 'not_granted') { cap.sample = null; try { setStatus(); } catch (_) {} }
        throw new Error('mes moteurs internet (' + ((e && e.message) || e) + ') puis Claude (' + ((e2 && (e2.code || e2.message)) || 'erreur') + ')');
      }
    }
  }
  if (claude) {
    // hybride : Claude pour la compétence ; s'il REFUSE ou échoue, la même demande part aussitôt vers ses moteurs internet.
    // Le texte en flux n'est montré qu'une fois sûr que ce n'est pas un refus (rien du refus n'apparaît à l'écran).
    const o = opts || {}, onT = o.onText; let sur = false, coupe = false;
    const oc = onT ? Object.assign({}, o, { onText: (p) => { const t = String(p && p.text || ''); if (coupe) return; if (!sur) { if (REFUS_DEBUT.test(t.slice(0, 260))) { coupe = true; return; } if (t.length < 200) return; sur = true; } onT(p); } }) : o;
    let refus = false;
    try { const out = await claude(msgs, oc); if (!estRefus(out && out.text)) { if (onT && !sur) onT({ text: out.text }); return out; } refus = true; }
    catch (e) {
      if (e && e.code === 'not_granted') { cap.sample = null; try { setStatus(); } catch (_) {} }
      if (window.__noFallback) throw e;
      brainNet = true;
      try { showToast('Claude ne répond pas : je continue avec mes moteurs internet'); } catch (_) {}
      try { const out = await directSample(msgs, opts); out.via = 'internet'; return out; }
      catch (e2) { throw new Error('Claude (' + ((e && (e.code || e.message)) || 'erreur') + ') puis mes moteurs internet : ' + ((e2 && e2.message) || e2)); }
    }
    if (refus) {
      try { const out = await directSample(msgs, opts); out.via = 'internet'; out.claudeRefus = true; return out; }
      catch (e2) { throw new Error('mes moteurs internet ne répondent pas (' + ((e2 && e2.message) || e2) + ')'); }
    }
  }
  if (brainNet && !DIRECT) return directSample(msgs, opts);   // Claude refusé plus tôt : directement ses moteurs internet (pas un serveur absent)
  return ownSample(msgs, opts);
}
const LIFE_POLL_MS = 30000;   // fréquence à laquelle la page demande « as-tu quelque chose à dire ? »
const TIMEOUT = { brain: 25000, brainUnknown: 6000, speak: 15000, health: 4000 };
const PRESETS = ['happy', 'angry', 'sad', 'surprised', 'relaxed', 'neutral', 'fear', 'disgust'];
/* ================================================= */

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const stage = $('#stage');
const logEl = $('#log');
const toastEl = $('#toast');
const loaderEl = $('#loader');
const loaderMsg = $('#loader-msg');
const loaderRetry = $('#loader-retry');

/* ---------- stockage local (jamais bloquant) ---------- */
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
  json(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (_) { return d; } },
};
function uuid() {
  // crypto.randomUUID n'existe qu'en HTTPS/localhost : repli pour les tests en http://192.168.x.x
  if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  });
}
const cap = { sample: null, tts: null, dict: null, doc: null };
let session = store.get('aiko.session', '');
if (!session) { session = uuid(); store.set('aiko.session', session); }
let memories = store.json('aiko.memories', []);
if (!Array.isArray(memories)) memories = [];
