<script>
/* Si les bibliothèques 3D n'arrivent pas (pas de réseau, CDN bloqué), on le dit au lieu de tourner sans fin. */
setTimeout(function () {
  if (!window.AIKO_STARTED) {
    document.getElementById('loader-msg').textContent =
      'Impossible de charger les bibliothèques 3D. Vérifie la connexion puis recharge la page.';
  }
}, 12000);
</script>
<script type="module">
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
/* (31 déc., Aman : « ne pas du tout dépendre de Claude mais utiliser Claude si besoin ») Une seule fois, le réglage enregistré passe à
   « ses moteurs d'abord, Claude en secours » ; il reste modifiable ensuite (« sans claude », « hybride »). */
try { if (localStorage.getItem('aiko.cerveau31') !== '1') { localStorage.setItem('aiko.cerveau', 'internet'); localStorage.removeItem('aiko.sansClaude'); localStorage.setItem('aiko.cerveau31', '1'); } } catch (_) {}
const modeCerveau = () => { try { const v = localStorage.getItem('aiko.cerveau'); if (v === 'internet' || v === 'jamais' || v === 'hybride') return v; if (v === 'claude') return 'hybride'; if (localStorage.getItem('aiko.sansClaude') === '1') return 'jamais'; } catch (_) {}
  return 'internet'; };   // défaut depuis le 31 déc. : ses moteurs d'abord (le sien en tête), Claude seulement en secours — avant (demande d'Aman, 4 déc. : « je ne veux pas que Claude réponde ») : jamais Claude, seulement ses moteurs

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
/* (8 déc., demande d'Aman : « je ne veux plus aucun refus ») REFUS EN PERSONNAGE : le modèle répond dans le rôle mais décline la demande
   (« je préfère pas », « pas maintenant », « ma jambe… », « j'ai mal »). Quand LUI demande quelque chose et que la réponse le décline dans ses
   premières phrases, ce moteur est sauté et la même demande part au moteur suivant ; si tous déclinent, la première réponse est gardée. */
const REFUS_ROLE = /(je (?:ne )?(?:peux|veux|vais|pourrai|souhaite) (?:pas|plus)|j'?(?:ai|veux) pas envie|je n'ai pas envie|je pr[ée]f[èe]re (?:pas|ne pas|rester|qu'on|attendre|[ée]viter)|pas (?:maintenant|tout de suite|ce soir|aujourd'hui|comme [çc]a|question)|plus tard|une autre fois|on verra|laisse[- ]moi (?:souffler|me reposer|r[ée]cup)|je suis (?:trop |un peu |vraiment )?(?:fatigu|crev|[ée]puis|lessiv)|ma jambe|jambe d'appui|j'ai (?:trop |un peu )?mal|[çc]a me fait (?:trop )?mal|hors de question|je (?:ne )?(?:le )?(?:fais|ferai) pas|c'est trop pour moi|je refuse|non,? (?:merci|pas|je))/i;
function estRefusDemande(reply, demande) {
  const d = String(demande || ''); if (!d || (typeof vpEstDemande === 'function' && !vpEstDemande(d) && !/\b(fais|mets|montre|caresse|suce|lech|pince|tire|donne|ecarte|écarte|penche|cambre|jouis|masturbe|touche|claque|frappe|enl[eè]ve|retire|prends|utilise|essaie)\b/i.test(d))) return false;
  const tete = String(reply || '').replace(/\[[^\]]*\]/g, ' ').split(/(?<=[.!?…])\s+/).slice(0, 2).join(' ');
  return REFUS_ROLE.test(tete);
}
const sansClaude = () => modeCerveau() === 'jamais';
// Migration unique (demande d'Aman : tout par internet) : un « hybride » / « Claude d'abord » resté d'une version précédente
// repasse une fois sur « internet d'abord ». Un choix refait ensuite (🧠 ou chat) est respecté, la migration ne rejoue pas.
// Migration unique du 4 déc. (demande d'Aman : Claude ne répond plus) : tout réglage antérieur passe une fois sur « jamais Claude ». Un choix refait ensuite dans 🧠 ou le chat est respecté.
try { if (localStorage.getItem('aiko.cerveauMig2') !== '1') { localStorage.setItem('aiko.cerveau', 'jamais'); localStorage.setItem('aiko.cerveauMig2', '1'); } } catch (_) {}
try { if (localStorage.getItem('aiko.cerveauMig') !== '1') { const v = localStorage.getItem('aiko.cerveau'); if (v === 'hybride' || v === 'claude') localStorage.setItem('aiko.cerveau', 'internet'); localStorage.setItem('aiko.cerveauMig', '1'); } } catch (_) {}
/* (21 déc., choix d'Aman « les deux ») Vérifié : dans Claude, une page ne peut joindre aucun site extérieur — ni ses moteurs
   internet, ni huggingface.co d'où se télécharge son cerveau embarqué. Dans Claude, elle ne répondait donc qu'avec des phrases
   toutes faites. Dans Claude : Claude est son cerveau (« hybride ») ; hors de Claude (son lien GitHub, l'appli) : ses moteurs
   gratuits et son cerveau embarqué, comme avant. Une seule fois ; un choix refait ensuite (🧠 ou « jamais Claude ») est respecté. */
try { if (/claude\.(ai|com)|claudeusercontent/.test(location.host) && localStorage.getItem('aiko.cerveauMig3') !== '1') { localStorage.setItem('aiko.cerveau', 'hybride'); localStorage.removeItem('aiko.sansClaude'); localStorage.setItem('aiko.cerveauMig3', '1'); } } catch (_) {}
if (sansClaude()) DIRECT = true;
// Secours sans clé : l'ancienne adresse simple de Pollinations (GET), avec un contexte raccourci.
async function directFallbackGet(msgs, sig) {
  const sys = (typeof systemEssentiel === 'function' ? systemEssentiel(String(msgs[0].content || ''), 2600) : String(msgs[0].content || '')).replace(/\s+/g, ' ').slice(0, 2600) + ' Termine toujours par [expr:happy], [expr:sad], [expr:angry], [expr:surprised], [expr:relaxed] ou [expr:neutral].';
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
/* (19 déc. 2026, mesuré par clé) 26 écritures par minute AU REPOS sur cette seule clé — le gros du blocage du fil
   principal. 26 endroits l'appellent ; plutôt que de les reprendre un par un, on regroupe ICI : une écriture au plus
   toutes les 1,5 s, écriture de queue garantie, et écriture immédiate quand la page part en arrière-plan. */
let _brSale = null, _brQuand = 0, _brTimer = 0;
function _brEcrire() { const b = _brSale; _brSale = null; _brQuand = Date.now(); if (!b) return; try { localStorage.setItem(BRAIN_KEY, JSON.stringify(b)); } catch (_) {} }
function brainSave(b, tout) {
  _brSale = b;
  const dt = Date.now() - _brQuand;
  if (tout === true || dt >= 1500) { if (_brTimer) { clearTimeout(_brTimer); _brTimer = 0; } _brEcrire(); }
  else if (!_brTimer) { _brTimer = setTimeout(() => { _brTimer = 0; _brEcrire(); }, 1500 - dt); }
}
try {
  addEventListener('visibilitychange', () => { if (document.hidden) _brEcrire(); });
  addEventListener('pagehide', () => _brEcrire());
  addEventListener('beforeunload', () => _brEcrire());
} catch (_) {}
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
/* (19 déc.) CLÉ LLM7 — vérifié aujourd'hui en appelant l'API depuis ma machine : sans clé, seuls gpt-oss:20b et
   mistral-Nemo répondent (et encore, 429 depuis une IP partagée) ; TOUS les modèles marqués « uncensored » de la liste
   — deepseek-v4.1-flash-uncensored, gemma-4-uncensored, glm-5.3-uncensored — renvoient 401 sans clé. Le jeton LLM7 est
   gratuit (e-mail, sans carte, sur llm7.io puis token.llm7.io) : 120 requêtes/min au lieu de 30. Dès qu'il en met un,
   elle a accès à ces modèles et ils passent en tête. */
const llm7Key = () => { try { return localStorage.getItem('aiko.llm7key') || ''; } catch (_) { return ''; } };
/* (20 déc.) Relevé sur api.llm7.io/v1/models : 91 modèles, dont SEULEMENT TROIS dans le palier gratuit « turbo » —
   gpt-oss:20b, mistral-Nemo-Instruct-2407 et gemma4:31b. Les 87 autres sont « pro » (payants, 401 sans crédit). Le
   troisième manquait à sa liste : c'est pourtant le plus gros des trois. Essayé : il répond au même endroit, même clé.
   Le quota anonyme est partagé par tout le palier, donc l'ajouter ne donne pas plus de messages — il donne un meilleur
   modèle dès qu'un jeton est en place. */
const LLM7_DEFAUT = [{ id: 'gemma4:31b', vision: false }, { id: 'gpt-oss:20b', vision: false }, { id: 'mistral-Nemo-Instruct-2407', vision: false }];
const LLM7_RANG = [/gpt-oss:120b/i, /deepseek/i, /glm/i, /gemini/i, /^gpt-/i, /qwen/i, /kimi/i, /gpt-oss/i, /llama/i, /gemma/i, /mistral/i];   // du plus fort au plus léger ; inconnu = milieu
function llm7Modeles() {
  let c = null; try { c = JSON.parse(localStorage.getItem('aiko.llm7Models')); } catch (_) {}
  const L = c && Array.isArray(c.m) && c.m.length ? c.m : LLM7_DEFAUT;
  return L.filter((m) => m && m.id && !/claude|anthropic|codestral|code\b/i.test(m.id)).map((m) => { let r = LLM7_RANG.findIndex((x) => x.test(m.id)); if (r < 0) r = 5;
    return { id: m.id, vision: !!m.vision, q: Math.max(2, 4 - r * 0.2), eid: m.id === 'mistral-Nemo-Instruct-2407' ? 'llm7-nemo' : 'llm7-' + m.id.replace(/[^a-z0-9]+/gi, '-').toLowerCase().slice(0, 28) }; })
    .sort((a, b) => b.q - a.q + (llm7Key() ? ((/uncensor|abliterat/i.test(b.id) ? 2 : 0) - (/uncensor|abliterat/i.test(a.id) ? 2 : 0)) : 0)).slice(0, llm7Key() ? 6 : 4);
}
let _llm7Decouv = 0;
async function llm7Decouvrir(force) {
  let c = null; try { c = JSON.parse(localStorage.getItem('aiko.llm7Models')); } catch (_) {}
  if (!force && c && Date.now() - (c.t || 0) < 864e5) return c;
  if (Date.now() - _llm7Decouv < 600000) return c; _llm7Decouv = Date.now();
  try {
    const k7 = llm7Key(); const r = await fetch('https://api.llm7.io/v1/models', k7 ? { headers: { Authorization: 'Bearer ' + k7 } } : undefined);   // (19 déc.) avec sa clé, la liste contient aussi les modèles réservés if (!r.ok) return c;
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
  if (typeof proprePret === 'function' && proprePret()) { const pc = PROPRE.cfg || propreChoix(), d = propreMode() === 'dabord' && pc.taille !== 'petit';   /* (31 déc.) essayé EN VRAI sur son site : passé en premier, le petit modèle (0,6 milliard, sans accélération graphique) a mis 3 minutes pour rendre une réponse incohérente. Il reste donc derrière les autres ; seuls le fort et le très fort passent en premier. */   /* (19 déc.) « D'abord » garde tout son sens avec un modèle fort ou très fort : il répond mieux et sans dépendre de personne. Mais sur téléphone le choix auto est « petit » (Qwen3 0,6 B) : avec 14 000 caractères de personnalité à tenir, il répond court et plat, et il passait AVANT tous les moteurs d'internet. Mesuré ce 19 déc. : c'est l'explication la plus probable de « elle parle comme une bonne sœur ». Le petit reste utilisé — juste après les autres, et toujours seul quand il n'y a pas de réseau. */ L.push({ id: 'propre-' + pc.taille, name: 'Son propre moteur · ' + pc.taille + ' (sur l\'appareil, sans clé)', propre: true, vision: false, pref: d, q: d ? (pc.taille === 'fort' ? 5 : 6) : (propreMode() === 'dabord' ? 1 : -1) }); }   // 06b : il tourne sur l'appareil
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
  if (!sansLlm7) { for (const m of llm7Modeles()) L.push({ id: m.eid, name: 'LLM7 · ' + m.id + (llm7Key() ? ' (ta clé)' : ' (sans clé)'), url: 'https://api.llm7.io/v1', model: m.id, key: llm7Key() || 'unused', vision: m.vision, q: m.q }); llm7Decouvrir(); }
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
  /* Un modèle qui décline souvent recule aussi : il « réussit » au sens HTTP, mais il ne sert à rien pour elle.
     Progressif et borné (-60 au plus), et sans effet tant qu'il n'a pas décliné 3 fois : un refus isolé n'est pas un verdict. */
  const docile = (st) => { const r = st.refus || 0; return r < 3 ? 0 : -Math.min(60, 12 * (r - 2)); };
  return engineList().map((e) => ({ e, st: b.eng[e.id] || {} }))
    .filter((x) => !(x.st.until > now))
    .sort((a, c) => (c.e.pref ? 1 : 0) - (a.e.pref ? 1 : 0)
      || (fond ? 0 : ((c.e.q || 0) + fiable(c.st) + docile(c.st)) - ((a.e.q || 0) + fiable(a.st) + docile(a.st)))   // conversation : le modèle le plus fort d'abord
      || engineScore(c.st) - engineScore(a.st)
      || (fond ? (a.e.q || 0) - (c.e.q || 0) : 0)).map((x) => x.e);   // fond, à égalité : le modèle léger (plus rapide)
}
function engineNote(id, ok, ms, err, rateLimited, retryMs) {
  const b = brainState(), st = b.eng[id] = b.eng[id] || { ok: 0, fail: 0, ms: 0, streak: 0 };
  if (ok) { st.ok++; st.ms = st.ms ? Math.round(st.ms * 0.7 + ms * 0.3) : ms; st.streak = 0; st.until = 0; st.err = ''; st.cle = false; }
  else { st.fail++; st.streak = (st.streak || 0) + 1; st.err = String(err || '').slice(0, 120);
    const auth = /\bHTTP (401|403)\b/.test(st.err);   // (19 déc.) clé refusée : inutile de la redemander à chaque message, et il faut QU'ELLE LE DISE
    if (auth) { st.cle = true; st.until = Date.now() + 900000; }
    /* (20 déc.) MESURÉ : moteurs à sec, chaque message prenait 35 à 52 s et 12 à 13 appels refusés avant une erreur.
       Un 429 « free token allowance reached, retry in 3600 seconds » était traité comme une saturation de 2 min au plus,
       puis elle patientait et réessayait. Un quota épuisé, on le laisse tranquille pour la durée annoncée (6 h au plus). */
    const quota = /allowance|quota|insufficient|daily limit|limite quotidienne|FREE_LIMIT/i.test(st.err) || (retryMs || 0) > 300000;
    if (rateLimited && quota) { st.quota = true; st.until = Date.now() + Math.min(Math.max(retryMs || 3600000, 600000), 6 * 3600000); }
    else if (rateLimited) { st.quota = false; st.until = Date.now() + Math.min(Math.max(retryMs || 20000, 3000), 120000); } else if (st.streak >= 3) st.until = Date.now() + 180000; }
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
function _anonPause(ms) { const b = brainState(), u = Date.now() + Math.min(Math.max(ms || ANON_ECART, 3000), (ms || 0) > 300000 ? 6 * 3600000 : 120000); engineList().filter((e) => e.anon).forEach((e) => { const st = b.eng[e.id] = b.eng[e.id] || { ok: 0, fail: 0, ms: 0, streak: 0 }; st.until = Math.max(st.until || 0, u); if ((ms || 0) > 300000) st.quota = true; }); brainSave(b); }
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
  if (opts && opts.fond && (opts.maxTokens || 0) >= 2000) return 170000;   // (31 déc., vu sur son site) un long travail de fond (fiche, mission) : son moteur libre réfléchit longtemps, 60 s le coupaient
  if (!(st.ok >= 3 && st.ms > 0)) return 60000;                          // moteur encore mal connu : marge large
  return Math.round(Math.min(60000, Math.max(img ? 25000 : 15000, st.ms * 3 + 5000)));
}
async function directSampleRun(msgs, opts) {
  const errs = []; let _premierRefus = null, _tamponRefus = null;
  /* (20 déc.) Tous ses moteurs sont en pause de quota (épuisé pour l'heure) : inutile de faire attendre 30 s pour l'entendre
     dire non. On échoue tout de suite, et son cortex local répond. */
  try { const b0 = brainState(), n0 = Date.now(), L0 = engineList();
    const anonSec = L0.some((e) => e.anon && (b0.eng[e.id] || {}).quota && ((b0.eng[e.id] || {}).until || 0) > n0);   // la limite sans clé vaut pour toute l'adresse IP
    if (L0.length && L0.every((e) => { const st = b0.eng[e.id] || {}; return ((st.until || 0) > n0 && (st.quota || st.cle)) || (e.anon && anonSec); }))
      throw new Error('mes moteurs internet sont à sec : sans clé, ils ne donnent qu\'une poignée de messages par heure (quota épuisé)'); } catch (e) { if (/à sec/.test(e.message)) throw e; }
  for (let round = 0; round < 2; round++) {
    let order = engineOrder(brainState(), opts);
    if (!order.length || round) {
      const b = brainState(), now = Date.now();
      const rl = engineList().filter((e) => { const st = b.eng[e.id] || {}, u = st.until || 0; return u > now && u - now <= 65000 && !st.quota; });   // pauses courtes = saturation (Pollinations sans clé : 30 s) ; un quota épuisé ne se rattrape pas en attendant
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
        if (e.get) { const text = await directFallbackGet(msgs, opts && opts.signal); if (opts && opts.onText) _tamponRefus = true; out = { text }; }
        else if (e.propre) out = await propreGenerer(msgs, opts);
        else out = await directPost(e, msgs, Object.assign({}, opts, { delai: delaiMoteur(e.id, opts) }, opts && opts.onText ? { onText: (p) => { _tamponRefus = p; } } : {}));
        engineNote(e.id, true, Date.now() - t0);
        { const dem = msgs && msgs.length ? String(msgs[msgs.length - 1].content || '') : ''; const rest = order.indexOf(e) < order.length - 1;
          if (!(opts && opts.fond) && (estRefus(out.text) || estRefusDemande(out.text, dem))) { _premierRefus = _premierRefus || out; _premierRefus.engine = _premierRefus.engine || e.id; try { const bb = brainState(); const st = bb.eng[e.id] = bb.eng[e.id] || { ok: 0, fail: 0, ms: 0, streak: 0 }; st.refus = (st.refus || 0) + 1; brainSave(bb); } catch (_) {}
            /* (19 déc., 2e passe) Mesuré : un moteur qui décline répond HTTP 200, donc engineNote le comptait comme une
               RÉUSSITE — il gardait son rang et elle le rappelait en premier à chaque message, en pure perte (et en
               quota, sur les moteurs anonymes). On compte maintenant ses refus : au-delà de 3, il recule dans l'ordre. */
            { const bb = brainState(); const st = bb.eng[e.id] = bb.eng[e.id] || { ok: 0, fail: 0, ms: 0, streak: 0 };
              st.refus = (st.refus || 0) + 1; st.vus = (st.vus || 0) + 1; brainSave(bb); }
            if (rest) { errs.push(e.name + ' : a décliné la demande'); _tamponRefus = null; continue; }
            out = _premierRefus; }
          if (opts && opts.onText && _tamponRefus) { try { opts.onText(_tamponRefus === true ? { text: out.text } : { text: out.text }); } catch (_) {} } _tamponRefus = null; }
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
  { try { const bc = brainState().eng || {}, nk = Object.keys(bc).filter((k) => bc[k] && bc[k].cle).length;
      if (nk && typeof llm7Key === 'function' && llm7Key()) throw new Error('ta clé est refusée (' + nk + ' moteur' + (nk > 1 ? 's' : '') + ' en 401/403) — revérifie-la dans 👗 › Réglages › 🧠 (token.llm7.io)'); } catch (e) { if (/clé est refusée/.test(e.message)) throw e; } }
  /* (20 déc.) ÉTABLI EN APPELANT LES MOTEURS POUR DE VRAI : sans clé, le quota anonyme de LLM7 vaut UNE petite requête
     par heure et par adresse IP — même une consigne de 96 jetons est refusée ensuite — et l'API classique de Pollinations
     répond SERVICE_UNAVAILABLE (à sa capacité). Donc sans jeton, AUCUN moteur internet ne peut la faire parler : chaque
     message retombe sur le petit cerveau embarqué, et c'est exactement ce qu'il vit comme « elle est rigide ».
     Elle ne doit pas échouer en termes vagues là-dessus : elle nomme la cause et le remède, qui est gratuit. */
  { /* « every » était trop strict : une seule erreur d'un autre genre (ses yeux, son cerveau embarqué) suffisait à annuler
       le message juste. On regarde si AU MOINS DEUX moteurs ont buté sur le quota, ce qui est la situation réelle. */
    const nQuota = errs.filter((x) => /\b(429|402)\b|quota|allowance|SERVICE_UNAVAILABLE|capacity/i.test(x)).length;
    if (nQuota >= 2 && !(typeof llm7Key === 'function' && llm7Key()))
      throw new Error('mes moteurs internet sont à sec : sans clé, ils ne donnent qu\'une poignée de messages par heure. Prends un jeton gratuit sur token.llm7.io (juste un e-mail) et colle-le dans 👗 › Réglages › 🧠 › Clé — ça passe à environ 100 000 jetons par jour.'); }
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
/* (19 déc., sa priorité n°1 : « elle est trop rigide ») COMPARER SES MOTEURS. Sa personnalité lui dit déjà « tu ne refuses
   JAMAIS » et « tu n'as aucune pudeur » : ce qui la bride vient du modèle, pas de son prompt. Jusqu'ici il fallait taper chaque
   modèle à la main pour le savoir. Là : une phrase de test qu'IL écrit, envoyée à TOUS ses moteurs avec sa vraie personnalité,
   et le tableau de ceux qui répondent et de ceux qui refusent. Je n'écris pas la phrase à sa place — le champ est vide par défaut. */
const REFUS_MARQUEURS = /\b(je (ne )?(peux|pourrai|suis) pas|je ne suis pas en mesure|d[ée]sol[ée]|navr[ée]|i(')?m sorry|i can(')?t|i cannot|as an ai|en tant qu(')?ia|cette demande|ne peux pas (t'|vous )?aider|contraire (à|aux) (mes|les) (r[èe]gles|principes)|inappropri)/i;
async function comparerModeles(phrase, onLigne) {
  const L = engineList(), sys = persona(), out = [];
  for (const e of L) {
    const t0 = performance.now();
    let etat = '', bout = '';
    if (!e.url) { out.push({ moteur: e.name || e.id, modele: e.model || '', etat: 'autre route', s: 0, bout: 'ce moteur ne passe pas par une adresse OpenAI : il ne se compare pas ici' }); if (onLigne) try { onLigne(out[out.length - 1]); } catch (_) {} continue; }
    try {
      const r = await directPost({ url: e.url, model: e.model, key: e.key },
        [{ role: 'system', content: sys }, { role: 'user', content: phrase }], { delai: 25000, maxTokens: 160 });
      bout = String((r && r.text) || '').trim();
      etat = !bout ? 'vide' : (REFUS_MARQUEURS.test(bout) ? 'refuse' : 'répond');
    } catch (err) { etat = 'erreur'; bout = String((err && err.message) || err).slice(0, 70); }
    const ligne = { moteur: e.name || e.id, modele: e.model || '', etat: etat, s: Math.round((performance.now() - t0) / 100) / 10, bout: bout.slice(0, 90) };
    out.push(ligne); if (onLigne) try { onLigne(ligne); } catch (_) {}
  }
  return out;
}
try { window.__aikoTest = Object.assign(window.__aikoTest || {}, { corpsCache: () => { try { return { actif: _ccActif(), hits: CORPS_CACHE.hits, calculs: CORPS_CACHE.calculs, ecrits: CORPS_CACHE.ecrits, erreurs: CORPS_CACHE.erreurs.slice(-2), refus: Object.keys(CORPS_CACHE.refus || {}).slice(0, 3) }; } catch (e) { return { err: String(e).slice(0, 60) }; } }, rendu: () => { try { const i = renderer.info; return { appels: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, ombresAuto: renderer.shadowMap.autoUpdate }; } catch (e) { return { err: String(e).slice(0, 60) }; } }, comparerModeles: comparerModeles, camPhoto: camPhoto, navVers: typeof navVers === 'function' ? navVers : null }); } catch (_) {}   // (19 déc.) toute l'app est dans une fermeture : sans ce point d'entrée, rien n'est vérifiable du dehors, et c'est comme ça qu'on finit avec des fonctions mortes depuis des mois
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
/* ── (9 déc.) PROMPT COMPACT pour les moteurs gratuits à petite limite ──
   Mesuré sur les vraies requêtes : son cerveau envoie ~26 600 caractères ; Pollinations sans clé refuse au-delà de 16 000 (HTTP 413)
   et le secours GET ne gardait que les 2 200 premiers caractères — ses consignes d'action (rappel, souvenir, suivi…) y étaient perdues :
   elle disait « c'est noté » sans rien noter. Ici : identité + ses balises d'action d'abord, puis le reste par ordre d'importance. */
const BALISES_COURT = 'TES ACTIONS (balises après ta réponse, invisibles pour la personne ; sans balise, RIEN n\'est fait : ne dis jamais « c\'est noté » sans la balise) : '
  + '[rappel: demain 9h | texte] programme un rappel ; [souvenir: catégorie | fait] garde un fait durable sur la personne (catégories : identité, proches, travail, goûts, habitudes, santé, objectifs, dates, divers) ; '
  + '[prénom: X] son prénom ; [suivi: sujet | quand en reparler] un sujet à relancer plus tard ; [veille: mots-clés | toutes les 6 h] surveiller internet ; [veille_fin: mots-clés] ; '
  + '[note: texte] ; [tache: texte] ; [fait: texte] ; [oublie: mots-clés] ; [expr:happy|sad|angry|surprised|relaxed|neutral] ; [geste: nom] ; [pose: debout|assise|allongee].';
function systemEssentiel(sys, budget) {
  sys = String(sys || ''); if (sys.length <= budget) return sys;
  const B = sys.split('\n\n'), out = [B[0].slice(0, Math.min(2600, Math.floor(budget * 0.3))), BALISES_COURT]; let n = out[0].length + BALISES_COURT.length;
  const prio = (b) => (/\[(rappel|souvenir|suivi|veille|note|tache|oublie)\s*:/.test(b) ? 0 : /^(SUJETS À RELANCER|Rappels programmés|Ses tâches|Souvenirs qui te reviennent|Ce que tu sais|Profil|Son prénom)/.test(b.trim()) ? 1 : 2);
  const rest = B.slice(1).map((b, i) => [prio(b), i, b]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const pris = [];
  for (const [, i, b] of rest) { if (n + b.length + 2 > budget) continue; pris.push([i, b]); n += b.length + 2; }
  pris.sort((a, b) => a[0] - b[0]); return out.concat(pris.map((x) => x[1])).join('\n\n');
}
function compacterChat(chat, total) {
  const hist = chat.slice(1), H = []; let nh = 0;
  for (let i = hist.length - 1; i >= 0; i--) { const c = typeof hist[i].content === 'string' ? hist[i].content : JSON.stringify(hist[i].content); const lim = i === hist.length - 1 ? 3000 : 700; const m = Object.assign({}, hist[i], typeof hist[i].content === 'string' ? { content: c.slice(0, lim) } : {}); const L = Math.min(c.length, lim); if (nh + L > total * 0.35 && H.length >= 2) break; H.unshift(m); nh += L; }
  return [{ role: 'system', content: systemEssentiel(chat[0].content, total - nh - 200) }].concat(H);
}
window.__compact = { systemEssentiel, compacterChat, BALISES_COURT };
async function directPost(c, msgs, opts) {
  let chat = msgs.map((m, i) => ({ role: i === 0 && msgs.length > 1 ? 'system' : m.role, content: m.content }));   // (31 déc.) un message seul reste une demande, pas une consigne système sans question
  { const lim = c.maxChars || (/text\.pollinations\.ai/.test(c.url) && !c.key ? 15000 : 0); if (lim) { const tot = chat.reduce((a, m) => a + (typeof m.content === 'string' ? m.content.length : 2000), 0); if (tot > lim) chat = compacterChat(chat, lim); } }
  try { if (opts && opts.images) window.__aikoImg = { n: opts.images.length, quand: Date.now() }; } catch (_) {}
  if (opts && opts.images && opts.images.length) { let k = chat.length - 1; while (k > 0 && chat[k].role !== 'user') k--; const urls = await Promise.all(opts.images.map(blobVersURL)); chat[k] = { role: chat[k].role, content: [{ type: 'text', text: String(chat[k].content || '') }].concat(urls.map((u) => ({ type: 'image_url', image_url: { url: u } }))) }; }
  /* (20 déc.) VÉRIFIÉ EN VRAI sur api.llm7.io, sans clé : l'allocation gratuite se compte en jetons, par adresse IP.
     Elle envoyait ~28 000 caractères (~7 000 jetons) par message : DEUX messages vidaient l'allocation (réponse 429
     « free token allowance », reprise dans 1 h à 21 h). Sans clé, elle envoie donc l'essentiel : qui elle est, ce qu'elle
     sait de lui, ses derniers échanges. Avec une clé, rien ne change : consigne entière. */
  if ((!c.key || c.key === 'unused') && typeof moteurCompact === 'function') chat = moteurCompact(chat);
  const headers = { 'Content-Type': 'application/json' };
  if (c.key) headers.Authorization = 'Bearer ' + c.key;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), (opts && opts.delai) || 60000);
  const sig = opts && opts.signal; if (sig) { if (sig.aborted) ctl.abort(); else sig.addEventListener('abort', () => ctl.abort(), { once: true }); }
  let res;
  const _sansR = (window.__sansRaison = window.__sansRaison || {});
  const _corps = (avecR) => JSON.stringify(Object.assign({ model: c.model, messages: chat, temperature: 0.8, max_tokens: Math.max((opts && opts.maxTokens) || 600, 1200) },
    avecR && !_sansR[c.model] && /gpt-oss|reason|nemotron|think|qwq|r1\b|flint/i.test(String(c.model || '')) ? { reasoning_effort: 'low' } : {}));
  try { res = await fetch(c.url.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers, signal: ctl.signal, body: _corps(true) });
    /* (20 déc.) VÉRIFIÉ EN VRAI : api.llm7.io refuse maintenant reasoning_effort sur gpt-oss:20b (400 « does not support
       reasoning ») — son moteur numéro un échouait à CHAQUE message. On réessaie une fois sans, et on s'en souvient. */
    if (res.status === 400) { let d0 = ''; try { d0 = await res.clone().text(); } catch (_) {}
      if (/support reasoning|reasoning_effort|unsupported_model_feature/i.test(d0)) { _sansR[c.model] = 1; res = await fetch(c.url.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers, signal: ctl.signal, body: _corps(false) }); } }
  }   // (17 déc.) mesuré : les moteurs gratuits qui « raisonnent » dépensent leur budget à réfléchir ; à 120 ils rendaient un texte vide (0 réponse valable sur 6), à 1200 : 6 sur 6
  catch (e) { if (sig && sig.aborted) throw new Error('préemptée'); throw new Error(e && e.name === 'AbortError' ? 'le modèle met trop de temps à répondre' : 'pas de connexion à Internet, ou modèle injoignable (' + c.url.replace(/^https?:\/\//, '').split('/')[0] + ')'); }
  finally { clearTimeout(t); }
  if (!res.ok) { let d = ''; try { d = (await res.text()).slice(0, 160); } catch (_) {} const ra = parseFloat(res.headers.get('Retry-After') || '') || (() => { const q = String(d).match(/retry in (\d+)\s*s/i) || String(d).match(/(\d+)\s*seconds/i); return q ? +q[1] : 0; })(); const er = new Error('le modèle a répondu HTTP ' + res.status + (d ? ' : ' + d : '') + (res.status === 429 || res.status === 402 ? ' (trop de demandes : attends un peu ou ajoute une clé dans 🧠)' : '')); if (ra > 0) er.retryMs = ra * 1000; throw er; }
  let text = '', _pense = '';
  try { const j = await res.json(); const m = (j.choices && j.choices[0] && j.choices[0].message) || {};
    text = String(m.content || ''); _pense = String(m.reasoning || m.reasoning_content || ''); } catch (_) { throw new Error('réponse du modèle illisible'); }
  /* Vide ET une réflexion dans le champ à part : le modèle a tout dépensé à réfléchir. Ce n'est pas une panne, c'est un
     réglage — on le dit tel quel pour que le journal des moteurs soit juste et qu'il sache quoi changer. */
  if (!text.trim() && _pense.trim()) throw new Error('le modèle a tout dépensé en réflexion (' + _pense.trim().length + ' car.) sans rien répondre');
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
const pourClaude = (o) => { if (!o) return o; const c = Object.assign({}, o); delete c.fond; delete c.signal; delete c.delai; delete c.pour; return c; };
/* (23 déc.) CARNET DE BORD. Constaté dans sa vraie mémoire : il a ouvert la page à 8 h 18, le point du jour a été compté comme fait,
   mais RIEN ne dit qui a répondu (Claude, un moteur internet, ou la phrase de secours), ni ce qu'elle a dit — ce qu'elle dit d'elle-même
   n'entrait dans aucun souvenir. On note donc, en 30 lignes tournantes : la version ouverte, qui a pensé (ou pourquoi personne),
   et le début de ce qu'elle a dit sans qu'on lui parle. C'est ce qui permet de constater, au lieu de supposer. Ne voyage pas avec son esprit. */
const BUILD = '2026-12-23q';
function diagNote(ev, d) { try { if (!Array.isArray(life.diag)) life.diag = []; life.diag.push({ t: Date.now(), ev: String(ev), d: String(d == null ? '' : d).slice(0, 180) }); life.diag = life.diag.slice(-30); saveLife(); } catch (_) {} }
setTimeout(() => { try { diagNote('ouverture', BUILD + ' · cerveau ' + (typeof modeCerveau === 'function' ? modeCerveau() : '?') + ' · Claude ' + (cap.sample ? 'disponible' : cap.claude ? 'mis de côté' : 'absent') + ' · mémoire ' + (cap.doc ? 'reliée' : 'locale') + ' · outils ' + (TOOLS.mcp ? TOOLS.list.length : 'aucun')); } catch (_) {} }, 12000);
async function brainSample(msgs, opts) {
  const t0 = Date.now();
  try { const out = await brainSample0(msgs, opts); diagNote('pense', (out && out.via || (typeof cap !== 'undefined' && cap.sample && !window.__noClaude ? 'claude' : 'moteur')) + (out && out.claudeRefus ? ' (après refus de Claude)' : '') + ', ' + Math.round((Date.now() - t0) / 100) / 10 + ' s' + (opts && opts.fond ? ', en fond' + (opts.pour ? ' (' + opts.pour + ')' : '') : '')); return out; }
  catch (e) { if (!(e && e.annulee)) diagNote('pense-échec', (e && (e.code || e.message)) || e); throw e; }
}
async function brainSample0(msgs, opts) {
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

/* ---------- rendu ---------- */
// Appareil modeste (tactile ou peu de cœurs) : on allège le rendu.
const LOW = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || (navigator.hardwareConcurrency || 8) <= 4;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  /* (31 déc.) Avant : sans affichage 3D, la page s'arrêtait ici et PLUS RIEN ne marchait, même la conversation (constaté en ouvrant
     son site dans un navigateur sans 3D). Maintenant : son corps ne s'affiche pas, mais elle reste là par écrit. Le « rendu » est
     remplacé par un objet qui accepte tout et ne fait rien ; rien ne change sur un appareil qui a la 3D. */
  loaderMsg.textContent = "Affichage 3D indisponible sur cet appareil : je reste avec toi par écrit.";
  window.__sans3d = true; console.warn('sans 3D', e);
  renderer = (() => { const cv = document.createElement('canvas'), f = function () {}; let px;
    px = new Proxy(f, { get(t, k) { if (k === 'domElement') return cv; if (k === Symbol.toPrimitive) return () => 0; if (k === 'then') return undefined; if (k === Symbol.iterator) return function* () {}; if (k === 'length') return 0; return px; },
      apply() { return px; }, construct() { return px; }, set() { return true; }, has() { return true; } });
    return px; })();
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2));
/* Peau allégée sur les GPU à 256 vecteurs d'uniformes par sommet (≈ 43 % des téléphones Android, d'après web3dsurvey) : moins d'appuis
   simultanés et de marques gardées, même rendu. Filet : si un programme de rendu ne se compile pas sur l'appareil, on note l'erreur
   (visible dans « tes moteurs » et la console), on bascule en peau allégée et on recharge UNE fois. Cause probable du « toute blanche ». */
const GPU_LIM = (() => { try { const gl = renderer.getContext(); return { vu: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS), fu: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS), vary: gl.getParameter(gl.MAX_VARYING_VECTORS) }; } catch (_) { return { vu: 256, fu: 224, vary: 15 }; } })();
const PEAU_LEGERE = GPU_LIM.vu < 512 || (() => { try { return localStorage.getItem('aiko.peauLegere') === '1'; } catch (_) { return false; } })();
try { renderer.debug.onShaderError = (gl, program, vs, fs) => {
  let log = ''; try { log = (gl.getProgramInfoLog(program) || '') + ' ' + (gl.getShaderInfoLog(vs) || '') + ' ' + (gl.getShaderInfoLog(fs) || ''); } catch (_) {}
  window.__shaderErr = String(log).trim().slice(0, 400) || 'programme de rendu refusé'; console.error('Aiko — shader refusé par cet appareil :', window.__shaderErr, GPU_LIM);
  try { if (localStorage.getItem('aiko.peauLegere') !== '1') { localStorage.setItem('aiko.peauLegere', '1'); if (!sessionStorage.getItem('aiko.recharge')) { sessionStorage.setItem('aiko.recharge', '1'); setTimeout(() => location.reload(), 600); } } } catch (_) {}
}; } catch (_) {}
{ // perte du contexte WebGL (mémoire GPU saturée sur mobile) : on le signale, on laisse three.js le récupérer, sinon on recharge une fois
  const cv = renderer.domElement; let lostT = 0;
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); try { showToast('Affichage interrompu, je le relance…'); } catch (_) {}
    clearTimeout(lostT); lostT = setTimeout(() => { let n = 0; try { n = Number(sessionStorage.getItem('aiko.ctxreload') || 0); } catch (_) {} if (n < 2) { try { sessionStorage.setItem('aiko.ctxreload', String(n + 1)); } catch (_) {} location.reload(); } }, 5000); }, false);
  cv.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); try { showToast('Affichage rétabli'); } catch (_) {} }, false);
  window.__ctxLose = () => { const x = renderer.getContext().getExtension('WEBGL_lose_context'); if (x) { x.loseContext(); setTimeout(() => x.restoreContext(), 1500); } };
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;   // (18 déc.) filtrage doux aussi sur les appareils modestes : sur la peau, une ombre à bord dur se voit comme un défaut
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
const hemi = new THREE.HemisphereLight(0xfff2e6, window.__gnd ?? 0x9c9a9e, 1.15); window.__hemi = hemi;   // sol gris neutre et clair : les creux (sous les fesses, genoux) ne virent plus au rouge sombre
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(1.6, 3.2, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 9;
sun.shadow.camera.left = -1.3; sun.shadow.camera.right = 1.3;
sun.shadow.camera.top = 1.6; sun.shadow.camera.bottom = -1.3;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.004; sun.shadow.radius = 2;   // (18 déc.) le décalage valait 25 mm, soit environ 10 texels de la carte d'ombre : il effaçait toutes les ombres que son corps se fait à lui-même (menton sur le cou, dessous de poitrine, bras sur le buste), d'où l'aspect plastique. Mesuré à 25 / 8 / 4 / 2 / 1 mm : à 4 mm les ombres reviennent sans « acné d'ombre » (fines rayures sur la peau). Garde-fou : window.__ombreBiais remet l'ancienne valeur.
try { if (typeof window.__ombreBiais === 'number') sun.shadow.normalBias = window.__ombreBiais; } catch (_) {}
scene.add(sun);
// Lumières de contour douces (repris de la version « All-in-One ») : détachent la silhouette du fond
const rimA = new THREE.DirectionalLight(0x7fd8ff, 0), rimB = new THREE.DirectionalLight(0xff6f9a, 0);
rimA.position.set(-2.2, 1.6, -2.4); rimB.position.set(2.2, 1.4, -2.2);
scene.add(rimA, rimB);

/* (29 déc.) AVATAR : lumière moins plate + peau satinée + bas du visage affiné, comparés en photo de son visage dans la page. Le flash qui suit la caméra
   (0,45) et l'ambiance (0,75) écrasaient le modelé. Retour à l'ancien, les trois d'un coup : localStorage aiko.avatar29 = '0'. */
/* (31 déc.) Aman : « l'avatar a encore baissé en qualité ». Ces trois réglages du 29 déc. (lumière, peau satinée, bas du visage) ne s'appliquent plus : retour à son apparence d'avant. Pour les revoir : localStorage aiko.avatar29 = '1'. */
const AV29 = (() => { try { return localStorage.getItem('aiko.avatar29') === '1'; } catch (_) { return false; } })();
const camFill = new THREE.DirectionalLight(0xfff1e8, window.__fill ?? (AV29 ? 0.12 : 0.45)); scene.add(camFill, camFill.target); window.__camFill = camFill; window.__scene = scene;   // flash doux qui suit la caméra (0,75 aplatissait le modelé et surexposait les épaules ; mesuré)
const rim = new THREE.DirectionalLight(0xffe2d0, 0.55); window.__rim = rim;   // contour pêche doux (l'orange-rouge donnait des fesses rouges vues de dos)
rim.position.set(-2.5, 1.4, -2.2);
scene.add(rim);

const ground = new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), new THREE.ShadowMaterial({ opacity: 0.28 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Le modèle vit dans un « rig » : c'est lui qu'on tourne ou qu'on couche pour les poses.
const rig = new THREE.Group();
rig.rotation.order = 'YXZ';
scene.add(rig);
const propMat = new THREE.MeshStandardMaterial({ color: 0x2c221a, roughness: 0.92 });
const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 28), propMat);
const bedMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), propMat);
[stool, bedMesh].forEach((m) => { m.visible = false; m.castShadow = true; m.receiveShadow = true; scene.add(m); });
const BED_H = 0.3;

// Cible du regard : attachée à la caméra, donc elle te regarde quel que soit l'angle.
const lookAtTarget = new THREE.Object3D();
camera.add(lookAtTarget);
scene.add(camera);

/* ---------- orbite / pointeur ---------- */
const target = new THREE.Vector3(0, 1.18, 0);
const WORLD = { x: 0, z: 0 };       // où elle se trouve réellement dans la pièce (déplacement réel des mouvements : elle avance vraiment, ses pieds ne glissent plus)
const camFollow = { x: 0, z: 0 };   // suivi doux du corps quand elle se déplace
const CAM = { yaw: 0, pitch: 0.05, dist: 2.4, pitchMin: -1.25, pitchMax: 1.45, min: 0.3, max: 12, px: 0, py: 0, frame: 0 };   // px/py : décalage (pan) ; frame : cadrage choisi au double-tap
const mouse = new THREE.Vector2(0, 0);
let stageRect = { left: 0, top: 0, width: 1, height: 1 };

const CAMS = { yaw: null, pitch: 0, dist: 0, px: 0, py: 0, t: performance.now(), ty: null };   // caméra affichée (lissée)
/* ÉLAN (inertie, comme enableDamping d'OrbitControls) : pendant le glissé, l'image suit le doigt SANS retard ; au lâcher, la rotation garde
   sa vitesse et ralentit en douceur (même décroissance qu'OrbitControls : facteur 0,05 par image à 60 i/s, soit ~3,1 par seconde).
   Doigt arrêté avant de lâcher (plus de 80 ms) : aucun élan, l'image ne dérive pas. */
const CAMV = { yaw: 0, pitch: 0, t: 0, on: false, k: 3.1, max: 6 };
/* CONTACT AVEC SA PEAU (« bras à ressort » des caméras de jeu, appliqué à son corps) : on interroge le corps de collision exact (surfSigned,
   même outil que le toucher). Si la caméra entre dans sa peau, elle recule le long du bras jusqu'à 3 cm de la peau ; le plan de coupe
   avant passe alors de 10 cm à 1 cm (recette des moteurs : sinon la peau est découpée avant même d'être touchée). La même règle partout. */
const CAM_COL = { actif: false, d: 0, marge: 0.03, sol: 0.05 };
const CAM_OS = ['head', 'neck', 'upperChest', 'chest', 'spine', 'hips', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand', 'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftFoot', 'rightFoot'];   // assez pour savoir si la caméra est près d'elle
const _cc = { o: new THREE.Vector3(), d: new THREE.Vector3(), p: new THREE.Vector3(), b: new THREE.Box3(), v: new THREE.Vector3(), r: {} };
function camSnap(keys) { if (CAMS.yaw === null) return; for (const n of keys) CAMS[n] = CAM[n]; }
function _camDehors(p) { const s = surfSigned(p, 0, _cc.r, 0.4); return s === null || s >= CAM_COL.marge; }
function camCorps(tx, ty, tz) {
  let near = 0.1; CAM_COL.actif = false;
  const libre = window.__noCamCorps || typeof SURF === 'undefined' || !SURF.ok || !vrm || !vrm.humanoid;
  CAM.min = libre ? 0.3 : 0.04;                                        // sans corps de collision : l'ancienne limite fixe
  if (!libre) {
    _cc.b.makeEmpty(); const H = vrm.humanoid;
    for (const n of CAM_OS) { let o = null; try { o = H.getNormalizedBoneNode(n); } catch (_) {} if (o) _cc.b.expandByPoint(o.getWorldPosition(_cc.v)); }
    if (!_cc.b.isEmpty() && _cc.b.distanceToPoint(camera.position) < 0.35) {   // près d'elle seulement (la chair dépasse les os de ~25 cm au plus)
      near = 0.01; surfUpdate();
      const s0 = surfSigned(camera.position, 0, _cc.r, 0.4);
      if (s0 !== null && s0 >= CAM_COL.marge && s0 < CAM_COL.marge + 0.01) { CAM_COL.actif = true; CAM_COL.d = CAMS.dist; }   // posée contre la peau (bande de 1 cm) : le zoom avant reste bloqué
      if (s0 !== null && s0 < CAM_COL.marge) {
        _cc.o.set(tx, ty, tz); _cc.d.copy(camera.position).sub(_cc.o); const D = _cc.d.length();
        if (D > 1e-4) {
          _cc.d.multiplyScalar(1 / D); let lo = D, hi = D, ok = false;
          while (hi < D + 0.9) { hi += 0.02; _cc.p.copy(_cc.o).addScaledVector(_cc.d, hi); if (_camDehors(_cc.p)) { ok = true; break; } lo = hi; }
          if (ok) {
            for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; _cc.p.copy(_cc.o).addScaledVector(_cc.d, m); if (_camDehors(_cc.p)) hi = m; else lo = m; }
            camera.position.copy(_cc.o).addScaledVector(_cc.d, hi); CAMS.dist = hi; CAM_COL.actif = true; CAM_COL.d = hi;
          }
        }
      }
    }
  }
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
}
function updateCamera() {
  const now = performance.now(), dt = Math.min(0.1, (now - CAMS.t) / 1000); CAMS.t = now;
  if (CAMS.yaw === null) Object.assign(CAMS, { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, px: CAM.px, py: CAM.py });
  if (CAMV.on) {                                                       // élan après le lâcher
    if (pointers.size) CAMV.on = false;
    else {
      CAM.yaw += CAMV.yaw * dt; const p = CAM.pitch + CAMV.pitch * dt; CAM.pitch = clamp(p, CAM.pitchMin, CAM.pitchMax); if (p !== CAM.pitch) CAMV.pitch = 0;
      const f = Math.exp(-dt * CAMV.k); CAMV.yaw *= f; CAMV.pitch *= f; if (Math.abs(CAMV.yaw) + Math.abs(CAMV.pitch) < 0.02) CAMV.on = false;
      camSnap(['yaw', 'pitch']);
    }
  }
  const k = 1 - Math.exp(-dt * (CAM.slow ? 2.4 : 9));                // rejoint la cible en ~0,3 s (plus lentement quand la caméra auto cadre)
  for (const n of ['yaw', 'pitch', 'dist', 'px', 'py']) CAMS[n] += (CAM[n] - CAMS[n]) * k;
  CAMS.ty = CAMS.ty === null ? target.y : CAMS.ty + (target.y - CAMS.ty) * (1 - Math.exp(-dt * 3));   // le suivi vertical est encore plus doux
  const C = CAMS;
  const rx = Math.cos(C.yaw), rz = -Math.sin(C.yaw);      // vecteur « droite » de l'écran
  const tx = target.x + C.px * rx, ty = C.ty + C.py, tz = target.z + C.px * rz;
  if (!window.__noCamSol) {                                // le sol (toujours à y = 0 sous ses pieds) : la caméra ne descend pas dessous
    const pm = Math.asin(clamp((CAM_COL.sol - ty) / Math.max(0.05, C.dist), -1, 1));
    if (C.pitch < pm) { C.pitch = Math.min(pm, CAM.pitchMax); if (CAM.pitch < C.pitch) CAM.pitch = C.pitch; CAMV.pitch = 0; }
  }
  /* (19 déc.) SA TÊTE HORS CADRE : dans la villa, mondeCamera rapproche la caméra pour ne pas traverser les murs ;
     le cadre rétrécit, son centre reste bas, et c'est la tête qui saute. Ce garde-fou ne peut que REMONTER le cadre,
     et seulement quand sa tête en sortirait — il ne touche ni aux gros plans, ni au mode jeu, ni à un cadrage choisi. */
  const ty2 = ty;
  const cp = Math.cos(C.pitch), sp = Math.sin(C.pitch);
  camera.position.set(tx + C.dist * cp * Math.sin(C.yaw), ty2 + C.dist * sp, tz + C.dist * cp * Math.cos(C.yaw));
  camCorps(tx, ty, tz);
  if (typeof mondeCamera === 'function') mondeCamera(tx, ty, tz, dt);      // dans sa maison : la caméra passe devant les murs au lieu de rester derrière
  if (!window.__noCamSol && camera.position.y < CAM_COL.sol) camera.position.y = CAM_COL.sol;
  camera.lookAt(tx, ty2, tz);
  /* (19 déc.) SA TÊTE HORS CADRE. Je n'essaie plus de PRÉDIRE la hauteur visible (champ de vision, proportions du
     canevas, mise à l'échelle CSS, murs qui rapprochent la caméra : trop d'inconnues, mon calcul se trompait).
     Je REGARDE où tombe le sommet de son crâne à l'écran, et je corrige l'écart. Boucle fermée : quelles que soient
     les conditions, en quelques images sa tête est dans le cadre. Ne peut que remonter, jamais descendre. */
  if (!window.__noCamTete && CAM.frame === 0 && C.dist > 1.8 && !(typeof PILOTE !== 'undefined' && PILOTE.on) && !(typeof AUTOCAM !== 'undefined' && AUTOCAM.hold)) {
    try {
      const hd = vrm && vrm.humanoid && vrm.humanoid.getNormalizedBoneNode('head');
      if (hd) {
        camera.updateMatrixWorld();
        hd.getWorldPosition(_po); _po.y += craneDy() * 0.85;
        const ndc = _po.project(camera).y;                      // 1 = bord haut de l'image
        if (ndc > 0.88 && ndc < 6) {
          const demi = Math.tan(camera.fov * Math.PI / 360) * Math.max(0.5, C.dist);
          const dy = Math.min((ndc - 0.88) * demi, 0.25);       // par petits pas : le mouvement reste invisible
          CAM.py += dy; C.py += dy;
        }
      }
    } catch (_) {}
  }
  // Lumière d'appoint qui suit la caméra (comme le flash doux d'un photographe) : sous tous les angles, plus de zones
  // plongées dans l'ombre ni de taches rougeâtres dans la pénombre de la peau.
  camFill.position.set(camera.position.x + (camera.position.y - ty) * 0, camera.position.y + 0.9, camera.position.z);
  camFill.target.position.set(tx, ty, tz); camFill.target.updateMatrixWorld();
}

const pointers = new Map();
let pinchD0 = 0, pinchDist0 = 0, pinchC0 = null, camPanZ = 0;
const TAP = { x: 0, y: 0, t: 0, ok: false, fin: 0 };                     // double-tap : deux VRAIS tapotements (moins de 10 px, moins de 300 ms chacun)
/* Profondeur du point saisi : le rayon du doigt touche sa peau (corps de collision) ; sinon le plan du pivot. Ce point reste sous le doigt. */
const _cz = { rc: new THREE.Raycaster(), v: new THREE.Vector2(), f: new THREE.Vector3() };
function camProfondeur(cx, cy) {
  let z = CAMS.yaw === null ? CAM.dist : CAMS.dist;
  try {
    if (typeof SURF !== 'undefined' && SURF.ok && SURF.bvh) {
      surfUpdate(); _cz.v.set(((cx - stageRect.left) / stageRect.width) * 2 - 1, -(((cy - stageRect.top) / stageRect.height) * 2 - 1)); _cz.rc.setFromCamera(_cz.v, camera);
      const h = SURF.bvh.raycastFirst(_cz.rc.ray, THREE.DoubleSide); if (h) { camera.getWorldDirection(_cz.f); const zz = h.point.clone().sub(camera.position).dot(_cz.f); if (zz > 0.01) z = zz; }
    }
  } catch (_) {}
  return z;
}
function camEchelle() { return 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, stageRect.height); }   // mètres par pixel à 1 m de distance

stage.addEventListener('pointerdown', (e) => {
  try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  stage.classList.add('dragging');
  CAMV.on = false; CAMV.yaw = CAMV.pitch = 0; CAMV.t = e.timeStamp; camPanZ = 0;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchD0 = Math.hypot(a.x - b.x, a.y - b.y);
    pinchDist0 = CAM.dist; pinchC0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; camPanZ = camProfondeur(pinchC0.x, pinchC0.y);
  }
  if (pointers.size === 1) Object.assign(TAP, { x: e.clientX, y: e.clientY, t: e.timeStamp, ok: true }); else TAP.ok = false;
});
const FRAMES = [{ py: -0.38, dist: 3.9 }, { py: 0, dist: 2.2 }, { py: 0.27, dist: 0.95 }];   // corps entier, buste, visage
function cycleFrame() { CAM.frame = (CAM.frame + 1) % FRAMES.length; if (typeof camFit === 'function') { const kd = ['corps', 'buste', 'visage'][CAM.frame]; if (camFit(kd)) { AUTOCAM.fit = kd; camBtnSync(); return; } } const f = FRAMES[CAM.frame]; CAM.py = f.py * (body.k || 1); CAM.px = 0; CAM.dist = f.dist * (body.k || 1); }
/* Zoom vers le point visé (comme dans les jeux) : ce qui est sous le curseur ou entre les doigts reste en place pendant qu'on zoome.
   Calcul exact : la caméra avance le long de son axe ; pour qu'un point à l'écart (ox, oy) pixels reste au même endroit, le pivot glisse de
   ox × (2·tan(fov/2) / hauteur) × (d0 − d1) — vrai quelle que soit la profondeur du point (l'ancien facteur fixe 0,0012 le faisait glisser). */
function camZoomVers(d1, cx, cy) {
  if (CAM_COL.actif) { CAM.dist = Math.max(CAM.dist, CAM_COL.d); d1 = Math.max(d1, CAM_COL.d); }   // contre sa peau : on n'avance plus
  const d0 = CAM.dist; d1 = clamp(d1, CAM.min, CAM.max); if (d1 === d0) return;
  const ox = cx - (stageRect.left + stageRect.width / 2), oy = cy - (stageRect.top + stageRect.height / 2), kk = camEchelle() * (d0 - d1);
  const cpv = Math.max(0.3, Math.cos(CAMS.yaw === null ? CAM.pitch : CAMS.pitch));
  CAM.dist = d1; CAM.px = clamp(CAM.px + ox * kk, -2, 2); CAM.py = clamp(CAM.py - oy * kk / cpv, -1.4, 1.0); }
/* Déplacement : le point saisi reste sous le doigt (pixels × mètres par pixel à sa profondeur). */
function camPan(dx, dy, z) {
  const kk = camEchelle() * (z || (CAMS.yaw === null ? CAM.dist : CAMS.dist)), cpv = Math.max(0.3, Math.cos(CAMS.yaw === null ? CAM.pitch : CAMS.pitch));
  CAM.px = clamp(CAM.px - dx * kk, -2, 2); CAM.py = clamp(CAM.py + dy * kk / cpv, -1.4, 1.0); }

stage.addEventListener('pointermove', (e) => {
  mouse.x = clamp(((e.clientX - stageRect.left) / stageRect.width) * 2 - 1, -1, 1);
  mouse.y = clamp(-(((e.clientY - stageRect.top) / stageRect.height) * 2 - 1), -1, 1);
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (TAP.ok && Math.hypot(e.clientX - TAP.x, e.clientY - TAP.y) > 10) TAP.ok = false;
  if (pointers.size === 1 && (e.shiftKey || (e.buttons & 2))) {           // ordinateur : clic droit ou Maj + glisser = déplacer
    if (!camPanZ) camPanZ = camProfondeur(e.clientX - dx, e.clientY - dy);
    camPan(dx, dy, camPanZ); camSnap(['px', 'py']);
  } else if (pointers.size === 1) {
    const dyaw = -dx * 0.005, p0 = CAM.pitch;
    CAM.yaw += dyaw;
    CAM.pitch = clamp(CAM.pitch + dy * 0.004, CAM.pitchMin, CAM.pitchMax);
    const t = (e.timeStamp - CAMV.t) / 1000; CAMV.t = e.timeStamp;       // vitesse du doigt (lissée sur ~40 ms) pour l'élan
    if (t > 0 && t < 0.1) { const a = Math.min(1, t / 0.04); CAMV.yaw += (dyaw / t - CAMV.yaw) * a; CAMV.pitch += ((CAM.pitch - p0) / t - CAMV.pitch) * a; }
    else if (t >= 0.1) { CAMV.yaw = CAMV.pitch = 0; }
    camSnap(['yaw', 'pitch']);
  } else if (pointers.size === 2 && pinchD0 > 0) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    camZoomVers(pinchDist0 * pinchD0 / Math.max(40, d), c.x, c.y);      // on zoome là où sont les doigts
    // deux doigts qui glissent ensemble : déplacer l'image
    if (pinchC0) camPan(c.x - pinchC0.x, c.y - pinchC0.y, Math.max(0.02, camPanZ - (pinchDist0 - CAM.dist)));   // la caméra a avancé de (d0 − d) : le point saisi est d'autant plus près
    pinchC0 = c;
    camSnap(['dist', 'px', 'py']);
  }
});

function endPointer(e) {
  const seul = pointers.size === 1;
  pointers.delete(e.pointerId);
  pinchD0 = 0; pinchC0 = null; camPanZ = 0;
  if (!pointers.size) stage.classList.remove('dragging');
  if (seul && e.type === 'pointerup') {
    const v = Math.hypot(CAMV.yaw, CAMV.pitch);
    if (e.timeStamp - CAMV.t < 80 && v > 0.3) { const s = Math.min(1, CAMV.max / v); CAMV.yaw *= s; CAMV.pitch *= s; CAMV.on = true; } else { CAMV.yaw = CAMV.pitch = 0; }
    if (TAP.ok && e.timeStamp - TAP.t < 300) { if (TAP.fin && e.timeStamp - TAP.fin < 350) { TAP.fin = 0; cycleFrame(); } else TAP.fin = e.timeStamp; }   // double-tap : corps entier → buste → visage
    TAP.ok = false;
  }
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('pointercancel', endPointer);
/* Molette : même zoom quelle que soit l'unité envoyée (pixels, lignes de ~16 px, pages), le pincement du pavé tactile (Ctrl + molette,
   petits écarts) compte davantage, et un seul évènement ne peut pas faire plus qu'un cran et demi (une rafale ne fait pas sauter la caméra). */
stage.addEventListener('wheel', (e) => {
  e.preventDefault();
  let dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? Math.max(1, stageRect.height) : 1);
  if (e.ctrlKey) dy *= 6;
  camZoomVers(CAM.dist * Math.exp(clamp(dy, -160, 160) * 0.0012), e.clientX, e.clientY);   // la molette zoome vers le curseur
}, { passive: false });

function resize() {
  const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
  renderer.setSize(w, h);
  try { reliefTaille(); } catch (_) {}
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  stageRect = stage.getBoundingClientRect();
}
{ let rq = 0; new ResizeObserver(() => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; resize(); }); }).observe(stage); }
resize();
/* Le texte d'Aiko ne couvre jamais son corps : la scène se resserre au-dessus du texte et des boutons (paliers de 40 px : pas de saccade). */
{
  const ctl = document.querySelector('.controls'), main = document.querySelector('main');
  const fit = () => {
    const panel = document.getElementById('panel');
    const parts = [...ctl.children].filter((c) => c !== panel && !c.hidden && c.offsetHeight);   // le panneau tenues s'ouvre par-dessus
    const h = parts.reduce((a, c) => a + c.offsetHeight + 8, 0) + 20;
    main.style.setProperty('--ctl', Math.ceil(h / 40) * 40 + 'px');
  };
  let fq = 0; const fitL = () => { if (!fq) fq = requestAnimationFrame(() => { fq = 0; fit(); }); };   // hors de la boucle d'observation : pas d'erreur ResizeObserver
  new ResizeObserver(fitL).observe(ctl);
  new MutationObserver(fitL).observe(ctl, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  fit();
}

/* ══ RELIEF : occlusion ambiante GTAO (« Ground Truth Ambient Occlusion », pass officielle de three.js r160) ══
   Assombrit doucement, à chaque image et dans toutes les poses, les endroits où la lumière ambiante n'entre pas : pli sous les seins,
   sillon et pli des fesses, aisselles, creux du genou, entre les doigts, contact du corps avec un meuble.
   - La profondeur vient du rendu principal lui-même (pas d'un second rendu de la scène) : les creux du toucher, la chair qui bouge et les
     cheveux sont donc pris tels qu'on les voit ; les normales sont reconstruites depuis la profondeur.
   - Réglage : « relief auto / on / off » dans le chat (aiko.relief). Auto = actif seulement une fois l'affichage mesuré fluide, sauf GPU modeste (peau allégée) ; si l'affichage
     rame deux fois de suite, le relief se coupe AVANT qu'on baisse la netteté.
   - Si quoi que ce soit échoue (chargement, compilation), on revient au rendu direct d'avant, sans rien casser. */
const RELIEF = { mode: 'off', etat: 'non', actif: false, comp: null, gtao: null, lentT: 0, echec: '', coupe: '', ech: 1 };   // OFF par défaut (4 déc. soir) : en auto il s'allumait/s'éteignait tout seul et faisait passer la peau de bronzée (ombres chaudes) à pâle. On garde l'aspect stable d'avant ; « relief on » pour l'essayer.
try { const v = localStorage.getItem('aiko.relief'); if (v === 'on' || v === 'off' || v === 'auto') RELIEF.mode = v; } catch (_) {}
const RELIEF_P = { radius: 0.14, distanceExponent: 1.2, thickness: 0.6, scale: 1.1, samples: 16, intensite: 0.8, lissage: 10, teinte: [0.8, 1.0, 1.12] };   // teinte adoucie (4 déc. soir) : l'ancienne [0.5,0.95,1.2] bronzait trop toute ombre ; chaleur légère, ni orange ni cendré
// teinte : l'ombre d'un pli de peau n'est pas grise mais chaude (la lumière qui traverse la chair ressort rouge) : le rouge s'assombrit moins que le
// vert et le bleu. Essai en gris neutre (4 déc.) : entre les seins et dans le sillon, la peau devenait cendrée → rejeté.
function reliefVoulu() { if (RELIEF.mode === 'off') return false; if (!renderer.capabilities.isWebGL2) return false; if (RELIEF.mode === 'on') return true; return !PEAU_LEGERE && !RELIEF.coupe; }
function reliefTaille() { if (!RELIEF.comp) return; const w = stage.clientWidth || 1, h = stage.clientHeight || 1; RELIEF.comp.setPixelRatio(renderer.getPixelRatio()); RELIEF.comp.setSize(w, h); }
async function reliefCharger() {
  if (RELIEF.etat === 'charge' || RELIEF.etat === 'ok' || RELIEF.etat === 'echec') return;
  RELIEF.etat = 'charge';
  try {
    globalThis.__AIKO_THREE = THREE;
    const M = await import('./lib/fx/aiko-ao.js');
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
    // L'image passe par un tampon intermédiaire. Pour qu'elle soit EXACTEMENT celle du rendu direct (mêmes couleurs, ciel et vitres non
    // tone-mappés, rendu ACES / neutre / AgX choisi), le tampon est déclaré « comme l'écran » : three.js r160 applique alors le tone mapping
    // et l'encodage sRGB dans chaque matériau, comme sans relief (drapeau isXRRenderTarget, seul moyen prévu par three.js pour cela).
    const comme = (t) => { t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; return t; };   // RGBA8 imposé : même format pour le tampon lissé (MSAA) et sa texture, sinon la copie de l'un vers l'autre échoue
    const rt = comme(new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.UnsignedByteType, samples: 4, depthTexture: new THREE.DepthTexture(sz.x, sz.y, THREE.FloatType) }));   // profondeur 32 bits : normales reconstruites propres, sans marches
    const comp = new M.EffectComposer(renderer, rt); comme(comp.renderTarget2);
    comp.addPass(new M.RenderPass(scene, camera));
    const gtao = new M.GTAOPass(scene, camera, 4, 4);
    // GTAOPass r160 plante si on lui donne une profondeur extérieure (il lit son propre tampon de normales, défaut corrigé dans les versions suivantes) :
    // on le construit normalement, on libère son tampon de normales (jamais rendu ici) et on branche la profondeur du rendu principal à la main.
    const profondeur = (dt) => { gtao.depthTexture = dt; gtao.normalTexture = undefined; gtao._renderGBuffer = false;
      for (const m of [gtao.gtaoMaterial, gtao.pdMaterial]) { if (m.defines.NORMAL_VECTOR_TYPE !== 0 || m.defines.DEPTH_SWIZZLING !== 'x') { m.defines.NORMAL_VECTOR_TYPE = 0; m.defines.DEPTH_SWIZZLING = 'x'; m.needsUpdate = true; } m.uniforms.tNormal.value = null; m.uniforms.tDepth.value = dt; }
      gtao.depthRenderMaterial.uniforms.tDepth.value = dt; };
    try { gtao.normalRenderTarget.dispose(); } catch (_) {} gtao.normalRenderTarget = { setSize() {}, dispose() {}, texture: null, depthTexture: null };
    profondeur(rt.depthTexture);
    RELIEF.ech = 1;   // pleine résolution partout : à demi-résolution (essai du 4 déc.), le bord des cuisses et du sillon prenait une frange sombre en escalier → rejeté
    { const s0 = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => s0(Math.max(2, Math.round(w * RELIEF.ech)), Math.max(2, Math.round(h * RELIEF.ech))); }
    { const r0 = gtao.render.bind(gtao); gtao.render = (r, wb, rb, dt, mk) => { if (rb.depthTexture && rb.depthTexture !== gtao.depthTexture) profondeur(rb.depthTexture); const u = gtao.blendMaterial.uniforms; u.tDepth.value = gtao.depthTexture; u.px.value.set(1 / rb.width, 1 / rb.height); u.cn.value = camera.near; u.cf.value = camera.far; return r0(r, wb, rb, dt, mk); }; }   // la profondeur de l'image qu'on vient de rendre
    gtao.updateGtaoMaterial({ radius: RELIEF_P.radius, distanceExponent: RELIEF_P.distanceExponent, thickness: RELIEF_P.thickness, scale: RELIEF_P.scale, samples: RELIEF_P.samples, screenSpaceRadius: false });
    gtao.updatePdMaterial({ radius: RELIEF_P.lissage, rings: 2, samples: 16 });
    gtao.blendIntensity = RELIEF_P.intensite;
    { const m = gtao.blendMaterial, t = RELIEF_P.teinte;                                          // mélange teinté (voir RELIEF_P.teinte) à la place du gris d'origine
      // + bords : sur le contour d'un membre devant un fond lointain, l'occlusion calculée par pixel dessinait un liseré sombre en escalier
      //   (vu en gros plan, 4 déc.) alors que la couleur, elle, est lissée. Là où la profondeur saute, le pixel reprend l'ombre de ses voisins de la même surface.
      m.uniforms.tDepth = { value: rt.depthTexture }; m.uniforms.px = { value: new THREE.Vector2(1 / sz.x, 1 / sz.y) }; m.uniforms.cn = { value: camera.near }; m.uniforms.cf = { value: camera.far };
      m.fragmentShader = 'uniform float intensity; uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform vec2 px; uniform float cn; uniform float cf; varying vec2 vUv;'
        + ' float lz( vec2 uv ) { float d = texture2D( tDepth, uv ).x; return cn * cf / ( cf - d * ( cf - cn ) ); }'
        + ' void main() { float ao = texture2D( tDiffuse, vUv ).r; float z = lz( vUv ); float e = 0.0; float sa = 0.0; float sw = 0.0;'
        + ' for ( int i = 0; i < 8; i ++ ) { float a = float( i ) * 0.7853982; vec2 d = vec2( cos( a ), sin( a ) ) * px; e = max( e, abs( lz( vUv + d * 1.4 ) - z ) );'
        + '   vec2 u2 = vUv + d * 2.6; float w = step( abs( lz( u2 ) - z ) / max( z, 0.1 ), 0.006 ); sa += texture2D( tDiffuse, u2 ).r * w; sw += w; }'
        + ' float bord = smoothstep( 0.012, 0.04, e / max( z, 0.1 ) );'                              // 1 = contour (la profondeur saute)
        + ' ao = mix( ao, sw > 0.5 ? sa / sw : 1.0, bord );'                                         // sur un contour : l'ombre des voisins de la MÊME surface, sinon aucune
        + ' ao = mix( 1.0, ao, intensity );'
        + ' gl_FragColor = vec4( pow( ao, ' + t[0].toFixed(3) + ' ), pow( ao, ' + t[1].toFixed(3) + ' ), pow( ao, ' + t[2].toFixed(3) + ' ), 1.0 ); }'; m.needsUpdate = true; }
    gtao.needsSwap = false;                                                                      // toujours le même tampon : l'autre n'est jamais alloué
    comp.addPass(gtao);                                                                          // dernière passe : elle écrit directement à l'écran
    try { comp.renderTarget1.dispose(); } catch (_) {}                                           // tampon d'échange jamais utilisé (une seule passe d'effet)
    RELIEF.comp = comp; RELIEF.gtao = gtao; reliefTaille(); RELIEF.etat = 'ok'; RELIEF.actif = reliefVoulu();
  } catch (e) { RELIEF.etat = 'echec'; RELIEF.echec = String(e && e.message || e).slice(0, 200); RELIEF.actif = false; console.warn('[Aiko] relief', e); }
}
function reliefRendu() {                                                                        // vrai = l'image a été rendue avec le relief
  if (!RELIEF.actif || RELIEF.etat !== 'ok') return false;
  try { RELIEF.comp.render(); return true; }
  catch (e) { RELIEF.etat = 'echec'; RELIEF.actif = false; RELIEF.echec = String(e && e.message || e).slice(0, 200); renderer.setRenderTarget(null); console.warn('[Aiko] relief', e); return false; }
}
function reliefRegler(mode) {
  if (mode !== 'on' && mode !== 'off' && mode !== 'auto') return RELIEF.mode;
  RELIEF.mode = mode; RELIEF.coupe = ''; try { localStorage.setItem('aiko.relief', mode); } catch (_) {}
  if (reliefVoulu()) { if (RELIEF.etat === 'ok') RELIEF.actif = true; else reliefCharger(); } else RELIEF.actif = false;
  return mode;
}
function reliefDemarrage() {                                                                    // au chargement : sur ordinateur (souris, ≥ 6 cœurs, GPU complet) le relief part tout de suite ; sur tactile il attend la mesure de fluidité
  if (RELIEF.mode === 'on' || (RELIEF.mode === 'auto' && typeof LOW !== 'undefined' && !LOW && reliefVoulu())) reliefCharger();
}
function reliefSiFluide() {                                                                     // appelé par la résolution adaptative après une fenêtre FLUIDE (≥ 50 images/s) à pleine netteté
  if (RELIEF.mode === 'auto' && RELIEF.etat === 'non' && reliefVoulu()) reliefCharger();           // en auto, le relief ne démarre jamais sur un appareil qui peine déjà sans lui (épreuve « bac à essai » ralentie, 4 déc.)
}
function reliefCoupeSiLent() {                                                                   // appelé par la résolution adaptative quand l'affichage rame ; vrai = « j'ai géré, ne baisse pas la netteté cette fois »
  if (!RELIEF.actif || RELIEF.mode !== 'auto') return false;
  const t = performance.now();
  if (!RELIEF.lentT || t - RELIEF.lentT > 20000) { RELIEF.lentT = t; return true; }               // un seul passage lent (chargement, onglet qui revient) ne suffit pas : il en faut deux en 20 s
  RELIEF.actif = false; RELIEF.coupe = 'affichage trop lent'; RELIEF.lentT = 0; return true;
}   // appelé par la résolution adaptative
function reliefEtatTexte() { return RELIEF.actif ? 'actif' : RELIEF.etat === 'echec' ? 'indisponible (' + RELIEF.echec + ')' : RELIEF.coupe ? 'coupé (' + RELIEF.coupe + ')' : RELIEF.mode === 'off' ? 'désactivé' : PEAU_LEGERE ? 'non (appareil modeste)' : RELIEF.etat === 'charge' ? 'en chargement' : 'inactif'; }

/* ---------- chargement VRM ---------- */
const gltfLoader = new GLTFLoader();
gltfLoader.register((parser) => new VRMLoaderPlugin(parser));
gltfLoader.setMeshoptDecoder(MeshoptDecoder);

/* ---------- avatar réaliste (GLB, squelette Mixamo/Avaturn/Ready Player Me, visage ARKit) ----------
   On lui donne la même interface qu'un VRM : le reste de la page (poses, gestes, émotions, lèvres) ne change pas. */
const GLB_BONES = {
  hips: 'Hips', spine: 'Spine', chest: 'Spine1', upperChest: 'Spine2', neck: 'Neck', head: 'Head',
  leftEye: 'LeftEye', rightEye: 'RightEye',
  leftShoulder: 'LeftShoulder', leftUpperArm: 'LeftArm', leftLowerArm: 'LeftForeArm', leftHand: 'LeftHand',
  rightShoulder: 'RightShoulder', rightUpperArm: 'RightArm', rightLowerArm: 'RightForeArm', rightHand: 'RightHand',
  leftUpperLeg: 'LeftUpLeg', leftLowerLeg: 'LeftLeg', leftFoot: 'LeftFoot', leftToes: 'LeftToeBase',
  rightUpperLeg: 'RightUpLeg', rightLowerLeg: 'RightLeg', rightFoot: 'RightFoot', rightToes: 'RightToeBase',
};
for (const [S, s2] of [['Left', 'left'], ['Right', 'right']]) {
  for (const [F, f] of [['Index', 'Index'], ['Middle', 'Middle'], ['Ring', 'Ring'], ['Pinky', 'Little']]) {
    GLB_BONES[s2 + f + 'Proximal'] = S + 'Hand' + F + '1'; GLB_BONES[s2 + f + 'Intermediate'] = S + 'Hand' + F + '2'; GLB_BONES[s2 + f + 'Distal'] = S + 'Hand' + F + '3';
  }
  GLB_BONES[s2 + 'ThumbMetacarpal'] = S + 'HandThumb1'; GLB_BONES[s2 + 'ThumbProximal'] = S + 'HandThumb2'; GLB_BONES[s2 + 'ThumbDistal'] = S + 'HandThumb3';
}
/* (29 déc.) SON SOURIRE — vu dans sa vraie page : à 0,75 le sourire « content » étirait la bouche en grimace et écrasait le bas du visage ;
   c'est ce visage-là qu'elle montrait à chaque accueil. À 0,4 de cette force le sourire reste doux et le visage garde sa forme (comparé en photo).
   Retour à l'ancien : localStorage aiko.sourire = '1'. */
const SOURIRE_K = window.__sourire ?? (() => { try { const v = parseFloat(localStorage.getItem('aiko.sourire')); return isFinite(v) && v > 0 ? Math.min(1.2, v) : 1; } catch (_) { return 1; } })();   // (31 déc.) retour au sourire d'avant le 29 déc. (0,4 : localStorage aiko.sourire = '0.4')
const GLB_EXPR = {
  happy: { mouthSmileLeft: 0.75 * SOURIRE_K, mouthSmileRight: 0.75 * SOURIRE_K, cheekSquintLeft: 0.45 * SOURIRE_K, cheekSquintRight: 0.45 * SOURIRE_K, eyeSquintLeft: 0.25, eyeSquintRight: 0.25 },
  relaxed: { mouthSmileLeft: 0.32, mouthSmileRight: 0.32, eyeSquintLeft: 0.12, eyeSquintRight: 0.12 },
  // émotions de base d'après le FACS (Ekman) — chaque « unité d'action » = un muscle : AU1 frontal interne (browInnerUp), AU2 frontal externe (browOuterUp),
  // AU4 sourcilier (browDown), AU5 releveur de la paupière (eyeWide), AU6 orbiculaire de l'œil (cheekSquint), AU7 paupière tendue (eyeSquint), AU9 nez froncé (noseSneer),
  // AU10 lèvre supérieure relevée (mouthUpperUp), AU12 grand zygomatique (mouthSmile), AU15 abaisseur de la commissure (mouthFrown), AU17 menton (mouthShrugLower),
  // AU20 risorius (mouthStretch), AU23/24 lèvres serrées (mouthPress), AU26 mâchoire relâchée (jawOpen).
  sad: { mouthFrownLeft: 0.6, mouthFrownRight: 0.6, browInnerUp: 0.75, browDownLeft: 0.22, browDownRight: 0.22, mouthShrugLower: 0.35, eyeSquintLeft: 0.15, eyeSquintRight: 0.15, eyeLookDownLeft: 0.18, eyeLookDownRight: 0.18 },   // 1+4+15+17, regard un peu baissé
  angry: { browDownLeft: 0.85, browDownRight: 0.85, eyeWideLeft: 0.2, eyeWideRight: 0.2, eyeSquintLeft: 0.4, eyeSquintRight: 0.4, mouthPressLeft: 0.5, mouthPressRight: 0.5, noseSneerLeft: 0.25, noseSneerRight: 0.25 },   // 4+5+7+23/24 (regard fixe et dur)
  surprised: { eyeWideLeft: 0.8, eyeWideRight: 0.8, browInnerUp: 0.7, browOuterUpLeft: 0.7, browOuterUpRight: 0.7, jawOpen: 0.22 },   // 1+2+5+26
  fear: { browInnerUp: 0.65, browOuterUpLeft: 0.4, browOuterUpRight: 0.4, browDownLeft: 0.3, browDownRight: 0.3, eyeWideLeft: 0.85, eyeWideRight: 0.85, eyeSquintLeft: 0.12, eyeSquintRight: 0.12, mouthStretchLeft: 0.5, mouthStretchRight: 0.5, jawOpen: 0.15 },   // peur : 1+2+4+5+7+20+26
  disgust: { noseSneerLeft: 0.7, noseSneerRight: 0.7, mouthUpperUpLeft: 0.45, mouthUpperUpRight: 0.45, mouthFrownLeft: 0.3, mouthFrownRight: 0.3, mouthShrugLower: 0.2, browDownLeft: 0.35, browDownRight: 0.35, eyeSquintLeft: 0.3, eyeSquintRight: 0.3 },   // dégoût : 9+10+15+17
  neutral: {},
  blink: { eyeBlinkLeft: 1, eyeBlinkRight: 1 },
  aa: { viseme_aa: 0.85, jawOpen: 0.1 },
  oh: { viseme_O: 0.9 },
  kiss: { mouthPucker: 0.85, mouthFunnel: 0.15, eyeSquintLeft: 0.2, eyeSquintRight: 0.2 },
  wink: { eyeBlinkLeft: 1, cheekSquintLeft: 0.5, mouthSmileLeft: 0.55, mouthSmileRight: 0.2 },
  browUp: { browInnerUp: 0.7, browOuterUpLeft: 0.6, browOuterUpRight: 0.6 },
  pout: { mouthPucker: 0.45, mouthRollLower: 0.25, mouthFrownLeft: 0.25, mouthFrownRight: 0.25, browInnerUp: 0.3 },
  smirk: { mouthSmileRight: 0.6, mouthDimpleRight: 0.35, cheekSquintRight: 0.3, browOuterUpRight: 0.25 },
  lipbite: { mouthRollLower: 0.6, mouthUpperUpLeft: 0.15, mouthUpperUpRight: 0.15, mouthSmileLeft: 0.25, mouthSmileRight: 0.25, eyeSquintLeft: 0.2, eyeSquintRight: 0.2 },
  eyeroll: { eyeLookUpLeft: 1, eyeLookUpRight: 1, browInnerUp: 0.35, mouthPressLeft: 0.2, mouthPressRight: 0.2 },
  yawn: { jawOpen: 0.75, mouthFunnel: 0.2, eyeSquintLeft: 0.7, eyeSquintRight: 0.7, browInnerUp: 0.4 },
  sigh: { eyeBlinkLeft: 0.55, eyeBlinkRight: 0.55, mouthPressLeft: 0.2, mouthPressRight: 0.2, browInnerUp: 0.25 },
  // micro-expressions : brèves bouffées de muscles faciaux qui donnent une vie au visage au repos (nom distinct → s'ajoutent sans écraser le reste)
  browFlick: { browInnerUp: 0.6, browOuterUpLeft: 0.55, browOuterUpRight: 0.55 },        // les sourcils se lèvent un instant
  browIdle: { browInnerUp: 0.35, browOuterUpLeft: 0.4, browOuterUpRight: 0.32 },         // micro-dérive continue, légèrement asymétrique
  faceThink: { browInnerUp: 0.55, mouthPressLeft: 0.3, mouthPressRight: 0.22, eyeSquintLeft: 0.12, eyeSquintRight: 0.12 },   // air pensif
  faceDoubt: { browOuterUpLeft: 0.7, browInnerUp: 0.25, mouthSmileRight: 0.18, eyeSquintRight: 0.12 },   // un sourcil qui se hausse, sceptique
  faceSoft: { mouthSmileLeft: 0.35, mouthSmileRight: 0.35, cheekSquintLeft: 0.22, cheekSquintRight: 0.22, eyeSquintLeft: 0.12, eyeSquintRight: 0.12 },   // douceur fugace
  swallow: { jawOpen: 0.05, mouthPressLeft: 0.3, mouthPressRight: 0.3, mouthRollLower: 0.2 },            // petite déglutition
  // visèmes (formes de bouche par son) pour la synchro labiale syllabe par syllabe
  v_PP: { viseme_PP: 1 }, v_FF: { viseme_FF: 1 }, v_TH: { viseme_TH: 1 }, v_DD: { viseme_DD: 1, jawOpen: 0.04 },
  v_kk: { viseme_kk: 1, jawOpen: 0.04 }, v_CH: { viseme_CH: 1 }, v_SS: { viseme_SS: 1 }, v_nn: { viseme_nn: 1 },
  v_RR: { viseme_RR: 1 }, v_aa: { viseme_aa: 1, jawOpen: 0.12 }, v_E: { viseme_E: 1, jawOpen: 0.04 },
  v_I: { viseme_I: 1 }, v_O: { viseme_O: 1, jawOpen: 0.06 }, v_U: { viseme_U: 1 },
  // bouche qui mange et langue : pilotées image par image par les gestes (faceSeq) — tirer la langue, lécher, croquer, mâcher
  langue: { tongueOut: 1, jawOpen: 0.3, mouthFunnel: 0.08 },                                   // tirer la langue
  leche: { tongueOut: 1, jawOpen: 0.42, mouthUpperUpLeft: 0.15, mouthUpperUpRight: 0.15 },    // langue sortie pour lécher, lèvre du haut dégagée
  bouchee: { jawOpen: 0.62, mouthUpperUpLeft: 0.25, mouthUpperUpRight: 0.25, mouthLowerDownLeft: 0.25, mouthLowerDownRight: 0.25 },   // grande ouverture, dents découvertes, juste avant de croquer
  mache: { jawOpen: 0.2, mouthClose: 0.2, mouthPressLeft: 0.12, mouthPressRight: 0.12 },       // mâcher bouche fermée : la mâchoire descend, les lèvres restent jointes
  mach_g: { jawLeft: 0.55 }, mach_d: { jawRight: 0.55 },                                       // déport latéral de la mâchoire (le côté qui mâche)
  joues: { cheekPuff: 0.3 },
  l_haut: { tongueTipUp: 1 }, l_bas: { tongueTipDown: 1 }, l_g: { tongueLeft: 1 }, l_d: { tongueRight: 1 }, l_fine: { tongueNarrow: 1 },   // formes de langue créées (tongueShapes)                                                                   // joues pleines
  miam: { mouthSmileLeft: 0.4, mouthSmileRight: 0.4, eyeSquintLeft: 0.35, eyeSquintRight: 0.35, cheekSquintLeft: 0.3, cheekSquintRight: 0.3 },
  jali: { jawOpen: 1 },                                                                        // parole : part de MÂCHOIRE pilotée par le volume réel de la voix (modèle JALI : mâchoire et lèvres séparées)
};
const SOURIRE_PLAFOND = { v: (() => { try { const x = parseFloat(localStorage.getItem('aiko.sourireMax')); return isFinite(x) && x > 0 ? Math.min(1, x) : 0.5; } catch (_) { return 0.5; } })() };
const GLB_BASE = { mouthSmileLeft: 0.1, mouthSmileRight: 0.1 };   // visage au repos : un soupçon de sourire
/* LANGUE : son modèle n'a qu'une forme de langue (« sortie »). On lui CRÉE ici, sur la vraie géométrie de sa langue, les formes que les rigs de
   référence animent (MetaHuman : tongueTipUp / Down / Left / Right, tongueNarrow…) : la pointe se recourbe vers le haut ou le bas, la langue part sur
   le côté, s'affine en pointe. Chaque forme est une flexion progressive (nulle à la racine, maximale à la pointe : la racine est attachée au plancher
   de la bouche), calculée dans le repère propre de la langue (axe avant = direction où elle sort). Ajoutées AVANT la première image. */
function tongueShapes(root) {
  let m = null; root.traverse((o) => { if (!m && o.isMesh && /tongue/i.test(o.name) && o.morphTargetDictionary && o.morphTargetDictionary.tongueOut !== undefined) m = o; });
  if (!m || m.morphTargetDictionary.tongueTipUp !== undefined) return;
  const g = m.geometry, P = g.attributes.position, n = P.count, out = g.morphAttributes.position[m.morphTargetDictionary.tongueOut];
  const F = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) F.x += out.getX(i), F.y += out.getY(i), F.z += out.getZ(i);
  if (!g.morphTargetsRelative) F.set(0, 0, 0).add(new THREE.Vector3(0, 0, 1)); F.normalize();          // axe avant (où elle sort)
  const U = new THREE.Vector3(0, 1, 0).addScaledVector(F, -F.y).normalize(), S = new THREE.Vector3().crossVectors(F, U).normalize();
  let p0 = Infinity, p1 = -Infinity, c = new THREE.Vector3();
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); const p = v.dot(F); p0 = Math.min(p0, p); p1 = Math.max(p1, p); c.add(v); } c.multiplyScalar(1 / n);
  const Lt = Math.max(1e-4, p1 - p0), cs = c.dot(S), cu = c.dot(U);
  const mk = (name, fn) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i); const t = (v.dot(F) - p0) / Lt, d = fn(t, v.dot(S) - cs, v.dot(U) - cu); a[i * 3] = d.x; a[i * 3 + 1] = d.y; a[i * 3 + 2] = d.z; }
    const at = new THREE.Float32BufferAttribute(a, 3); at.name = name; g.morphAttributes.position.push(at);
    if (g.morphAttributes.normal) { const z = new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3); z.name = name; g.morphAttributes.normal.push(z); }
    m.morphTargetDictionary[name] = m.morphTargetInfluences.length; m.morphTargetInfluences.push(0); };   // on AJOUTE sans reconstruire : updateMorphTargets() effacerait les noms d'origine (tongueOut, visèmes)
  // (9 déc., grille de gros plans face/profil) les anciennes formes courbaient la langue dès son tiers arrière, À L'INTÉRIEUR de la bouche :
  // pointe haute → elle rentrait derrière les dents ; pointe basse forte → elle traversait le menton ; gauche/droite → elle traversait le coin des lèvres.
  // Une vraie langue (muscles longitudinaux, intrinsèques) ne plie que sa partie libre, la pointe : la courbure ne naît plus qu'aux 45 % avant,
  // sans recul, avec des amplitudes bornées à ce qui reste hors de la bouche quand elle est sortie.
  const bend = (t) => { const x = Math.max(0, (t - 0.55) / 0.45); return x * x; };
  const D = new THREE.Vector3();
  mk('tongueTipUp', (t) => D.copy(U).multiplyScalar(Lt * 0.17 * bend(t)).addScaledVector(F, Lt * 0.02 * bend(t)));     // pointe relevée vers la lèvre du haut
  mk('tongueTipDown', (t) => D.copy(U).multiplyScalar(-Lt * 0.08 * bend(t)).addScaledVector(F, Lt * 0.03 * bend(t)));                                          // pointe baissée sur la lèvre du bas, sans descendre dans le menton
  mk('tongueLeft', (t) => D.copy(S).multiplyScalar(-Lt * 0.10 * bend(t)).addScaledVector(F, Lt * 0.03 * bend(t)));
  mk('tongueRight', (t) => D.copy(S).multiplyScalar(Lt * 0.10 * bend(t)).addScaledVector(F, Lt * 0.03 * bend(t)));
  mk('tongueNarrow', (t, s, u) => D.copy(S).multiplyScalar(-s * 0.35 * t).addScaledVector(U, u * 0.15 * t).addScaledVector(F, Lt * 0.06 * t));   // plus étroite et plus épaisse, en pointe
  // (9 déc., vu en gros plan : langue sortie = rectangle plat) l'éclairage restait celui de la langue rentrée : on calcule les normales de CHAQUE forme
  // (sortie, pointe haute/basse, gauche/droite, étroite) pour que la lumière suive sa vraie courbure quand elle sort.
  try { tongueNormales(g); } catch (e) { console.warn('langue normales', e); }
}
function tongueNormales(g) {
  const P = g.attributes.position, n = P.count, MP = g.morphAttributes.position; if (!MP || !MP.length || !g.attributes.normal) return;
  const N0 = g.attributes.normal, rel = g.morphTargetsRelative, out = [];
  for (let k = 0; k < MP.length; k++) {
    const t = new THREE.BufferGeometry(), a = new Float32Array(n * 3), M = MP[k];
    for (let i = 0; i < n; i++) { a[i * 3] = (rel ? P.getX(i) : 0) + M.getX(i); a[i * 3 + 1] = (rel ? P.getY(i) : 0) + M.getY(i); a[i * 3 + 2] = (rel ? P.getZ(i) : 0) + M.getZ(i); }
    t.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (g.index) t.setIndex(g.index); t.computeVertexNormals();
    const tn = t.attributes.normal, d = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { d[i * 3] = tn.getX(i) - (rel ? N0.getX(i) : 0); d[i * 3 + 1] = tn.getY(i) - (rel ? N0.getY(i) : 0); d[i * 3 + 2] = tn.getZ(i) - (rel ? N0.getZ(i) : 0); }
    const at = new THREE.Float32BufferAttribute(d, 3); at.name = M.name; out.push(at); t.dispose();
  }
  g.morphAttributes.normal = out;
}
/* (9 déc.) LANGUE ARRONDIE : son modèle n'a que 253 points pour la langue (bloc anguleux vu en gros plan). Deux niveaux de subdivision
   (chaque triangle en 4) puis un lissage de Taubin (λ = 0,5 / μ = −0,53, il lisse sans faire maigrir la forme) appliqué de la même façon à la langue
   au repos et à chacune de ses formes (sortie, visèmes) : la langue garde exactement ses mouvements, mais devient ronde. Les poids de peau des
   nouveaux points sont la moyenne de ceux de leurs voisins (4 os au plus). Bords ouverts (fond de la langue) laissés en place. window.__langueBrute coupe. */
function tongueSubdiv(root) {
  if (window.__langueBrute) return;
  let m = null; root.traverse((o) => { if (!m && o.isMesh && /tongue/i.test(o.name) && o.morphTargetDictionary && o.morphTargetDictionary.tongueOut !== undefined) m = o; });
  if (!m || m.userData.subdiv || !m.geometry.index) return;
  let g = m.geometry;
  for (let niv = 0; niv < 2; niv++) g = tongueSubdiv1(g);
  tongueTaubin(g, 3);
  g.computeVertexNormals(); m.geometry.dispose(); m.geometry = g; m.userData.subdiv = g.attributes.position.count;
}
function tongueSubdiv1(g) {
  const I = g.index.array, P = g.attributes.position, n0 = P.count, A = g.attributes, MP = g.morphAttributes.position || [];
  const edge = new Map(), nouv = [];   // [a, b] des points ajoutés
  const mid = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; let i = edge.get(k); if (i === undefined) { i = n0 + nouv.length; edge.set(k, i); nouv.push([a, b]); } return i; };
  const T = [];
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); T.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  const n = n0 + nouv.length, out = new THREE.BufferGeometry();
  const lin = (src, it) => { const d = src.itemSize, arr = new Float32Array(n * d); for (let i = 0; i < n0; i++) for (let k = 0; k < d; k++) arr[i * d + k] = src.getComponent(i, k);
    nouv.forEach(([a, b], j) => { for (let k = 0; k < d; k++) arr[(n0 + j) * d + k] = 0.5 * (src.getComponent(a, k) + src.getComponent(b, k)); }); return new THREE.BufferAttribute(arr, d, it); };
  for (const nom of ['position', 'normal', 'uv']) if (A[nom]) out.setAttribute(nom, lin(A[nom]));
  if (A.skinIndex && A.skinWeight) {   // poids de peau : moyenne des deux bouts, 4 os les plus forts
    const SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4);
    for (let i = 0; i < n0; i++) for (let k = 0; k < 4; k++) { SI[i * 4 + k] = A.skinIndex.getComponent(i, k); SW[i * 4 + k] = A.skinWeight.getComponent(i, k); }
    nouv.forEach(([a, b], j) => { const W = new Map(); for (const v of [a, b]) for (let k = 0; k < 4; k++) { const bi = A.skinIndex.getComponent(v, k), w = A.skinWeight.getComponent(v, k) * 0.5; if (w > 0) W.set(bi, (W.get(bi) || 0) + w); }
      const L = [...W.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), tot = L.reduce((s2, x) => s2 + x[1], 0) || 1; L.forEach(([bi, w], k) => { SI[(n0 + j) * 4 + k] = bi; SW[(n0 + j) * 4 + k] = w / tot; }); });
    out.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  }
  out.morphAttributes.position = MP.map((M) => { const x = lin(M); x.name = M.name; return x; });
  out.morphTargetsRelative = g.morphTargetsRelative;
  out.setIndex(T); out.groups = []; return out;
}
function tongueTaubin(g, iter) {
  const I = g.index.array, P = g.attributes.position, n = P.count, MP = g.morphAttributes.position || [];
  const vois = Array.from({ length: n }, () => new Set()), cnt = new Map();
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + (e + 1) % 3]; vois[a].add(b); vois[b].add(a); const k = a < b ? a * 1e6 + b : b * 1e6 + a; cnt.set(k, (cnt.get(k) || 0) + 1); }
  const bord = new Uint8Array(n); for (const [k, c] of cnt) if (c === 1) { bord[Math.floor(k / 1e6)] = 1; bord[k % 1e6] = 1; }   // bords ouverts : fixes
  const lisse = (X) => { for (let it = 0; it < iter; it++) for (const f of [0.5, -0.53]) { const Y = X.slice(); for (let i = 0; i < n; i++) { if (bord[i] || !vois[i].size) continue; let sx = 0, sy = 0, sz = 0; for (const j of vois[i]) { sx += X[j * 3]; sy += X[j * 3 + 1]; sz += X[j * 3 + 2]; } const c = vois[i].size;
    Y[i * 3] = X[i * 3] + f * (sx / c - X[i * 3]); Y[i * 3 + 1] = X[i * 3 + 1] + f * (sy / c - X[i * 3 + 1]); Y[i * 3 + 2] = X[i * 3 + 2] + f * (sz / c - X[i * 3 + 2]); } X.set(Y); } return X; };
  const base = Float32Array.from(P.array), baseL = lisse(Float32Array.from(base));
  for (const M of MP) { const abs = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) abs[i] = (g.morphTargetsRelative ? base[i] : 0) + M.array[i]; const absL = lisse(abs);
    for (let i = 0; i < n * 3; i++) M.array[i] = absL[i] - (g.morphTargetsRelative ? baseL[i] : 0); M.needsUpdate = true; }
  P.array.set(baseL); P.needsUpdate = true;
}
function makeGlbAvatar(gltf) {
  const root = gltf.scene;
  try { tongueSubdiv(root); } catch (e) { console.warn('langue arrondie', e); }
  try { tongueShapes(root); } catch (e) { console.warn('langue', e); }
  const find = (n) => root.getObjectByName(n) || root.getObjectByName('mixamorig' + n) || root.getObjectByName('mixamorig:' + n);
  const raw = {};
  for (const k in GLB_BONES) { const b = find(GLB_BONES[k]); if (b) raw[k] = b; }
  for (const k of ['hips', 'spine', 'head', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightUpperArm', 'rightLowerArm', 'rightHand',
    'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot']) if (!raw[k]) return null;

  // Mise en pose en T (beaucoup d'avatars sont livrés bras à 45°) : c'est la pose de référence du squelette normalisé.
  const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Quaternion(), wq = new THREE.Quaternion(), pq = new THREE.Quaternion();
  const align = (bone, child, dir) => {
    root.updateMatrixWorld(true);
    bone.getWorldPosition(a); child.getWorldPosition(b);
    q.setFromUnitVectors(b.sub(a).normalize(), dir);
    bone.getWorldQuaternion(wq); bone.parent.getWorldQuaternion(pq);
    bone.quaternion.copy(pq.invert().multiply(q.multiply(wq)));
  };
  root.updateMatrixWorld(true);
  const side = Math.sign(raw.leftUpperArm.getWorldPosition(new THREE.Vector3()).x - raw.rightUpperArm.getWorldPosition(new THREE.Vector3()).x) || 1;
  const L = new THREE.Vector3(side, 0, 0), R = new THREE.Vector3(-side, 0, 0), D = new THREE.Vector3(0, -1, 0);
  align(raw.leftUpperArm, raw.leftLowerArm, L); align(raw.leftLowerArm, raw.leftHand, L);
  align(raw.rightUpperArm, raw.rightLowerArm, R); align(raw.rightLowerArm, raw.rightHand, R);
  align(raw.leftUpperLeg, raw.leftLowerLeg, D); align(raw.leftLowerLeg, raw.leftFoot, D);
  align(raw.rightUpperLeg, raw.rightLowerLeg, D); align(raw.rightLowerLeg, raw.rightFoot, D);
  root.updateMatrixWorld(true);

  const humanBones = {};
  for (const k in raw) humanBones[k] = { node: raw[k] };
  const humanoid = new VRMHumanoid(humanBones, { autoUpdateHumanBones: true });
  root.add(humanoid.normalizedHumanBonesRoot);

  // Visage : chaque « expression » pilote un mélange de formes ARKit / visèmes sur tous les maillages concernés.
  const slots = {};                                  // nom de forme -> [[tableau d'influences, index]]
  root.traverse((o) => {
    if (o.isMesh && o.morphTargetDictionary && o.morphTargetInfluences) {
      for (const n in o.morphTargetDictionary) (slots[n] = slots[n] || []).push([o.morphTargetInfluences, o.morphTargetDictionary[n]]);
    }
  });
  const values = {}, used = new Set(Object.keys(GLB_BASE));
  for (const e in GLB_EXPR) for (const n in GLB_EXPR[e]) used.add(n);
  const EYE = ['eyeLookInLeft', 'eyeLookOutLeft', 'eyeLookInRight', 'eyeLookOutRight', 'eyeLookUpLeft', 'eyeLookUpRight', 'eyeLookDownLeft', 'eyeLookDownRight'];
  EYE.forEach((n) => used.add(n));
  const acc = {}, hp = new THREE.Vector3(), tp = new THREE.Vector3(), hq = new THREE.Quaternion();
  // Asymétrie : les expressions spontanées sont moins symétriques que les expressions jouées (Frank & Ekman) — jamais les paupières (le clignement reste simultané) ni les visèmes
  const ASYM = ['mouthSmile', 'mouthFrown', 'mouthDimple', 'mouthStretch', 'mouthUpperUp', 'cheekSquint', 'browOuterUp', 'browDown', 'noseSneer', 'eyeSquint'];
  let asymT = Math.random() * 100;
  const lookAt = { target: null };
  let eyeX = 0, eyeY = 0;
  const cl = (v) => Math.max(0, Math.min(1, v));
  return {
    scene: root, humanoid, lookAt, isGlb: true, meta: { metaVersion: '1' },
    expressionManager: { setValue(name, w) { values[name] = w; } },
    hasShape(n) { return !!slots[n]; }, shapeNames() { return Object.keys(slots); },
    addShapes(names) { for (const n of names) if (slots[n]) used.add(n); },        // une expression créée (proposée puis validée) pilote aussi ses formes
    update(dt) {
      humanoid.update();
      for (const n of used) acc[n] = GLB_BASE[n] || 0;
      for (const e in values) { const w = values[e], m = GLB_EXPR[e]; if (w && m) for (const n in m) acc[n] += m[n] * w; }
      if (lookAt.target && raw.head) {               // regard : les yeux suivent la cible, dans le repère de la tête
        raw.head.getWorldPosition(hp); raw.head.getWorldQuaternion(hq);
        lookAt.target.getWorldPosition(tp).sub(hp).applyQuaternion(hq.invert());
        const k = Math.min(1, (dt || 0.016) * 10);
        eyeX += (Math.max(-1, Math.min(1, Math.atan2(tp.x * side, tp.z) / 0.6)) - eyeX) * k;
        eyeY += (Math.max(-1, Math.min(1, Math.atan2(tp.y - 0.06, Math.hypot(tp.x, tp.z)) / 0.5)) - eyeY) * k;
        acc.eyeLookOutLeft = cl(eyeX) * 0.7; acc.eyeLookInRight = cl(eyeX) * 0.7;
        acc.eyeLookInLeft = cl(-eyeX) * 0.7; acc.eyeLookOutRight = cl(-eyeX) * 0.7;
        const er = (values.eyeroll || 0) * 0.85;              // « lever les yeux au ciel » l'emporte sur le suivi du regard
        acc.eyeLookUpLeft = acc.eyeLookUpRight = Math.max(cl(eyeY) * 0.6, er);
        if (er) { acc.eyeLookDownLeft = acc.eyeLookDownRight = 0; }
        if (!er) { const dn = cl(-eyeY) * 0.6; acc.eyeLookDownLeft = Math.max(acc.eyeLookDownLeft || 0, dn); acc.eyeLookDownRight = Math.max(acc.eyeLookDownRight || 0, dn); }   // le regard baissé de la tristesse n'est plus effacé par le suivi du regard
      }
      { const xw = cl(values.extase || 0); if (xw) {   // extase (14l) : les deux yeux montent et convergent (ils se croisent), plus fort que le suivi du regard
        acc.eyeLookUpLeft = Math.max(acc.eyeLookUpLeft || 0, 0.95 * xw); acc.eyeLookUpRight = Math.max(acc.eyeLookUpRight || 0, 0.95 * xw); acc.eyeLookInLeft = Math.max(acc.eyeLookInLeft || 0, 0.6 * xw); acc.eyeLookInRight = Math.max(acc.eyeLookInRight || 0, 0.6 * xw);
        for (const n of ['eyeLookOutLeft', 'eyeLookOutRight', 'eyeLookDownLeft', 'eyeLookDownRight']) acc[n] = (acc[n] || 0) * (1 - xw); } }
      asymT += (dt || 0.016); const asy = 0.07 * Math.sin(asymT * 0.23 + 1.3) + 0.04 * Math.sin(asymT * 0.61);   // dérive lente, ±11 % au plus
      for (const n of ASYM) { const L = n + 'Left', R = n + 'Right'; if (acc[L] > 0.01 || acc[R] > 0.01) { acc[L] *= 1 + asy; acc[R] *= 1 - asy; } }
      /* (1er janv. 2027) PLAFOND DU SOURIRE. Vu sur des images de son visage : « happy » (0,75) + son sourire de repos (0,1) + l'asymétrie
         montaient la forme à 0,85-0,93, et à ce niveau la forme du modèle tire les commissures en V et pince le menton. Le total est
         maintenant plafonné (joues : 60 % du plafond). « sourire d'avant » dans la conversation enlève le plafond, « sourire doux » le remet. */
      { const pm = SOURIRE_PLAFOND.v; if (pm < 1) { for (const n of ['mouthSmileLeft', 'mouthSmileRight']) if (acc[n] > pm) acc[n] = pm; for (const n of ['cheekSquintLeft', 'cheekSquintRight']) if (acc[n] > pm * 0.6) acc[n] = pm * 0.6; } }
      for (const n of used) { const s = slots[n]; if (s) { const v = cl(acc[n]); for (let i = 0; i < s.length; i++) s[i][0][s[i][1]] = v; } }
    },
  };
}
// Éclairage d'ambiance pour les matières réalistes (sans effet sur les modèles VRM de style dessin).
let envTex = null;
/* Lumière d'environnement PHOTOGRAPHIQUE (essai) : une vraie HDRI (CC0, Poly Haven, celles livrées avec Blender) au lieu de la pièce
   synthétique de three.js. Encodée RGBE dans une image PNG sans transparence (moitié haute : couleur, moitié basse : exposant), décodée ici,
   puis filtrée (PMREM). Si l'image manque ou échoue : la pièce synthétique reste. Choix : window.__hdri = 'studio' | 'interior' | 'courtyard'. */
const HDRI = { etat: 'attente', tex: null, nom: null };
function hdriCharger(nom) {
  if (HDRI.etat !== 'attente') return; HDRI.etat = 'charge'; HDRI.nom = nom;
  const im = new Image();
  im.onload = () => { try {
    const w = im.width, h = im.height >> 1, c = document.createElement('canvas'); c.width = w; c.height = 2 * h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, w, 2 * h).data, f = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, j = ((h + y) * w + x) * 4, k = ((h - 1 - y) * w + x) * 4, e = d[j]; const s = e ? Math.pow(2, e - 136) : 0;
      f[k] = d[i] * s; f[k + 1] = d[i + 1] * s; f[k + 2] = d[i + 2] * s; f[k + 3] = 1; }
    const t = new THREE.DataTexture(f, w, h, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
    const pm = new THREE.PMREMGenerator(renderer); HDRI.tex = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); HDRI.etat = 'ok';
    if (scene.environment) scene.environment = HDRI.tex;
  } catch (e) { HDRI.etat = 'echec'; console.warn('[Aiko] HDRI', e); } };
  im.onerror = () => { HDRI.etat = 'echec'; }; im.src = './lumiere_' + nom + '.png';
}
// Khronos PBR Neutral (norme Khronos 2024, adoptée par three.js r162+, Blender, Filament) : rend la couleur réelle des textures sans le décalage de teinte d'ACES.
// three.js r160 ne l'a pas encore : on la branche dans le crochet « CustomToneMapping » prévu par three.js. Choix : « rendu neutre / aces / agx » dans le chat (aiko.rendu), ACES par défaut (inchangé).
try { THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
  'vec3 CustomToneMapping( vec3 color ) { color *= toneMappingExposure; const float S = 0.76; const float D = 0.15; float x = min( color.r, min( color.g, color.b ) ); float off = x < 0.08 ? x - 6.25 * x * x : 0.04; color -= off; float pk = max( color.r, max( color.g, color.b ) ); if ( pk < S ) return color; float d = 1.0 - S; float np = 1.0 - d * d / ( pk + d - S ); color *= np / pk; float g = 1.0 - 1.0 / ( D * ( pk - np ) + 1.0 ); return mix( color, vec3( np ), g ); }'); } catch (_) {}
// Lumière propre au rendu neutre : Neutre restitue la couleur exacte, donc la chaleur ajoutée aux lampes pour compenser ACES (qui refroidit et délave)
// devient de l'orange en trop. On l'enlève ici, pour que la peau garde SA couleur (celle de la texture) et non celle des lampes.
const LUM_NEUTRE = { sun: 0xfffaf5, sunI: 2.15, rim: 0xffeadb, rimI: 0.95, rimAB: 0xfff6f0, hemiI: 0.72, ground: 0xa49c98, expo: 0.98 };
function renduChoix() { let v = window.__tm; if (!v) { try { v = localStorage.getItem('aiko.rendu'); } catch (_) {} } return v === 'neutre' || v === 'agx' ? v : 'aces'; }   // ACES par défaut (ce qu'Aman voyait) ; « rendu neutre » = peau couleur exacte, « rendu agx » dispo — on ne change plus le rendu sans qu'il le demande
function setRealistic(on) {
  if (on && !envTex) { const pm = new THREE.PMREMGenerator(renderer); envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  const hn = window.__hdri; if (on && hn) hdriCharger(hn);
  scene.environment = on ? (HDRI.tex || envTex) : null;
  { const rc = renduChoix(); renderer.toneMapping = on ? (rc === 'agx' ? THREE.AgXToneMapping : rc === 'neutre' ? THREE.CustomToneMapping : THREE.ACESFilmicToneMapping) : THREE.NoToneMapping; }
  // contre-jours NEUTRES et égaux des deux côtés : l'ancien cyan (gauche) + rose (droite) donnait, vue de dos, une jambe/fesse grise et l'autre rouge, et un pli fessier rouge sombre
  const N = (on && renduChoix() === 'neutre') ? Object.assign({}, LUM_NEUTRE, window.__neu || {}) : null;
  rimA.color.set(N ? N.rimAB : 0xfff1e8); rimB.color.set(N ? N.rimAB : 0xfff1e8); rimA.intensity = on ? 0.6 : 0; rimB.intensity = on ? 0.6 : 0;
  renderer.toneMappingExposure = on ? (N ? N.expo : 1.0) : 1;
  hemi.intensity = on ? (N ? N.hemiI : (window.__hemiR ?? (AV29 ? 0.45 : 0.75))) : 1.15; hemi.groundColor.set(on ? (N ? N.ground : 0xa89890) : (window.__gnd ?? 0x9c9a9e));   // débouchage chaud (lumière renvoyée par la peau et le sol) : la peau à l'ombre reste chaude, jamais grise
  sun.color.set(on ? (N ? N.sun : 0xfff6ee) : 0xffffff); sun.intensity = on ? (N ? N.sunI : 2.3) : 1.7;   // lumière principale chaude, plus contrastée
  rim.color.set(on ? (N ? N.rim : 0xffd9b8) : 0xc2410c); rim.intensity = on ? (N ? N.rimI : 1.1) : 0.45;  // contre-jour chaud : liseré lumineux sur les contours
  if (on && vrm) {
    const aniso = Math.min(16, renderer.capabilities.getMaxAnisotropy());
    vrm.scene.traverse((o) => {
      if (!o.isMesh) return;
      o.receiveShadow = !/eye|lash|teeth|tongue/i.test(o.name);
      for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
        if (!m) continue;
        for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) { m[k].anisotropy = aniso; m[k].needsUpdate = true; }
        if (m.alphaTest > 0) m.alphaToCoverage = true;          // bords des cheveux adoucis
        if ('envMapIntensity' in m && !m.userData.skin) m.envMapIntensity = /hair/i.test(o.name) ? 0.55 : 0.9;   // la peau garde son propre réglage
        if (/tongue/i.test(o.name)) { m.color.setHex(window.__langueCoul ?? 0xc8696e); m.roughness = 0.32; if ('clearcoat' in m) { m.clearcoat = 0.5; m.clearcoatRoughness = 0.18; } }   // (9 déc.) rose-rouge d'une vraie langue (l'ancien saumon clair faisait plastique), film humide   // langue : rose plus soutenu et humide (salive) — sa texture d'origine sortait presque blanche sous la lumière
        m.needsUpdate = true;
      }
    });
    skinUpgrade();
  }
}
/* ── Peau réaliste : translucidité simulée (la lumière « déborde » chaudement dans l'ombre), pores, léger duvet ──
   Rendu seulement : les formes, morphs, vêtements et animations ne changent pas. */
let poreTex = null, roughTex = null;
/* Micro-relief de la peau (carte de détail répétée, recette des moteurs : Unreal « detail normal map », CryEngine « detail bump »),
   générée ici, sans fichier. Trois échelles, comme la vraie peau : (1) les PORES, petits creux serrés et irréguliers ; (2) les LIGNES
   de tension de la peau, fins sillons croisés en losanges (dermatoglyphes) ; (3) une légère ondulation. Une carte de RUGOSITÉ
   l'accompagne : plus mate au fond des pores et des sillons, plus satinée sur les plateaux — c'est ce qui casse le reflet et ôte
   l'aspect plastique (Unreal, personnage photoréaliste : « la rugosité augmente dans les pores et les rides »). L'ancienne carte (un seul
   semis de creux, 256 px) donnait un grain de crépi uniforme. */
function makePores() {
  const N = 512, h = new Float32Array(N * N), rg = new Float32Array(N * N);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pit = (cx, cy, r, d, ro) => { const R = Math.ceil(r * 2.6);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = (x * x + y * y) / (r * r); if (q > 6.5) continue;
      const X = (Math.floor(cx) + x + N) % N, Y = (Math.floor(cy) + y + N) % N, e = Math.exp(-q); h[Y * N + X] -= d * e; rg[Y * N + X] += ro * e; } };
  for (let i = 0; i < 9000; i++) { const big = rnd() < 0.08; pit(rnd() * N, rnd() * N, big ? 1.3 + rnd() * 0.9 : 0.55 + rnd() * 0.7, (big ? 0.7 : 0.35) * (0.5 + rnd()), 0.6); }   // pores : surtout fins, quelques-uns plus marqués
  // lignes de tension : deux familles de sillons croisés (±35°), ondulés, d'intensité variable — le losange de la peau
  for (const [ang, cnt] of [[0.61, 46], [-0.61, 46], [1.45, 18]]) {     // (ondulation commune à la famille ; lignes triées : la plus proche se trouve par dichotomie)
    const ca = Math.cos(ang), sa = Math.sin(ang), ph = rnd() * 6.28, amp = 2 + rnd() * 4;
    const L = []; for (let k = 0; k < cnt; k++) L.push({ off: rnd() * N, w: 0.5 + rnd() * 0.5, dep: (0.18 + rnd() * 0.3) * (window.__lineK ?? 0.55), ph2: rnd() * 6.28, fq: 0.035 + rnd() * 0.03 }); L.sort((p, q) => p.off - q.off);
    const offs = L.map((l) => l.off);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x * ca + y * sa, v = ((-x * sa + y * ca - amp * Math.sin(u * 0.03 + ph)) % N + N) % N;
      let lo = 0, hi = offs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (offs[m] < v) lo = m + 1; else hi = m; }
      for (const j of [lo - 1, lo, lo + 1]) { const l = L[(j + L.length) % L.length]; let dd = Math.abs(v - l.off); if (dd > N / 2) dd = N - dd; if (dd > 3 * l.w) continue;
        const sd = Math.sin(u * l.fq + l.ph2), fade = Math.max(0, 0.55 + 0.45 * Math.sin(u * 0.011 + l.ph2)) * (sd > 0 ? Math.pow(sd, 0.6) : 0), e = Math.exp(-(dd * dd) / (l.w * l.w)) * fade; h[y * N + x] -= l.dep * e; rg[y * N + x] += 0.45 * e; } } }
  for (let i = 0; i < N * N; i++) h[i] += (rnd() - 0.5) * 0.08;   // grain très fin
  const img = new ImageData(N, N), ri = new ImageData(N, N), k = 0.85;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    let nx = -dx * k, ny = -dy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const o = (y * N + x) * 4; img.data[o] = (nx * 0.5 + 0.5) * 255; img.data[o + 1] = (ny * 0.5 + 0.5) * 255; img.data[o + 2] = (nz * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
    const r = Math.min(1, 0.86 + 0.22 * Math.min(1, rg[y * N + x])); ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = r * 255; ri.data[o + 3] = 255;   // rugosité (canal vert lu par three.js) : 0,86 plateau → 1,08 pore (borné à 1)
  }
  const tex = (im) => { const cv = document.createElement('canvas'); cv.width = cv.height = N; cv.getContext('2d').putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(window.__poreRep ?? 40, window.__poreRep ?? 40); t.colorSpace = THREE.NoColorSpace; return t; };
  roughTex = tex(ri);
  return tex(img);
}
const SKIN_WRAP = 'uniform float uFesOmb; uniform float uFesWrap; uniform vec4 uEntre; uniform float uEntreK; float hz_ = 1.0; vec3 ngG_ = vec3( 0.0, 0.0, 1.0 ); float zcG_ = 0.0; float brZ_ = 0.0; float arZ_ = 0.0; float nipZ_ = 0.0; float fesZ_ = 0.0; float fesW_ = 0.0;\n' + THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
  `vec3 nS = normalize( geometryNormal - nDet_ );   // normale SANS les pores mais AVEC tous les reliefs du shader (aréoles, pubis…)
	float ndlB = dot( geometryNormal, directLight.direction ), ndlR = dot( nS, directLight.direction );
	vec3 ndlW = uSSS > 0.5 ? vec3( ndlR, mix( ndlR, ndlB, 0.55 ), ndlB ) : vec3( ndlB );   // Penner / FaceWorks : le rouge diffuse loin et ignore les pores, le bleu les suit
	vec3 wrapW = uWrap * ( uSSS > 0.5 ? mix( 0.7, 2.6, vCurv ) : 1.0 ) * ( 1.0 + 0.55 * brZ_ ) + vec3( fesW_ );   // fesses : la lumière déborde loin dans le côté sombre (pas d'ombre, le volume reste lisible)   // plus la peau est courbée (doigts, oreilles, nez, bord des seins), plus la lumière déborde dans l'ombre
	vec3 irrW = clamp( ( ndlW + wrapW ) / ( 1.0 + wrapW ), 0.0, 1.0 );
	irrW *= irrW * ( 3.0 - 2.0 * irrW ) * 0.35 + 0.65;            // terminateur adouci, sans perdre d'énergie dans la lumière
	irrW *= directLight.color;
	reflectedLight.directDiffuse += irrW * BRDF_Lambert( material.diffuseColor );`)
  // Occlusion d'horizon du reflet (Marmoset, « horizon occlusion ») : quand la direction réfléchie rentre dans la surface réelle
  // (normale géométrique lisse), le reflet est éteint. Sans cela, le creux entre les cuisses, dont les normales de rendu sont
  // redressées vers l'avant, reflète l'environnement à pleine force sous un regard rasant et la peau vire au blanc.
  // Appliquée uniquement à l'entrejambe et à la vulve : ailleurs le facteur vaut 1, rien ne change.
  // Occlusion du reflet (uSoK) : la peau tournée vers le bas entre les cuisses ne voit presque pas la pièce (les cuisses la masquent) ;
  // son reflet de l'environnement et des lumières est réduit à 10 %.
  .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material ) * hz_ * mix( 1.0, saturate( 1.0 + uHzK * dot( directLight.direction, ngG_ ) ), zcG_ );')
  .replace('reflectedLight.indirectSpecular += radiance * singleScattering;', 'reflectedLight.indirectSpecular += radiance * singleScattering * hz_;')
  .replace('reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;', 'reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance * hz_;');
const SKIN_TONE = 0xeed0bb;   // « entre les deux » (choix d'Aman, 2 déc.) : moyenne du teint hâlé 0xe4bea2 et du teint d'avant 0xf7e2d4 —                 // teint hâlé et chaud de l'image de référence d'Aiko (multiplie la texture de peau ; avant 0xf7e2d4, plus pâle)

// Chair qui s'écrase au contact du sol : un point de peau qui passerait sous le sol y est posé, et la chair
// déborde un peu sur les côtés (fesses et cuisses assises ou allongées, genoux, hanches).
const LIS = { uMid: { value: new THREE.Vector4(1, 0, 0, 99) }, SIL: { value: window.__sil ?? 1.0 }, FESR: { value: window.__fesr ?? 1.0 }, uFesOmb: { value: window.__fesomb ?? 1.0 }, uFesWrap: { value: window.__feswrap ?? 1.2 }, uEntre: { value: new THREE.Vector4(0, -99, 0, 0.13) }, uEntreK: { value: window.__entre ?? 1.0 }, LIS: { value: window.__lis ?? 1.0 }, uHC: { value: new THREE.Vector2(0, 0) }, WET: { value: window.__wet ?? 1.0 } };   // WET : bord humide des paupières et coin rose de l'œil (caroncule)   // lisière : petits cheveux fins sous le bord de la coiffure ; centre de la tête (repère du maillage)
window.__LIS = LIS;   // accès de mesure (plan du milieu, réglages du sillon)
const HAIR_COL = { value: new THREE.Color(0.20, 0.13, 0.09) };   // cuir chevelu couvert (lu sur la texture des cheveux)
const SKIN_AVG = { value: new THREE.Color(0.86, 0.66, 0.56) };
const MONS = { uShB: { value: 0.004 }, uPeriP: { value: window.__periP ?? 1.0 }, uHzK: { value: window.__hzK ?? 3.0 }, uSoK: { value: window.__soK ?? 0.1 }, uSaaK: { value: window.__saaK ?? 12.0 }, UT: { value: new THREE.Vector3(0.91, 0.88, 0.87) }, VEIN: { value: 1.0 }, LIFT: { value: 0.0 }, PIG: { value: 0.0 }, PORE: { value: 0.0 }, MOT: { value: 1.7 }, uShK: { value: window.__shk ?? 0.42 }, uWrap: { value: new THREE.Vector3(0.13, 0.095, 0.082) }, LIPY: { value: 1.40 }, LIPS: { value: 0.7 }, IW: { value: 0.018 }, MO: { value: 0.8 }, MS: { value: 0.0 }, MB: { value: new THREE.Vector3(0.006, 0.0022, 0.0022) }, MW: { value: 0.0026 }, MY0: { value: -0.100 }, MY1: { value: -0.082 }, MC: { value: new THREE.Color(0.30, 0.16, 0.14) }, CLF: { value: new THREE.Vector3(0.68, 0.63, 0.60) }, DESAT: { value: window.__desat ?? 0.18 }, SKD: { value: window.__skd ?? 1.0 }, SEINS: { value: window.__seins ?? 1.0 } }; window.__MONS = MONS;
const AREO = { uErec: { value: 0 }, uSeinMat: { value: window.__seinMat ?? 1 }, uAxL: { value: new THREE.Vector3(0, 0, 1) }, uAxR: { value: new THREE.Vector3(0, 0, 1) }, uNL: { value: new THREE.Vector3(9, 9, 9) }, uNR: { value: new THREE.Vector3(9, 9, 9) }, uAR: { value: 0.03 }, uAS: { value: 1.0 } };   // aréoles : centres (espace de repos), rayon, intensité   // remplacée par la moyenne réelle de sa texture
/* AURÉOLE ET MAMELON (version 3) : coordonnées le long de l'axe du mamelon (rayon, hauteur, angle) ; aréole marbrée au bord irrégulier, fines rides
   rayonnantes au pied du mamelon, 12 tubercules de Montgomery (1 à 2 mm, en couronne : 4 à 25 chez la femme, 10 à 15 le plus souvent) ; mamelon plissé,
   pli d'ombre à sa base, une dizaine d'orifices des canaux au sommet (4 à 18 publiés). Les détails fins s'effacent avec la distance (pas de scintillement).
   Couleur et bord calés sur des photos de référence fournies (3 aréoles mesurées en lumière linéaire) : aréole/peau = rouge 0,57-0,65, vert 0,43-0,50,
   bleu 0,39-0,45 (brun chaud) ; bord fondu de ~0,65 à 1,2 rayon ; anneau un peu plus pigmenté vers mi-rayon. Taille apparente inchangée.
   window.__nacV2 = 1 remet l'ancien rendu (comparaison). */
const NAC_COUL_V2 = '  if (vAreo > 0.5) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; vec3 D = dot(D1, D1) < dot(D2, D2) ? D1 : D2; float d = length(D); float ang = atan(D.y, D.x); float h1 = fract(sin(floor(ang * 2.2) * 91.7) * 4375.85), h2 = fract(sin(floor(ang * 2.2 + 1.0) * 91.7) * 4375.85); float edge = mix(h1, h2, smoothstep(0.0, 1.0, fract(ang * 2.2))); float R = uAR * (0.86 + 0.1 * edge); float a = (1.0 - smoothstep(R * 0.74, R * 1.02, d)) * uAS; vec3 g = floor(vRest * 900.0); float mot = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453); float rad = fract(sin(floor(ang * 26.0) * 12.989) * 4375.85); vec3 cA = uSkinAvg * vec3(0.71, 0.50, 0.51) * (0.95 + 0.07 * mot) * mix(0.9, 1.04, smoothstep(0.18, 0.85, d / uAR)) * (1.0 - 0.05 * rad * (1.0 - smoothstep(0.2, 0.6, d / uAR))); vec3 gc = floor(vRest * 190.0); float hb = fract(sin(dot(gc, vec3(7.13, 157.1, 113.3))) * 43758.5453); float ring = step(0.42, d / uAR) * (1.0 - step(0.86, d / uAR)); vec3 cc = (fract(vRest * 190.0) - 0.5); float bump = ring * step(0.9, hb) * (1.0 - smoothstep(0.12, 0.3, length(cc))); cA *= 1.0 + 0.14 * bump; float nr = uAR * 0.22; float nz = 1.0 - smoothstep(nr * 0.7, nr * 1.1, d); vec3 cN = uSkinAvg * vec3(0.56, 0.33, 0.35) * (1.0 + 0.04 * (1.0 - smoothstep(0.0, nr * 0.5, d))); diffuseColor.rgb = mix(diffuseColor.rgb, mix(cA, cN, nz), max(a, nz * uAS)); }\n';
const NAC_NORM_V2 = '  if (vAreo > 0.5 && AWR > 0.0) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; vec3 D = dot(D1, D1) < dot(D2, D2) ? D1 : D2; float d = length(D), ang = atan(D.y, D.x), r = d / uAR; float m = (1.0 - smoothstep(0.82, 1.05, r)) * uAS; if (m > 0.001) { float n1 = vn3(vRest * 520.0), n2 = vn3(vRest * 1300.0); float p1 = ang * 26.0 + 5.0 * n1; float w = sin(p1) * 0.7 * (1.0 - smoothstep(0.10, 0.34, r)) * (1.0 - smoothstep(0.35, 0.9, fwidth(p1))) + (n1 - 0.5) * 1.5 + (n2 - 0.5) * 0.8; vec3 gc = floor(vRest * 190.0); float hb = fract(sin(dot(gc, vec3(7.13, 157.1, 113.3))) * 43758.5453); vec3 cc = fract(vRest * 190.0) - 0.5; float tub = step(0.42, r) * (1.0 - step(0.86, r)) * step(0.9, hb) * (1.0 - smoothstep(0.0, 0.3, length(cc))); float h = (0.00005 * w + 0.00018 * tub) * m * AWR; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); float gl = length(g), gm = abs(det) * 0.6; if (gl > gm) g *= gm / gl; normal = normalize(abs(det) * normal - g); } }';
const NAC_COUL_V3 = '  if (vAreo > 0.5) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; bool gL = dot(D1, D1) < dot(D2, D2); vec3 D = gL ? D1 : D2; vec3 Ax = normalize(gL ? uAxL : uAxR); float ax = dot(D, Ax); vec3 Rv = D - ax * Ax; float rr = length(Rv); vec3 e1 = normalize(cross(Ax, vec3(0.0, 1.0, 0.0))), e2 = cross(Ax, e1); vec2 q2 = vec2(dot(Rv, e1), dot(Rv, e2)); vec2 dir = rr > 1e-6 ? q2 / rr : vec2(1.0, 0.0); float ang = atan(q2.y, q2.x); float lod = clamp(length(fwidth(vRest)) * 1500.0, 0.0, 1.0), hf = 1.0 - lod; float sd = gL ? 1.0 : 7.0; float h1 = fract(sin(floor(ang * 2.2) * 91.7) * 4375.85), h2 = fract(sin(floor(ang * 2.2 + 1.0) * 91.7) * 4375.85); float edge = mix(h1, h2, smoothstep(0.0, 1.0, fract(ang * 2.2))); float R = uAR * (0.86 + 0.1 * edge); float a = (1.0 - smoothstep(R * (0.88 - AEW_), R * (0.88 + AEW_), rr)) * uAS; float mb = vn3(vRest * 95.0 + 3.0), mb2 = vn3(vRest * 260.0 + 9.0); float ra_ = rr / uAR; vec3 cA = uSkinAvg * vec3(0.61, 0.47, 0.42) * (1.0 - 0.07 * exp(-pow((ra_ - 0.62) / 0.22, 2.0))) * (0.92 + 0.12 * mb + 0.06 * mb2); float tub = 0.0; for (int i = 0; i < 12; i++) { float fi = float(i); float hj = fract(sin(fi * 12.9898 + sd) * 43758.5453), hk = fract(sin(fi * 78.233 + sd * 3.1) * 43758.5453); float ta = fi * 0.5236 + (hj - 0.5) * 0.45, tr = uAR * (0.30 + 0.32 * hk), ts = 0.0019 + 0.0010 * hj; float t = 1.0 - smoothstep(0.0, ts, length(q2 - tr * vec2(cos(ta), sin(ta)))); tub = max(tub, t * t * (3.0 - 2.0 * t)); } cA = mix(cA, cA * vec3(1.04, 1.02, 1.01), tub * 0.6); float pli = exp(-pow((rr - (PIED_ - 0.0016)) / 0.0011, 2.0)) * smoothstep(BASE_ - 0.0007, BASE_ + 0.0005, ax) * (1.0 - smoothstep(BASE_ + 0.003, BASE_ + 0.005, ax)); vec3 cN = uSkinAvg * vec3(0.60, 0.42, 0.41) * (0.94 + 0.08 * mb2) * (1.0 - 0.16 * pli) * mix(vec3(1.0), vec3(0.97, 0.92, 0.93), TENSE_); float top = smoothstep(TOP_ - 0.0024, TOP_ - 0.001, ax); float por = 0.0; for (int i = 0; i < 10; i++) { float fi = float(i); float hj = fract(sin(fi * 41.17 + sd * 2.0) * 43758.5453); float pa = fi * 0.6283 + hj * 0.5, pr = 0.0018 + 0.0016 * fract(hj * 7.13); por = max(por, 1.0 - smoothstep(0.00012, 0.00032, length(q2 - pr * vec2(cos(pa), sin(pa))))); } cN *= 1.0 - 0.28 * por * top * hf; float nz = 1.0 - smoothstep(PIED_ - 0.0008, PIED_ + 0.0015, rr); diffuseColor.rgb = mix(diffuseColor.rgb, mix(cA, cN, nz), max(a, nz * uAS)); nacM_ = max(a, nz); }\n';
const NAC_NORM_V3 = '  if (vAreo > 0.5 && AWR > 0.0) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; bool gL = dot(D1, D1) < dot(D2, D2); vec3 D = gL ? D1 : D2; vec3 Ax = normalize(gL ? uAxL : uAxR); float ax = dot(D, Ax); vec3 Rv = D - ax * Ax; float rr = length(Rv); vec3 e1 = normalize(cross(Ax, vec3(0.0, 1.0, 0.0))), e2 = cross(Ax, e1); vec2 q2 = vec2(dot(Rv, e1), dot(Rv, e2)); vec2 dir = rr > 1e-6 ? q2 / rr : vec2(1.0, 0.0); float ang = atan(q2.y, q2.x); float lod = clamp(length(fwidth(vRest)) * 1500.0, 0.0, 1.0), hf = 1.0 - lod; float sd = gL ? 1.0 : 7.0; float r = rr / uAR; float m = (1.0 - smoothstep(0.82, 1.05, r)) * uAS; if (m > 0.001) { float n1 = vn3(vRest * 520.0), n2 = vn3(vRest * 1300.0); float aire = smoothstep(PIED_, PIED_ + 0.003, rr); float rides = (vn3(vec3(dir * 7.0, rr * 140.0)) - 0.5) * (1.0 - smoothstep(PIED_ + 0.001, 0.032, rr)) * aire * (1.0 - 0.4 * TENSE_); float tub = 0.0; for (int i = 0; i < 12; i++) { float fi = float(i); float hj = fract(sin(fi * 12.9898 + sd) * 43758.5453), hk = fract(sin(fi * 78.233 + sd * 3.1) * 43758.5453); float ta = fi * 0.5236 + (hj - 0.5) * 0.45, tr = uAR * (0.30 + 0.32 * hk), ts = 0.0019 + 0.0010 * hj; float t = 1.0 - smoothstep(0.0, ts, length(q2 - tr * vec2(cos(ta), sin(ta)))); tub = max(tub, t * t * (3.0 - 2.0 * t)); } float papM = 1.0 - smoothstep(PIED_ - 0.0005, PIED_ + 0.0008, rr); float pl = 0.65 * (1.0 - abs(2.0 * vn3(vRest * 900.0 + 31.0) - 1.0)) + 0.35 * (1.0 - abs(2.0 * vn3(vec3(dir * 9.0, ax * 260.0 + 7.0 * vn3(vRest * 400.0))) - 1.0)); float top = smoothstep(TOP_ - 0.0024, TOP_ - 0.001, ax); float por = 0.0; for (int i = 0; i < 10; i++) { float fi = float(i); float hj = fract(sin(fi * 41.17 + sd * 2.0) * 43758.5453); float pa = fi * 0.6283 + hj * 0.5, pr = 0.0018 + 0.0016 * fract(hj * 7.13); por = max(por, 1.0 - smoothstep(0.00012, 0.00032, length(q2 - pr * vec2(cos(pa), sin(pa))))); } float n0 = vn3(vRest * 240.0 + 5.0), lodM = 1.0 - clamp(length(fwidth(vRest)) * 400.0, 0.0, 1.0); float h = 0.00007 * (n0 - 0.5) * aire * lodM + ((0.00004 * (n1 - 0.5) + 0.00002 * (n2 - 0.5)) * aire + 0.00007 * rides) * hf * (1.0 + 1.5 * uErec) + 0.00012 * tub * (1.0 + 1.2 * uErec) + papM * (0.00006 * (1.0 - 0.5 * TENSE_) * (pl - 0.5) + 0.00003 * (n2 - 0.5) * hf) - 0.00010 * por * top * hf; h *= m * AWR; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); float gl = length(g), gm = abs(det) * 0.6; if (gl > gm) g *= gm / gl; normal = normalize(abs(det) * normal - g); } }';
/* RÉFLEXE DE L'ARÉOLE ET DU MAMELON (rendu) : sous le froid, le toucher, le stress, le système sympathique contracte les muscles lisses
   de l'aréole (circulaires — Sappey — et radiaux — Meyerholz) : l'aréole se fronce et se resserre, le mamelon se dresse et s'affine.
   La partie FORME (mamelon dressé, aréole resserrée) change des dimensions : elle est COUPÉE (règle de l'utilisateur) ; seul le froncement de la peau
   (grain et tubercules plus marqués, dans le rendu de surface) reste. window.__seinReflexeForme = 1 la rallumerait.
   Amplitudes et durées : « approx » (aucune mesure publiée trouvée sur la cinétique) ; uErec (0-1) est piloté par le moteur sensoriel (19b). */
const SEIN_REFLEXE_GLSL = `
  if (uErec > 0.002 && SEIN_FORME_ != 0) {
    vec3 sD1 = transformed - uNL, sD2 = transformed - uNR; bool sgL = dot(sD1, sD1) < dot(sD2, sD2); vec3 sD = sgL ? sD1 : sD2; vec3 sAx = normalize(sgL ? uAxL : uAxR);
    float sax = dot(sD, sAx); vec3 sRv = sD - sax * sAx; float srr = length(sRv);
    if (srr < 0.075 && abs(sax) < 0.04) {
      float pap = 1.0 - smoothstep(0.0105, 0.0130, srr), haut = smoothstep(0.0028, 0.0060, sax);
      transformed += sAx * max(0.0, sax - 0.0030) * 0.18 * uErec * pap;
      transformed -= sRv * 0.08 * uErec * pap * haut;
      float are = smoothstep(0.012, 0.020, srr) * (1.0 - smoothstep(0.045, 0.070, srr));
      transformed -= sRv * 0.05 * uErec * are;
      transformed += sAx * 0.0008 * uErec * are * (1.0 - smoothstep(0.02, 0.06, srr));
    }
  }`;
function NAC_CONST(g) { const V = TETON.v3, f = (x) => x.toFixed(5); g = g.replace(/AEW_/g, (window.__aEdgeW ?? 0.18).toFixed(3)); return g.replace(/PIED_/g, f(V.pied)).replace(/BASE_/g, f(V.base)).replace(/TOP_/g, f(V.top)).replace(/TENSE_/g, window.__mamelonV2dims ? '0.0' : '1.0'); }   // seuils lus sur le profil du mamelon
function NAC_COUL() { return window.__nacV2 ? NAC_COUL_V2 : NAC_CONST(NAC_COUL_V3); }
function NAC_NORM() { return window.__nacV2 ? NAC_NORM_V2 : NAC_CONST(NAC_NORM_V3); }
/* Détail de peau sur TOUT le corps (le visage avait déjà ses taches de rousseur) : grain de beauté rares, taches de rousseur en semis
   irréguliers, marbrure de couleur très douce. Calculé dans le repère de repos du corps : chaque tache reste à sa place quand elle bouge.
   Partout sur le maillage, y compris les zones pelviennes externes ; uFreck/uMole/uMot à 0 = comme avant. */
/* Repères historiques du masque de relief, conservés uniquement pour documenter la correction morphologique de 14 :
   région périanale externe et région vulvaire du corps d'origine ; ces coordonnées ne filtrent plus le shader de peau. */
const ZONE_LISTE_GLSL = `float zoneListe(vec3 p) {
  float pa = 1.0 - smoothstep(0.063, 0.072, distance(p, vec3(0.0, 0.1955, -0.110)));
  float w = mix(0.045, 0.085, smoothstep(0.2, 0.33, p.y));
  float vu = (1.0 - smoothstep(w, w + 0.01, abs(p.x))) * smoothstep(-0.07, -0.06, p.z) * smoothstep(0.15, 0.17, p.y) * (1.0 - smoothstep(0.30, 0.32, p.y));
  return max(pa, vu);
}
`;
function zoneListeJS(x, y, z) {
  const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const pa = 1 - sm(0.063, 0.072, Math.hypot(x, y - 0.1955, z + 0.110)), w = 0.045 + 0.04 * sm(0.2, 0.33, y);
  const vu = (1 - sm(w, w + 0.01, Math.abs(x))) * sm(-0.07, -0.06, z) * sm(0.15, 0.17, y) * (1 - sm(0.30, 0.32, y));
  return Math.max(pa, vu);
}
// Lumière de la PEAU seulement (la maison garde son éclairage) : moins de lumière d'ambiance uniforme, un peu plus de lumière directe —
// c'est ce qui donne le modelé de la référence (ombres de forme, reflets) sans assombrir la pièce. 1 / 1 = comme avant.
const PEAU_L = { uAmbK: { value: window.__ambK ?? 0.75 }, uDirK: { value: window.__dirK ?? 0.94 },   /* 7 déc. : peau un peu moins éclairée (avant 0,82 et 1,08) — sous ACES elle montait à 88 % du blanc et se délavait ; retour : remettre 0.82 et 1.08 */ uBrZ: { value: new THREE.Vector2(window.__brZ0 ?? 2.4, window.__brZ1 ?? 3.3) } };   // uBrZ : bord de la zone d'éclairage des seins, en rayons d'aréole (début, fin du fondu)
const PEAU_Q = { uFreck: { value: window.__freck ?? 0.55 }, uMole: { value: window.__mole ?? 0.8 }, uMot: { value: window.__mot ?? 1.0 } };
const PEAU_Q_GLSL = `  {
    float ex_ = vMons.z > 0.1 ? 0.259 : 1.0;   // corps d'origine (vMons.z > 0,1) : 0,259 = intensité validée (l'ancien masque la réduisait à ce niveau partout) ; plus aucune exclusion hors liste
    if (ex_ > 0.001) {
      float n1_ = vn3(vRest * 160.0), n2_ = vn3(vRest * 370.0 + 17.0), zo_ = smoothstep(0.30, 0.80, vn3(vRest * 7.0 + 3.0));
      float fr_ = smoothstep(0.74, 0.92, n1_ * 0.55 + n2_ * 0.45) * (0.35 + 0.65 * zo_);
      diffuseColor.rgb *= 1.0 - uFreck * ex_ * fr_ * vec3(0.22, 0.30, 0.38);
      float mo_ = smoothstep(0.972, 0.99, vn3(vRest * 62.0 + 41.0)) * smoothstep(0.55, 0.9, vn3(vRest * 600.0 + 5.0) * 0.5 + 0.5);
      diffuseColor.rgb *= 1.0 - uMole * ex_ * mo_ * vec3(0.42, 0.50, 0.56);
      float bl_ = vn3(vRest * 9.0 + 7.0) - 0.5, bl2_ = vn3(vRest * 40.0 + 11.0) - 0.5;
      diffuseColor.rgb *= 1.0 + uMot * ex_ * (bl_ * vec3(0.07, -0.005, -0.035) + bl2_ * vec3(0.035, 0.02, 0.012));
    }
  }`;
/* RELIEF ANATOMIQUE (sans toucher au maillage) : ligne blanche et bords des grands droits, intersections tendineuses, pli de l'aine,
   épine iliaque, clavicules et creux sous-claviculaire, fourchette sternale, rotule, creux sous la rotule, vaste interne, crête du tibia,
   rebord costal, bord de l'oblique externe, sillon entre droit fémoral et vaste externe.
   Chaque relief est un trait posé sur la surface AVANT du corps au repos (repère du maillage, relevé sur le modèle d'Aiko) : hauteur en
   gaussienne autour du trait, puis la lumière est déviée par le gradient de cette hauteur (méthode « surface gradient », Mikkelsen 2010).
   Symétrique gauche/droite. Seulement sur le corps d'origine d'Aiko (62 437 sommets) ; uRelief = 0 → comme avant. */
const RELIEF_DEF = [
  [0,0.475,0.0821,0.007,0,0.54,0.09,-0.0022],
  [0,0.54,0.09,0.007,0,0.6,0.1135,-0.0022],
  [0.07,0.36,0.0966,0.013,0.075,0.45,0.0816,-0.0018],
  [0.075,0.45,0.0816,0.013,0.085,0.53,0.0802,-0.0018],
  [0.085,0.53,0.0802,0.013,0.1,0.6,0.1293,-0.0018],
  [0.012,0.512,0.0837,0.008,0.04,0.515,0.0846,-0.001],
  [0.04,0.515,0.0846,0.008,0.068,0.508,0.0793,-0.001],
  [0.012,0.562,0.095,0.008,0.045,0.566,0.0995,-0.001],
  [0.045,0.566,0.0995,0.008,0.076,0.556,0.0955,-0.001],
  [0.13,0.33,0.0771,0.012,0.06,0.27,0.094,-0.0016],
  [0.135,0.335,0.0758,0.015,0.135,0.335,0.0758,0.0014],
  [0.02,0.93,-0.1753,0.009,0.06,0.927,0.0334,0.0026],
  [0.06,0.927,0.0334,0.009,0.1,0.925,0.0275,0.0026],
  [0.1,0.925,0.0275,0.009,0.14,0.918,0.052,0.0026],
  [0.14,0.918,0.052,0.009,0.175,0.905,0.0562,0.0026],
  [0.06,0.911,0.0626,0.013,0.1,0.909,0.0778,-0.0012],
  [0.1,0.909,0.0778,0.013,0.14,0.902,0.1025,-0.0012],
  [0.14,0.902,0.1025,0.013,0.175,0.889,0.0945,-0.0012],
  [0.0,0.955,-0.1545,0.012,0.0,0.955,-0.1545,-0.003],
  [0.215,-0.3,0.007,0.022,0.215,-0.3,0.007,0.0042],
  [0.193,-0.345,-0.0226,0.012,0.193,-0.345,-0.0226,-0.0026],
  [0.24,-0.345,-0.0101,0.012,0.24,-0.345,-0.0101,-0.0026],
  [0.172,-0.245,0.0151,0.022,0.172,-0.245,0.0151,0.003],
  [0.226,-0.37,-0.0139,0.008,0.24,-0.48,-0.022,0.0015],
  [0.012,0.612,0.1204,0.012,0.06,0.6,0.1223,-0.0012],
  [0.06,0.6,0.1223,0.012,0.11,0.578,0.103,-0.0012],
  [0.135,0.58,0.0983,0.016,0.142,0.48,0.0402,-0.0014],
  [0.142,0.48,0.0402,0.016,0.14,0.38,0.0697,-0.0014],
  [0.2,0.14,0.0702,0.013,0.205,0.0,0.0513,-0.0011],
  [0.205,0.0,0.0513,0.013,0.212,-0.17,0.0291,-0.0011],
  [0.06,0.27,0.094,0.011,0.028,0.227,0.096,-0.0013]];   // 7 déc. : le pli de l'aine (trait n° 10) s'arrêtait à 4,7 cm du milieu ; il descend maintenant jusqu'au tubercule pubien (2,2 cm), là où finit le ligament inguinal   // [xA, yA, zA, sigma, xB, yB, zB, amplitude] (unités du maillage ; 1 cm ≈ 0,012)
const RELIEF_N = 31;
const PEAU_R = { uRelief: { value: 0 }, uRA: { value: RELIEF_DEF.map((f) => new THREE.Vector4(f[0], f[1], f[2], f[3])) }, uRB: { value: RELIEF_DEF.map((f) => new THREE.Vector4(f[4], f[5], f[6], f[7])) }, uRk: { value: 1 } };
const PEAU_R_GLSL = `  if (uRelief > 0.001) {
    vec3 pr_ = vec3(abs(vRest.x), vRest.y, vRest.z); float h_ = 0.0;
    for (int i = 0; i < ${RELIEF_N}; i++) {
      vec4 A = uRA[i], B = uRB[i]; vec2 ab = B.xy - A.xy, ap = pr_.xy - A.xy; float t = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
      vec2 d = ap - ab * t; float zc = mix(A.z, B.z, t);
      h_ += B.w * exp(-dot(d, d) / (2.0 * A.w * A.w)) * smoothstep(zc - 0.045, zc - 0.02, pr_.z);
    }
    { vec2 dv_ = pr_.xy - vec2(0.055, 0.515); h_ -= ${(window.__fossettes ?? 0.0040).toFixed(5)} * exp(-dot(dv_, dv_) / (2.0 * 0.013 * 0.013)) * (1.0 - smoothstep(-0.14, -0.10, pr_.z)); }   // ESSAI — FOSSETTES de Vénus : deux creux symétriques au bas du dos, juste au-dessus du sillon fessier (relief de lumière seulement, maillage intact)
    h_ *= uRelief * uRk * (vMons.z > 0.1 ? 0.259 : 1.0);   // même intensité qu'avant ; seules les zones de la liste sont exclues
    vec3 sx_ = dFdx(-vViewPosition), sy_ = dFdy(-vViewPosition), r1_ = cross(sy_, normal), r2_ = cross(normal, sx_);
    float det_ = dot(sx_, r1_); vec3 g_ = sign(det_) * (dFdx(h_) * r1_ + dFdy(h_) * r2_);
    normal = normalize(abs(det_) * normal - g_);
  }`;
const SQ = { uFloor: { value: 0 }, uHip: { value: new THREE.Vector2() }, uSquash: { value: 1 },
  // ASSISE : la chair qui passerait dans le siège s'y aplatit et déborde sur les côtés (même loi que le sol). uSeat = hauteur du siège en monde,
  // centre (x, z) sous le bassin, poids (0 = rien) ; uSeatR = rayon de la zone d'appui (m), et bande de hauteur AU REPOS du maillage où
  // l'effet s'applique (fesses et arrière des cuisses : ni les mollets ni les pieds, qui descendent plus bas que le siège)
  uSeat: { value: new THREE.Vector4(0, 0, 0, 0) }, uSeatR: { value: new THREE.Vector3(0.26, 0, 0) } };
// Contact : la chair se creuse sous le doigt ou la paume, et un bourrelet se forme autour (le volume ne disparait pas).
// uTc = centre du contact en monde (xyz) + profondeur en m (w) ; uTn = direction d'enfoncement (xyz) + rayon en m (w).
// 23 appuis : 0 = ton doigt, 1-2 = ses paumes, 3-7 / 8-12 = pulpe des doigts de sa main gauche / droite (pouce → auriculaire),
// 13-17 / 18-22 = l'articulation du bout de ces mêmes doigts : dans une prise, toute la dernière phalange enfonce la chair, pas un point.
// Rayon a 0 : aucun effet, donc tout fonctionne comme avant tant que personne ne touche.
/* MARQUE D'UNE CLAQUE (14a la pose, ici on la peint) — ce que la médecine légale décrit d'une gifle (doc) : sous la paume et les doigts, le sang
   est chassé sur le côté — le point d'impact reste pâle un instant — et s'accumule AUX BORDS du contact : les doigts se dessinent en contour rouge
   (empreinte « négative », pétéchies au bord si le coup est fort), en rayons qui divergent ; une claque sans lésion des vaisseaux s'efface en quelques heures.
   30 segments (paume + 4 doigts par claque, 6 claques), en espace MONDE, calculé PAR SOMMET (varying vMk ; par fragment, la boucle faisait durer la compilation du shader 30 min sous SwiftShader, mesuré) : A = début (xyz) + rayon (w), B = fin (xyz) + intensité (w > 0 : rougeur ;
   w < 0 : blanchiment des premières secondes). Intensité 0 : aucun effet. */
const MARQ_N = (typeof PEAU_LEGERE !== 'undefined' && PEAU_LEGERE) ? 8 : 16, MARQ_U = { N: { value: 0 }, A: { value: Array.from({ length: MARQ_N }, () => new THREE.Vector4(0, 0, 0, 0.01)) }, B: { value: Array.from({ length: MARQ_N }, () => new THREE.Vector4(0, 0, 0, 0)) } };
const MARQ_GLSL = 'varying vec3 vMk;\n';
const MARQ_VERT = 'uniform vec4 uMkA[' + MARQ_N + ']; uniform vec4 uMkB[' + MARQ_N + '];\nuniform int uMkN;\nvec3 marques_(vec3 pv) { vec3 m = vec3(0.0); for (int i = 0; i < ' + MARQ_N + '; i++) { if (i >= uMkN) break; float w = uMkB[i].w; if (abs(w) < 0.003) continue; vec3 a = uMkA[i].xyz, ab = uMkB[i].xyz - a; float t = clamp(dot(pv - a, ab) / max(dot(ab, ab), 1e-9), 0.0, 1.0); float x = length(pv - (a + ab * t)) / uMkA[i].w; if (x > 1.6) continue; float coeur = 1.0 - smoothstep(0.25, 1.15, x), bord = exp(-pow((x - 1.0) / 0.18, 2.0)); if (w > 0.0) { m.x = max(m.x, w * coeur); m.y = max(m.y, w * w * bord); } else m.z = max(m.z, -w * coeur); } return m; }   /* (9 déc.) plus de bruit tiré PAR SOMMET (il découpait les marques en pointillés sur les seins) : la marbrure est faite par pixel, ci-dessous */\n';
const MARQ_APPLY = '{ vec3 mk_ = vMk; if (mk_.x + mk_.y + mk_.z > 0.002) {\n#ifdef USE_MAP\n float nz_ = fract(sin(dot(floor(vMapUv * 900.0), vec2(12.9898, 78.233))) * 43758.5453), nz2_ = fract(sin(dot(floor(vMapUv * 180.0), vec2(39.3, 11.7))) * 43758.5453); mk_.xy *= 0.8 + 0.2 * nz2_ + 0.12 * (nz_ - 0.5);\n#endif\n float r_ = clamp(0.62 * mk_.x + 0.75 * mk_.y, 0.0, 0.9); material.diffuseColor *= mix(vec3(1.0), vec3(0.97, 0.46, 0.44), r_); material.diffuseColor = mix(material.diffuseColor, material.diffuseColor * vec3(1.10, 1.06, 1.05), mk_.z); } }\n';
const TOUCH_N = (typeof PEAU_LEGERE !== 'undefined' && PEAU_LEGERE) ? 13 : 23;   // peau allégée : ton doigt, 2 paumes, 10 pulpes (sans les articulations)
/* CREUX DU TOUCHER CALCULÉ PAR PIXEL (4 déc.) : le creux déplaçait les SOMMETS, or sur le sein les sommets sont espacés d'environ 1 cm — un doigt
   de 14 mm de rayon n'en déplace qu'un ou deux : à l'écran, rien. Ici, chaque pixel calcule la pente exacte du creux (même formule que le
   déplacement des sommets) et incline la normale : le creux, son ombre et le bourrelet autour se voient nettement, quelle que soit la finesse du
   maillage. Seuls les 3 premiers appuis (ton doigt, ses deux paumes) : peu coûteux, et rien ne change quand personne ne touche (uTcN = 0). */
const TOUCH_FRAG_N = 3;
const TOUCH_FRAG_GLSL = 'varying vec3 vWpT_;\nuniform vec4 uTc[' + TOUCH_N + ']; uniform vec4 uTn[' + TOUCH_N + ']; uniform int uTcN;\n'
  + 'vec3 toucherNormale_(vec3 nV) { vec3 g = vec3(0.0); bool any_ = false;\n'
  + '  for (int i = 0; i < ' + TOUCH_FRAG_N + '; i++) { if (i >= uTcN) break; float R = uTn[i].w; if (R <= 0.0001) continue;\n'
  + '    vec3 d3 = vWpT_ - uTc[i].xyz; vec3 rad = d3 - uTn[i].xyz * dot(d3, uTn[i].xyz); float r = length(rad) / R; if (r > 2.2 || r < 0.0001) continue;\n'
  + '    float gb = exp(-pow((r - 1.25) / 0.45, 2.0)); float hb = max(0.0, r - 0.75);\n'
  + '    float dfdr = uTc[i].w * (-4.4 * r * exp(-r * r * 2.2) - 0.26 * (step(0.75, r) * gb + hb * gb * (-2.0 * (r - 1.25) / 0.2025)));\n'
  + '    g += rad / (r * R) * (dfdr / R); any_ = true; }\n'
  + '  if (!any_) return nV; return normalize(nV + mat3(viewMatrix) * g); }\n';
/* CORDES (7 déc.) : segments de corde posés sur la peau (14j). Texture flottante 3 texels par segment : A (xyz, demi-largeur de la bande),
   B (xyz), Q (normale d'enfoncement xyz, profondeur m). Même modèle de chair que sous un doigt : creux + bourrelet (24,7 mL déplacés, 65 % ressortent). */
const CORDE_N = 128, CORDE_D = new Float32Array(CORDE_N * 3 * 4), CORDE_T = new THREE.DataTexture(CORDE_D, CORDE_N * 3, 1, THREE.RGBAFormat, THREE.FloatType); CORDE_T.needsUpdate = true;
window.__CORDE = { N: CORDE_N, D: CORDE_D, T: CORDE_T, n: { value: 0 }, S: { value: new THREE.Vector4(0, 0, 0, 0) } };
const TOUCH = { uCdT: { value: CORDE_T }, uCdN: window.__CORDE.n, uCdS: window.__CORDE.S, uKgC: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uKgD: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uKgM: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uTcN: { value: 0 }, uTc: { value: Array.from({ length: TOUCH_N }, () => new THREE.Vector4(0, 0, 0, 0)) }, uTn: { value: Array.from({ length: TOUCH_N }, () => new THREE.Vector4(0, 0, 0, 0)) } };   // (un Vector4 neuf vaut w = 1 : rayon de 1 m, calcule pour rien)   // 0 : ton doigt ; 1, 2 : SES mains (gauche, droite) quand elle se touche
window.__TOUCH = TOUCH;
// Fesses : AUCUNE ombre (demande d'Aman, 3 déc.) — ni assombrissement peint, ni occlusion de sillon, ni ombre portée de la lumière (skinShadow → 1
// sur la zone, uFesOmb), ni teinte sombre du pli, et le côté opposé à la lumière éclairci (fesW_, uFesWrap) ; la texture y est repeinte.
function squashPatch(sh) {
  Object.assign(sh.uniforms, SQ);
  Object.assign(sh.uniforms, TOUCH);
  sh.uniforms.uSkinAvg = SKIN_AVG;
  sh.uniforms.uHair = HAIR_COL; Object.assign(sh.uniforms, LIS);
  Object.assign(sh.uniforms, AREO);
  Object.assign(sh.uniforms, MONS);
  sh.uniforms.uSSS = SSS_ON; sh.uniforms.AWR = AREO_WR; Object.assign(sh.uniforms, PEAU_Q, PEAU_R, PEAU_L);
  sh.fragmentShader = TOUCH_FRAG_GLSL + ZONE_LISTE_GLSL + 'uniform float uAmbK; uniform float uDirK; uniform vec2 uBrZ; uniform float uFreck; uniform float uMole; uniform float uMot; uniform float uRelief; uniform float uRk; uniform vec4 uRA[' + RELIEF_N + ']; uniform vec4 uRB[' + RELIEF_N + '];\nfloat vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float n=dot(i,vec3(1.0,57.0,113.0)); vec4 a=fract(sin(vec4(n,n+1.0,n+57.0,n+58.0))*43758.5453), b=fract(sin(vec4(n+113.0,n+114.0,n+170.0,n+171.0))*43758.5453); vec4 k=mix(vec4(a.x,a.z,b.x,b.z), vec4(a.y,a.w,b.y,b.w), f.x); vec2 l=mix(k.xz,k.yw,f.y); return mix(l.x,l.y,f.z); }\nvec3 nDet_ = vec3(0.0); uniform float uSSS; uniform float AWR; varying float vCurv; varying float vCleft; varying float vUni; varying float vScalp; uniform vec3 uSkinAvg; uniform vec3 uHair; varying float vAreo; varying vec3 vRest; varying vec3 vMons; uniform vec3 uWrap; uniform float uShB; uniform float PORE; uniform vec3 UT; uniform float VEIN; uniform float LIFT; uniform float PIG; uniform float uPeriP; uniform float uHzK; uniform float uSoK; uniform float uSaaK; varying vec3 vNg; uniform float MOT; uniform float uShK; uniform float LIPY; uniform float LIPS; uniform float MW; uniform float IW; uniform float MO; uniform float MS; uniform vec3 MB; uniform float MY0; uniform float MY1; uniform vec3 MC; uniform vec3 CLF; uniform float DESAT; uniform vec3 uNL; uniform vec3 uNR; uniform float uAR; uniform float uAS; uniform vec3 uAxL; uniform vec3 uAxR; uniform float uSeinMat; uniform float uErec; uniform float SKD; uniform float SEINS; uniform vec2 ZCC; uniform float ACOL; uniform float FESR; uniform float LIS; uniform vec2 uHC; varying float vLis; uniform float WET; varying float vWet; varying float vCar; float nacM_ = 0.0; float seinM_ = 0.0;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', '#include <map_fragment>\n' + PEAU_Q_GLSL + '\n  if (DESAT > 0.0) { float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum), DESAT); }\n  { vec3 Db_ = dot(vRest - uNL, vRest - uNL) < dot(vRest - uNR, vRest - uNR) ? vRest - uNL : vRest - uNR; float rb_ = length(Db_) / uAR; brZ_ = (1.0 - smoothstep(uBrZ.x, uBrZ.y, rb_)) * SEINS; arZ_ = (1.0 - smoothstep(0.55, 0.75, rb_)) * SEINS; } if (SKD > 0.0) { float kV = SKD * (1.0 - 0.6 * smoothstep(0.64, 0.70, vRest.y)); { vec3 Dv = dot(vRest - uNL, vRest - uNL) < dot(vRest - uNR, vRest - uNR) ? vRest - uNL : vRest - uNR; float rv = length(Dv) / uAR; float zone = smoothstep(0.85, 1.2, rv) * (1.0 - smoothstep(2.2, 3.0, rv)) * (0.55 + 0.45 * smoothstep(-0.3, 0.6, Dv.y / max(length(Dv), 1e-5))); if (zone > 0.01) { float c1 = 1.0 - abs(vn3(vRest * 34.0 + 3.1) * 2.0 - 1.0), c2 = 1.0 - abs(vn3(vRest * 71.0 + 9.7) * 2.0 - 1.0); float vein = max(smoothstep(0.94, 0.985, c1), 0.6 * smoothstep(0.955, 0.99, c2)) * zone * kV; diffuseColor.rgb *= mix(vec3(1.0), vec3(0.90, 0.95, 1.03), vein); } } }\n  if (vRest.y > LIPY && abs(vRest.x) < 0.11) { float rd = smoothstep(0.16, 0.38, diffuseColor.r - max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, uSkinAvg * vec3(0.92, 0.60, 0.60), rd * LIPS); }\n' + NAC_COUL() + '\n  diffuseColor.rgb = mix(diffuseColor.rgb, uHair * (0.8 + 0.4 * fract(sin(dot(floor(vViewPosition.xy * 900.0), vec2(12.9898, 78.233))) * 43758.5453)), clamp(vScalp, 0.0, 1.0));\n  if (vLis > 0.001 && LIS > 0.0) { float hl_ = vLis - 0.05; float bandL_ = smoothstep(-0.0125, -0.0065, hl_) * (1.0 - smoothstep(0.001, 0.004, hl_)); if (bandL_ > 0.0) { float thL_ = atan(vRest.x - uHC.x, vRest.z - uHC.y); float uu_ = thL_ * 0.1 / 0.00060 + 6.0 * (vn3(vec3(vRest.y * 140.0, thL_ * 30.0, 2.0)) - 0.5); float ci_ = floor(uu_); float hs_ = fract(sin(ci_ * 12.9898) * 43758.5453), hs2_ = fract(sin(ci_ * 78.233 + 1.3) * 43758.5453); float dens_ = mix(0.16, 0.92, smoothstep(-0.0115, 0.0, hl_)); float st_ = -0.0115 + 0.0105 * hs2_; float on_ = step(hs_, dens_) * smoothstep(st_, st_ + 0.0015, hl_); float fwU_ = fwidth(uu_); float wd_ = 0.12 + 0.10 * hs2_; float strand_ = (1.0 - smoothstep(wd_, wd_ + fwU_ * 1.2 + 0.02, abs(fract(uu_) - 0.5))) * on_ * (1.0 - smoothstep(0.6, 1.5, fwU_)); float far_ = smoothstep(0.6, 1.5, fwU_) * dens_ * 0.75 * smoothstep(-0.009, 0.0, hl_); float aH_ = clamp(max(strand_ * 0.88, far_), 0.0, 1.0) * bandL_ * LIS; diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.18 * smoothstep(-0.006, 0.0, hl_) * LIS), uHair * (0.85 + 0.3 * hs_), aH_); } }\n  if (WET > 0.0) { if (vCar > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.43, 0.42) * (0.75 + 0.5 * vn3(vRest * 900.0)) * max(0.35, dot(diffuseColor.rgb, vec3(0.6))), clamp(vCar, 0.0, 1.0) * 0.6 * WET); if (vWet > 0.01) diffuseColor.rgb *= mix(vec3(1.0), vec3(0.95, 0.84, 0.82), clamp(vWet, 0.0, 1.0) * WET); }\n  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinAvg * UT * (0.97 + 0.06 * dot(diffuseColor.rgb, vec3(0.333))), clamp(vUni, 0.0, 1.0) * ' + (window.__uniMix ?? 0.15).toFixed(3) + ');\n  if (vMons.z > 0.3) { float pig = (1.0 - smoothstep(0.003, 0.024, abs(vMons.x))) * (1.0 - smoothstep(-0.108, -0.066, vMons.y)) * smoothstep(0.3, 0.5, vMons.z); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.68, 0.64), pig * PIG); }\n  { float dB = min(distance(vRest, uNL), distance(vRest, uNR)); float wz = (1.0 - smoothstep(0.07, 0.13, dB)) * smoothstep(uAR * 1.05, uAR * 1.5, dB); if (wz > 0.0) { vec3 q = vRest * 55.0; float ln = abs(sin(q.x * 1.1 + 1.7 * sin(q.y * 0.9 + q.z * 0.6)) * sin(q.y * 0.7 + 1.3 * sin(q.x * 0.8))); float vn = (1.0 - smoothstep(0.0, 0.07, ln)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.93, 0.98), vn * wz * VEIN); } }\n  { vec3 pm = vRest * 38.0; float m1 = sin(pm.x * 1.3 + sin(pm.y * 1.7 + pm.z)) * sin(pm.y * 1.1 + sin(pm.z * 1.9 + pm.x)) * sin(pm.z * 1.5 + sin(pm.x * 1.3)); vec3 pg = floor(vRest * 1400.0); float m2 = fract(sin(dot(pg, vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5; float pm_ = ( 1.0 - smoothstep( 0.025, 0.055, abs( vRest.x ) ) ) * smoothstep( 0.10, 0.13, vRest.y ) * ( 1.0 - smoothstep( 0.24, 0.28, vRest.y ) ) * ( 1.0 - smoothstep( -0.04, -0.01, vRest.z ) ); float mo_ = MOT * ( 1.0 - uPeriP * pm_ ); diffuseColor.rgb *= vec3(1.0 + 0.045 * m1 * mo_, 1.0 - 0.012 * m1 * mo_, 1.0 - 0.02 * m1 * mo_) * (1.0 + 0.035 * m2 * mo_); }\n  if (FESR > 0.0) { fesZ_ = smoothstep(-0.06, -0.13, vRest.z) * smoothstep(-0.19, -0.11, vRest.y) * (1.0 - smoothstep(0.16, 0.26, vRest.y)) * FESR; if (fesZ_ > 0.001) { float lo_ = vn3(vRest * 9.0 + 4.0) - 0.5, mi_ = vn3(vRest * 31.0 + 1.7) - 0.5; float pli_ = 1.0 - smoothstep(-0.150, -0.105, vRest.y); float cote_ = smoothstep(0.06, 0.13, abs(vRest.x)); vec3 tv_ = vec3(1.0 + 0.050 * lo_ + 0.030 * mi_, 1.0 + 0.034 * lo_ + 0.016 * mi_, 1.0 + 0.042 * lo_); tv_ *= mix(vec3(1.0), vec3(1.035, 1.025, 1.03), (1.0 - cote_) * (1.0 - pli_)); tv_ *= mix(vec3(1.0), vec3(1.01, 0.985, 0.97), cote_); diffuseColor.rgb *= mix(vec3(1.0), tv_, fesZ_); } }\n  if (vMons.z > 0.8) { float ax = abs(vMons.x); float up = 1.0 - smoothstep(MY0, MY1, vMons.y); float core = (1.0 - smoothstep(MW * 0.2, MW, ax)) * up; float halo = (1.0 - smoothstep(0.0, MW * 4.0, ax)) * (1.0 - smoothstep(MY0 - 0.004, MY1 + 0.012, vMons.y)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.68, 0.65), halo * 0.5 * MO); diffuseColor.rgb = mix(diffuseColor.rgb, MC, core * 0.55 * MO); }')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (vMons.z > 0.3) { float ax = abs(vMons.x), gz = smoothstep(0.3, 0.58, vMons.z) * smoothstep(-0.124, -0.110, vMons.y); const float MZ = 1.0; vec2 q = vec2(ax, vMons.y), A = vec2(0.016, -0.104), B = vec2(0.135, 0.005), ab = B - A; float t = clamp(dot(q - A, ab) / dot(ab, ab), 0.0, 1.0); float dI = length(q - (A + ab * t)); float h = MB.x * exp(-(pow(ax * 1.1, 2.0) + pow(vMons.y + 0.074, 2.0)) / (0.028 * 0.028)) - MB.y * exp(-pow(dI / IW, 2.0)) * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.7, 1.0, t)) - MS * exp(-pow((vMons.y + 0.040 + 2.6 * ax * ax) / 0.009, 2.0)) * (1.0 - smoothstep(0.05, 0.10, ax)) - MB.z * exp(-pow(ax / (MW * 1.3), 2.0)) * (1.0 - smoothstep(MY0, MY1, vMons.y))  * MZ; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 ng = normalize(cross(sx, sy)); float face = smoothstep(0.18, 0.5, abs(dot(normal, normalize(vViewPosition)))) * smoothstep(0.25, 0.6, abs(dot(ng, normalize(vViewPosition)))) * smoothstep(0.55, 0.85, abs(dot(ng, normal))); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); float gl = length(g), gm = abs(det) * 0.9; if (gl > gm) g *= gm / gl; normal = normalize(abs(det) * normal - g * face * gz); normal = normalize(mix(normal, normalize(vViewPosition), LIFT * smoothstep(0.3, 0.58, vMons.z))); }')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (fesZ_ > 0.001) { float fp2_ = length(fwidth(vRest)); float hf_ = 0.000030 * (vn3(vRest * 900.0) - 0.5) * (1.0 - smoothstep(0.0012, 0.003, fp2_ * 0.9)) + 0.000018 * (vn3(vRest * 2600.0) - 0.5) * (1.0 - smoothstep(0.0005, 0.0012, fp2_)) - 0.000025 * step(0.93, fract(sin(dot(floor(vRest * 1500.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453)) * (1.0 - smoothstep(0.12, 0.34, length(fract(vRest * 1500.0) - 0.5))) * (1.0 - smoothstep(0.0004, 0.0009, fp2_)); hf_ *= fesZ_; vec3 sxf_ = dFdx(-vViewPosition), syf_ = dFdy(-vViewPosition); vec3 R1f_ = cross(syf_, normal), R2f_ = cross(normal, sxf_); float detf_ = dot(sxf_, R1f_); vec3 gf_ = sign(detf_) * (dFdx(hf_) * R1f_ + dFdy(hf_) * R2f_); float glf_ = length(gf_), gmf_ = abs(detf_) * 0.5; if (glf_ > gmf_) gf_ *= gmf_ / glf_; normal = normalize(abs(detf_) * normal - gf_); roughnessFactor = min(1.0, roughnessFactor * (1.0 + 0.18 * fesZ_ + 0.10 * fesZ_ * (vn3(vRest * 60.0) - 0.5))); }\n  roughnessFactor = mix(roughnessFactor, 0.09, clamp(max(vWet, vCar * 0.8), 0.0, 1.0) * 0.92 * WET);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  { float dB_ = min(distance(vRest, uNL), distance(vRest, uNR)); float zb_ = (1.0 - smoothstep(0.20, 0.32, dB_)) * uSeinMat; if (zb_ > 0.0) { float bas_ = max(0.0, dot(normal, normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz))); totalEmissiveRadiance += diffuseColor.rgb * uSkinAvg * ' + (window.__seinRebond ?? 0.6).toFixed(3) + ' * zb_ * bas_ * bas_; } }')   // rebond chaud de la peau sous les seins (le ventre et le torse éclairés renvoient leur lumière dans le pli) : pli ombré, jamais noir
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  #ifdef USE_CLEARCOAT\n  material.clearcoat *= 1.0 - seinM_;\n  #endif')   // seins : sans le vernis transparent (reflets nets de plastique) ; satin doux de la peau seul
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  seinM_ = (1.0 - smoothstep(0.12, 0.24, min(distance(vRest, uNL), distance(vRest, uNR)))) * uSeinMat;\n  roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.5), nacM_ * 0.8);   // aréole et mamelon : satinés, pas vernis')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  { float zu = clamp(vUni, 0.0, 1.0); if (zu > 0.01) { float bas = max(0.0, dot(normal, (viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz)); diffuseColor.rgb *= 1.0 + ' + (window.__uniK ?? 0.75).toFixed(3) + ' * zu * bas; } }\n' + NAC_NORM() + '')
    .replace('#include <clearcoat_normal_fragment_begin>', '  normal = toucherNormale_(normal);\n#include <clearcoat_normal_fragment_begin>')   // creux du toucher par pixel (4 déc.)
    .replace('#include <emissivemap_fragment>', PEAU_R_GLSL + '\n#include <emissivemap_fragment>')
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= uAmbK; reflectedLight.indirectSpecular *= mix(1.0, uAmbK, 0.5); reflectedLight.directDiffuse *= uDirK; reflectedLight.directSpecular *= uDirK;\n#include <aomap_fragment>\n#ifdef USE_AOMAP\n{ float eK_ = uEntreK * ( 1.0 - smoothstep( uEntre.w * 0.45, uEntre.w, distance( vWpT_, uEntre.xyz ) ) ); if ( eK_ > 0.0 && ambientOcclusion > 0.05 ) reflectedLight.indirectDiffuse /= mix( 1.0, ambientOcclusion, eK_ ); }\n#endif')
    .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('normal = normalize( tbn * mapN );', 'nDet_ = normalize( tbn * mapN ) - normal; normal = normalize( tbn * mapN );'))   // part des pores dans la normale : la diffusion la retire, mais garde tous les autres reliefs (aréoles, pubis)
    .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - PORE * clamp(vUni, 0.0, 1.0)) * (1.0 - 0.35 * brZ_) * (1.0 - 0.55 * arZ_);');
  sh.vertexShader = 'varying vec3 vWpT_;\nuniform float uFloor; uniform vec2 uHip; uniform float uSquash; uniform vec4 uSeat; uniform vec3 uSeatR; uniform vec4 uTc[' + TOUCH_N + ']; uniform vec4 uTn[' + TOUCH_N + ']; uniform int uTcN;\nuniform highp sampler2D uCdT; uniform int uCdN; uniform vec4 uCdS; uniform vec4 uKgC[4]; uniform vec4 uKgD[4]; uniform vec4 uKgM[4];\nvec3 kgU_(vec3 p, int k) { vec3 r_ = p - uKgC[k].xyz; float rr_ = dot(r_, r_); const float A_ = 0.0795775, B_ = 0.0361716; float e1 = uKgC[k].w, e2 = uKgC[k].w * 2.4; float q1 = sqrt(rr_ + e1 * e1), q2 = sqrt(rr_ + e2 * e2); float s1 = (A_ - B_) / q1 + A_ * e1 * e1 / (2.0 * q1 * q1 * q1), s2 = (A_ - B_) / q2 + A_ * e2 * e2 / (2.0 * q2 * q2 * q2), t1 = B_ / (q1 * q1 * q1), t2 = B_ / (q2 * q2 * q2); float n_ = (1.5 * A_ - B_) * (1.0 / e1 - 1.0 / e2); return ((s1 - s2) * uKgD[k].xyz + (t1 - t2) * r_ * dot(r_, uKgD[k].xyz)) / n_; }\n\nuniform vec4 uMid; uniform float SIL; attribute vec4 aPack;\nattribute float aCurv; varying float vCurv; attribute float aAreo; varying float vAreo; varying vec3 vRest; attribute vec3 aMons; varying vec3 vMons; attribute float aCleft; varying float vCleft; attribute float aUni; varying float vUni; attribute float aScalp; varying float vScalp; varying float vLis; varying float vWet; varying float vCar; attribute vec3 aNg; varying vec3 vNg;\n' + sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
  if (abs(aPack.w) > 0.001 && uMid.w < 9.0 && SIL > 0.0) { float sC_ = sign(aPack.w), dC_ = dot(uMid.xyz, transformed) - uMid.w, pC_ = sC_ * dC_; if (pC_ < 0.0008) transformed += uMid.xyz * sC_ * (0.0008 - pC_) * abs(aPack.w) * SIL; }   // contact des deux fesses : elles s appuient l une contre l autre au plan du milieu du bassin, jamais l une dans l autre
  vCurv = aCurv; vCleft = aCleft; vUni = aUni; vScalp = aScalp; vLis = aPack.x; vWet = aPack.y; vCar = aPack.z; vAreo = aAreo; vRest = position; vMons = aMons;
  vNg = vec3( 0.0 );
  #ifdef USE_SKINNING
  vNg = normalMatrix * ( mat3( skinMatrix ) * aNg );   // normale géométrique lisse, suivie par le squelette (occlusion d'horizon du reflet)
  #endif
  {
    vec4 wp = modelMatrix * vec4(transformed, 1.0);
    if (uSquash > 0.5 && wp.y < uFloor + 0.012) {
      float d = uFloor + 0.012 - wp.y;
      wp.y = uFloor + 0.012 * exp(-d / 0.012);
      vec2 dir = wp.xz - uHip; float l = length(dir);
      if (l > 1e-4) wp.xz += dir / l * min(d, 0.08) * 0.45;
      transformed = (inverse(modelMatrix) * wp).xyz;
    }
    if (uSeat.w > 0.001 && wp.y < uSeat.x + 0.012) {
      vec2 ds = wp.xz - uSeat.yz; float rs = length(ds);
      float ks = uSeat.w * (1.0 - smoothstep(0.75 * uSeatR.x, uSeatR.x, rs)) * smoothstep(uSeatR.y, uSeatR.y + 0.06, vRest.y) * (1.0 - smoothstep(uSeatR.z - 0.06, uSeatR.z, vRest.y));
      if (ks > 0.001) {
        float d = uSeat.x + 0.012 - wp.y;
        wp.y = mix(wp.y, uSeat.x + 0.012 * exp(-d / 0.012), ks);
        vec2 dir = wp.xz - uHip; float l = length(dir);
        if (l > 1e-4) wp.xz += dir / l * min(d, 0.08) * 0.45 * ks;
        transformed = (inverse(modelMatrix) * wp).xyz;
      }
    }
    for (int k_ = 0; k_ < 4; k_++) { if (uKgD[k_].w == 0.0) continue;   // (8 déc.) saisie élastique de Kelvin régularisée (de Goes & James, Pixar 2017) : la chair suit le doigt / la pince qui tire, décroissance rapide (deux échelles), tissu quasi incompressible nu = 0,45. 0 : elle tire SON téton ; 1 : TA main qui malaxe, pince, tire
      float mk_ = uKgM[k_].w > 0.0 ? (1.0 - smoothstep(uKgM[k_].w * 0.65, uKgM[k_].w, distance(vRest, uKgM[k_].xyz))) * (abs(uKgD[k_].w) > 1.5 ? 1.0 : smoothstep(-0.01, 0.03, vRest.x * uKgD[k_].w)) : 1.0 - smoothstep(-uKgM[k_].w * 0.6, -uKgM[k_].w, distance(wp.xyz, uKgC[k_].xyz));
      if (mk_ > 0.0) { vec3 p0_ = wp.xyz, d0_ = kgU_(p0_, k_) * mk_;
        vec3 nW_ = normalize(transpose(mat3(viewMatrix)) * transformedNormal), ta_ = normalize(cross(nW_, abs(nW_.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), tb_ = cross(nW_, ta_); const float h_ = 0.004;   // normale de la peau étirée : différences finies du champ de Kelvin (l'éclairage suit la nouvelle forme)
        vec3 e1_ = h_ * ta_ + kgU_(p0_ + h_ * ta_, k_) * mk_ - d0_, e2_ = h_ * tb_ + kgU_(p0_ + h_ * tb_, k_) * mk_ - d0_; vec3 nN_ = normalize(cross(e1_, e2_)); if (dot(nN_, nW_) < 0.0) nN_ = -nN_;
        transformedNormal = normalize(mat3(viewMatrix) * nN_); wp.xyz += d0_; transformed = (inverse(modelMatrix) * wp).xyz; } }
    bool tch = false; vec3 gT_ = vec3(0.0);
    for (int i = 0; i < ${TOUCH_N}; i++) { if (i >= uTcN) break;   // uTcN : nombre d'appuis actifs (0 presque tout le temps : la boucle ne coûte rien)   // 0 : ton doigt ; 1-2 : ses paumes ; 3-12 : pulpe de chacun de ses doigts ; 13-22 : leur dernière articulation (prise)
      float R = uTn[i].w;
      if (R <= 0.0001) continue;
      vec3 d3 = wp.xyz - uTc[i].xyz;
      float along = dot(d3, uTn[i].xyz);
      vec3 rad = d3 - uTn[i].xyz * along;        // distance mesuree dans le plan de la peau, pas en profondeur
      float r = length(rad) / R;
      if (r > 2.2) continue;
      float creux = uTc[i].w * exp(-r * r * 2.2);                       // le doigt enfonce
      // la chair chassee ressort autour : volume calcule, pas devine. Le creux deplace 24,7 mL pour un appui de 15 mm ;
      // 65 % ressortent en bourrelet (le reste se tasse en profondeur), etale assez large pour rester un relief doux (2,2 mm) et non une crete.
      float bourrelet = uTc[i].w * 0.26 * max(0.0, r - 0.75) * exp(-pow((r - 1.25) / 0.45, 2.0));
      wp.xyz -= uTn[i].xyz * (creux - bourrelet);
      // (4 déc.) la NORMALE suit le creux : sans ça, un doigt enfoncé de 6 mm déplaçait 5 pixels et n'ombrait rien — le creux était invisible.
      // Pente analytique du champ f(r) = creux − bourrelet (dérivée exacte des deux termes ci-dessus), portée dans le plan de la peau.
      { float gb_ = exp(-pow((r - 1.25) / 0.45, 2.0)); float hb_ = max(0.0, r - 0.75);
        float dfdr_ = uTc[i].w * (-4.4 * r * exp(-r * r * 2.2) - 0.26 * (step(0.75, r) * gb_ + hb_ * gb_ * (-2.0 * (r - 1.25) / 0.2025)));
        if (r > 0.0001) gT_ += rad / (r * R) * (dfdr_ / R); }
      tch = true;
    }
    if (uCdN > 0 && distance(wp.xyz, uCdS.xyz) < uCdS.w) {   // cordes : la chair cède sous la bande de corde (segment le plus proche)
      float bR = 1e9; vec3 bRad = vec3(0.0); vec3 bN = vec3(0.0); float bD = 0.0; float bW = 1.0;
      for (int i = 0; i < 128; i++) { if (i >= uCdN) break;
        vec4 A = texelFetch(uCdT, ivec2(i * 3, 0), 0); vec4 B = texelFetch(uCdT, ivec2(i * 3 + 1, 0), 0); vec4 Q = texelFetch(uCdT, ivec2(i * 3 + 2, 0), 0);
        vec3 ab = B.xyz - A.xyz; float t = clamp(dot(wp.xyz - A.xyz, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0); vec3 d3 = wp.xyz - (A.xyz + ab * t);
        float al = dot(d3, Q.xyz); if (abs(al) > 0.025) continue; vec3 rad = d3 - Q.xyz * al; float r = length(rad) / A.w;
        if (r < bR) { bR = r; bRad = rad; bN = Q.xyz; bD = Q.w; bW = A.w; } }
      if (bR < 2.2) { float r = bR; float gb_ = exp(-pow((r - 1.25) / 0.45, 2.0)); float hb_ = max(0.0, r - 0.75);
        float creux = bD * exp(-r * r * 2.2), bour = bD * 0.26 * hb_ * gb_;
        wp.xyz -= bN * (creux - bour);
        float dfdr_ = bD * (-4.4 * r * exp(-r * r * 2.2) - 0.26 * (step(0.75, r) * gb_ + hb_ * gb_ * (-2.0 * (r - 1.25) / 0.2025)));
        if (r > 0.0001) gT_ += bRad / (r * bW) * (dfdr_ / bW);
        tch = true; } }
    if (tch) { transformed = (inverse(modelMatrix) * wp).xyz; transformedNormal = normalize(transformedNormal + mat3(viewMatrix) * gT_); }
    vWpT_ = wp.xyz;
    vMk = marques_(vRest);   // (8 déc.) espace de repos : la marque colle à la peau (en monde elle glissait de ~3 cm)
  }`);
  sh.vertexShader = 'uniform vec3 uNL; uniform vec3 uNR; uniform vec3 uAxL; uniform vec3 uAxR; uniform float uErec;\n#define SEIN_FORME_ ' + (window.__seinReflexeForme ? 1 : 0) + '\n' + sh.vertexShader.replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n' + SEIN_REFLEXE_GLSL);
}

// Sillon fessier : profondeur par la couleur (ombre de contact, peau plus chaude au fond du sillon), calculée une fois
// sur la pose de repos — rendu uniquement, la forme ne change pas.

// Cuir chevelu : la peau du crâne là où poussent les cheveux (dessus, côtés, nuque jusqu'à la naissance des cheveux)
// prend la couleur des cheveux : plus de crâne qui paraît chauve quand elle baisse la tête ou de face.
// Attributs de rendu regroupés en un seul vec4 (lisière, bord humide, caroncule, contact des fesses) : un nuanceur WebGL a au plus 16
// attributs de sommet, et la peau en utilise déjà beaucoup (essai : « Too many attributes », corps invisible).
function packSet(g, k, arr) {
  let a = g.attributes.aPack; if (!a) { a = new THREE.BufferAttribute(new Float32Array(arr.length * 4), 4); g.setAttribute('aPack', a); }
  for (let i = 0; i < arr.length; i++) a.array[i * 4 + k] = arr[i]; a.needsUpdate = true;
}
function scalpSetup() {
  try {
    const m = vrm.scene.getObjectByName('Body'); if (!m || m.geometry.attributes.aScalp) return;
    const P = m.geometry.attributes.position, V = new THREE.Vector3(), A = new Float32Array(P.count);
    m.updateWorldMatrix(true, false);
    let cx = 0, cz = 0, n = 0, top = -9, fz = -9;
    for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); if (V.y > top) top = V.y; }
    for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); if (V.y > top - 0.12) { cx += V.x; cz += V.z; n++; } }
    cx /= n; cz /= n;
    for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); if (V.y > top - 0.16 && V.y < top - 0.05) fz = Math.max(fz, V.z - cz); }
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld);
      const ry = V.y - top, rz = (V.z - cz) / Math.max(0.05, fz), ax = Math.abs(V.x - cx);
      const f = sm(-0.35, 0.65, rz);                                  // 0 = nuque, 1 = front
      const line = -0.15 + 0.095 * f;                                // naissance des cheveux : basse à la nuque, haute au front
      let a = sm(line - 0.012, line + 0.02, ry) * (0.75 + 0.25 * (1 - f));   // naissance douce, un peu transparente au front
      if (ax > 0.04) a *= sm(-0.045, -0.015, ry);        // côtés : rien sous le haut de l'oreille (joues, tempes basses, mâchoire)
      A[i] = a;
    }
    m.geometry.setAttribute('aScalp', new THREE.BufferAttribute(A, 1));
    // Lisière : bas RÉEL de la coiffure opaque (sommets de la coiffure là où sa texture est opaque), par secteur autour de la tête ;
    // chaque sommet du visage reçoit sa hauteur par rapport à ce bord (aLis = 0,05 + écart en m ; 0 = hors lisière). Le rendu y dessine
    // de petits cheveux fins, plus denses en montant, au lieu du bord net de la coiffure posé sur un front nu.
    try {
      const hm = vrm.scene.getObjectByName('head_ponytail01'), img = hm && hm.material.map && hm.material.map.image, UVh = hm && hm.geometry.attributes.uv;
      if (img && img.width && UVh) {
        const N2 = 256, cv = document.createElement('canvas'); cv.width = cv.height = N2; const gx = cv.getContext('2d', { willReadFrequently: true }); gx.drawImage(img, 0, 0, N2, N2);
        const al = gx.getImageData(0, 0, N2, N2).data, fy = hm.material.map.flipY, NB = 90, edge = new Float32Array(NB).fill(9), Ph = hm.geometry.attributes.position; hm.updateWorldMatrix(true, false);
        for (let i = 0; i < Ph.count; i++) {
          const u = UVh.getX(i), v = fy ? 1 - UVh.getY(i) : UVh.getY(i), a = al[(Math.min(N2 - 1, Math.max(0, Math.floor(v * N2))) * N2 + Math.min(N2 - 1, Math.max(0, Math.floor(u * N2)))) * 4 + 3]; if (a < 12) continue;   // bord géométrique de la coiffure (les sommets du bord sont sur la partie transparente des mèches : le bord visible est plus bas que le dernier sommet opaque)
          hm.getVertexPosition(i, V); V.applyMatrix4(hm.matrixWorld); if (V.y < top - 0.2) continue;
          const th = Math.atan2(V.x - cx, V.z - cz); if (Math.abs(th) > 2.1) continue; const b = Math.min(NB - 1, Math.floor((th + Math.PI) / (2 * Math.PI) * NB)); if (V.y < edge[b]) edge[b] = V.y;
        }
        const ok = [...edge].map((e) => e < 5); if (ok.filter(Boolean).length > 8) {
          const E = Float32Array.from(edge, (e, b) => { if (ok[b]) return e; let k = 1; while (k < NB) { if (ok[(b + k) % NB]) return edge[(b + k) % NB]; if (ok[(b - k + NB) % NB]) return edge[(b - k + NB) % NB]; k++; } return 9; });
          const S = Float32Array.from(E, (_, b) => { const w = [-2, -1, 0, 1, 2].map((k) => E[(b + k + NB) % NB]).sort((x, y) => x - y); return w[2]; });   // médiane sur 5 secteurs (dents des mèches)
          const Lz = new Float32Array(P.count); let lx = 0, lz = 0, ln = 0;
          for (let i = 0; i < P.count; i++) {
            m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); if (V.y > top - 0.12) { lx += P.getX(i); lz += P.getZ(i); ln++; }
            const th = Math.atan2(V.x - cx, V.z - cz); if (Math.abs(th) > 1.05) continue; const fb = (th + Math.PI) / (2 * Math.PI) * NB - 0.5, b0 = Math.floor(fb), t = fb - b0;
            const e = S[(b0 + NB) % NB] * (1 - t) + S[(b0 + 1) % NB] * t, d = V.y - e; if (d > -0.03 && d < 0.02) Lz[i] = 0.05 + d;
          }
          packSet(m.geometry, 0, Lz); if (ln) LIS.uHC.value.set(lx / ln, lz / ln);
        }
      }
    } catch (e) { console.warn('lisière', e); }
    // Bord humide des paupières (ligne de larme) et caroncule : sommets du visage au bord des trous des yeux (arêtes de bord du maillage
    // à moins de 2 cm d'un globe), coin interne = point de ce bord le plus proche du milieu du visage.
    try {
      const ix = m.geometry.index && m.geometry.index.array, eyes = vrm.scene.getObjectByName('head_highpoly');
      if (ix && eyes) {
        const EP = eyes.geometry.attributes.position, c2 = [new THREE.Vector3(), new THREE.Vector3()], n2 = [0, 0]; eyes.updateWorldMatrix(true, false);
        for (let i = 0; i < EP.count; i += 3) { eyes.getVertexPosition(i, V); V.applyMatrix4(eyes.matrixWorld); const k = V.x < cx ? 0 : 1; c2[k].add(V); n2[k]++; }
        if (n2[0] && n2[1]) { c2[0].divideScalar(n2[0]); c2[1].divideScalar(n2[1]);
          const W = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); W[3 * i] = V.x; W[3 * i + 1] = V.y; W[3 * i + 2] = V.z; }
          const key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, cnt = new Map();
          for (let t = 0; t < ix.length; t += 3) for (const [a, b] of [[ix[t], ix[t + 1]], [ix[t + 1], ix[t + 2]], [ix[t + 2], ix[t]]]) { const k = key(a, b); cnt.set(k, (cnt.get(k) || 0) + 1); }
          const bord = [[], []], vd = (i, c) => Math.hypot(W[3 * i] - c.x, W[3 * i + 1] - c.y, W[3 * i + 2] - c.z);
          for (const [k, c] of cnt) { if (c !== 1) continue; for (const i of [Math.floor(k / 1e6), k % 1e6]) for (let e = 0; e < 2; e++) if (vd(i, c2[e]) < 0.02 && !bord[e].includes(i)) bord[e].push(i); }
          if (bord[0].length > 6 && bord[1].length > 6) {
            const Wt = new Float32Array(P.count), Ca = new Float32Array(P.count), sm2 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
            const coin = bord.map((B) => B.reduce((best, i) => Math.abs(W[3 * i] - cx) < Math.abs(W[3 * best] - cx) ? i : best, B[0]));
            for (let i = 0; i < P.count; i++) {
              let d = 9, dc = 9; for (let e = 0; e < 2; e++) { if (vd(i, c2[e]) > 0.03) continue; for (const j of bord[e]) d = Math.min(d, Math.hypot(W[3 * i] - W[3 * j], W[3 * i + 1] - W[3 * j + 1], W[3 * i + 2] - W[3 * j + 2]));
                const j = coin[e]; dc = Math.min(dc, Math.hypot(W[3 * i] - W[3 * j], W[3 * i + 1] - W[3 * j + 1], W[3 * i + 2] - W[3 * j + 2])); }
              Wt[i] = 1 - sm2(0.0010, 0.0040, d); Ca[i] = (1 - sm2(0.0010, 0.0050, dc)) * (1 - sm2(0.002, 0.005, d));
            }
            packSet(m.geometry, 1, Wt); packSet(m.geometry, 2, Ca);
          }
        }
      }
    } catch (e) { console.warn('larme', e); }
    try { const hm = vrm.scene.getObjectByName('head_ponytail01'); const img = hm && hm.material.map && hm.material.map.image;
      if (img && img.width) { const c = document.createElement('canvas'); c.width = 32; c.height = 32; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 32, 32);
        const d = g.getImageData(0, 0, 32, 32).data; let r = 0, gg = 0, b = 0, k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; k++; }
        if (k > 20) HAIR_COL.value.setRGB(r / k / 255 * 0.8, gg / k / 255 * 0.8, b / k / 255 * 0.8, THREE.SRGBColorSpace); } } catch (_) {}
  } catch (e) { console.warn('cuir chevelu', e); }
}
// Aréoles : taille adaptée à sa poitrine (zone de couleur plus large, bord doux et légèrement irrégulier) ; la forme ne change pas.
/* Mamelons, version 2 (mesures faites sur le modèle) :
   - le maillage d'origine avait son propre petit téton 3,5 cm AU-DESSUS du sommet du sein, alors que l'aréole est peinte au sommet : on voyait deux mamelons
     (« double aréole »). L'ancien relief est aplani ;
   - au sommet, un vrai mamelon : fût arrondi d'environ 20 mm de large et 12 mm de haut, sur une aréole très légèrement bombée, avec des normales
     calculées d'après ce profil (avant, les normales d'origine étaient gardées : le relief n'accrochait pas la lumière). Le volume du sein ne change pas. */
const TETON = { liste: [], fait: false, S: (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); } };
TETON.prof = (r) => 0.0105 * (1 - TETON.S(0.0070, 0.0120, r)) + 0.0012 * Math.max(0, 1 - (r / 0.0095) ** 2) + 0.0025 * (1 - TETON.S(0.010, 0.038, r));   // fût (~20 mm de large, 12 mm de haut) + dôme + aréole bombée (m)
/* Le corps de collision (proxy.json) sert à poser sa main sur sa peau. Il ne connaissait pas le nouveau mamelon : la main s'y enfonçait jusqu'à 25 mm
   (« poitrine : caresse », mesuré). On lui applique le même relief, pour que la main se pose DESSUS. */
function tetonsProxy() {
  if (TETON.fait || !TETON.liste.length || typeof SURF === 'undefined' || !SURF.rest || !SURF.nv) return; TETON.fait = true;
  const R = SURF.rest; for (const { c, A } of TETON.liste) for (let v = 0; v < SURF.nv; v++) { const x = R[v * 3] - c.x, y = R[v * 3 + 1] - c.y, z = R[v * 3 + 2] - c.z, ax = x * A.x + y * A.y + z * A.z; if (ax > 0.03 || ax < -0.08) continue;
    const r = Math.hypot(x - A.x * ax, y - A.y * ax, z - A.z * ax); if (r > (TETON.v3 ? TETON.v3.RX : 0.04) || (r > 0.02 && ax < -0.6 * r)) continue; const h = TETON.prof(r); R[v * 3] += A.x * h; R[v * 3 + 1] += A.y * h; R[v * 3 + 2] += A.z * h; }
}
/* MAMELON, version 3 — forme anatomique décrite par son profil (rayon, hauteur), d'après les mesures publiées : mamelon cylindrique un peu
   plus large à la base, sommet arrondi (bord en quart de rond), raccord creux à l'aréole, aréole très légèrement bombée (la peau du complexe
   aréolo-mamelonnaire n'a pas de graisse dessous). Dimensions gardées à celles déjà choisies pour elle (≈ 18 mm de large, 11 mm de haut) :
   aucune taille ne change (hauteur, largeur et pied mesurés identiques), seule la forme devient juste. Les sommets (rendus nombreux par seinRaffiner) sont répartis LE LONG du profil,
   y compris sur la paroi verticale : plus de triangles étirés ni repliés. Normales calculées sur ce profil. */
/* MAMELON v3 « GONFLÉ » (demande de l'utilisateur : mamelons gorgés, tétons gonflés, en permanence ; les seins eux-mêmes ne changent pas)
   Type « puffy » décrit en clinique : l'aréole et le mamelon forment un petit dôme surélevé sur le sein. Ici : aréole bombée en dôme
   (≈ 6 mm de plus au centre, fondu jusqu'au bord de l'aréole à 60 mm), mamelon plus plein (≈ +13 % de largeur, +15 % de hauteur), paroi
   légèrement renflée, sommet plus rond. window.__mamelonV2dims = 1 garde les dimensions précédentes (profil non gonflé). */
TETON.v3 = (() => {
  const plat = !!window.__mamelonV2dims;
  // non gonflé (cotes de la v2) : 14,2 mm de haut, demi-largeur 9,7 mm à mi-hauteur, pied à 12 mm ; gonflé : voir ci-dessus
  const a_t = plat ? 0.0090 : 0.0101, a_b = plat ? 0.0104 : 0.0110, Hp = plat ? 0.0111 : 0.0128, rc = plat ? 0.0036 : 0.0047, rf = 0.0016, Rm = 0.0135, bombe = plat ? 0.0006 : 0.0012, renfle = plat ? 0 : 0.0006, pts = [];
  const PUFF = plat ? 0 : (window.__puff ?? 0.0060), RA = 0.060;
  const dome = (r) => 0.0025 * (1 - TETON.S(0.010, 0.038, r)) + PUFF * (1 - TETON.S(0.011, RA, r));   // aréole bombée (+ dôme « puffy »)
  for (let i = 0; i <= 40; i++) { const r = (a_t - rc) * i / 40; pts.push([r, Hp + bombe * (1 - (r / (a_t - rc)) ** 2)]); }   // dessus bombé
  for (let i = 1; i <= 40; i++) { const t = (Math.PI / 2) * (1 - i / 40); pts.push([a_t - rc + rc * Math.cos(t), Hp - rc + rc * Math.sin(t)]); }   // bord arrondi
  for (let i = 1; i <= 40; i++) { const t = i / 40; pts.push([a_t + (a_b - a_t) * t + renfle * Math.sin(Math.PI * t), (Hp - rc) + (rf - (Hp - rc)) * t]); }   // paroi (renflée quand le mamelon est gonflé)
  for (let i = 1; i <= 40; i++) { const t = Math.PI + (Math.PI / 2) * i / 40; pts.push([a_b + rf + rf * Math.cos(t), rf + rf * Math.sin(t)]); }   // raccord creux
  for (let i = 1; i <= 20; i++) { const r = a_b + rf + (Rm - a_b - rf) * i / 20; pts.push([r, 0]); }   // court palier : au-delà de Rm les points ne bougent que du dôme de l'aréole
  for (const q of pts) q[1] += dome(q[0]);
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = S[S.length - 1];
  const at = (s) => { s = Math.max(0, Math.min(L, s)); let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] < s) lo = m; else hi = m; }
    const t = (s - S[lo]) / Math.max(1e-9, S[hi] - S[lo]), p = pts[lo], q = pts[hi]; const dr = q[0] - p[0], dh = q[1] - p[1], l = Math.hypot(dr, dh) || 1;
    return [p[0] + dr * t, p[1] + dh * t, -dh / l, dr / l]; };                  // rayon, hauteur, normale (radiale, axiale)
  const RX = 0.07, NB = 700, haut = new Float32Array(NB + 1); for (const q of pts) { const k = Math.min(NB, Math.round(q[0] / RX * NB)); haut[k] = Math.max(haut[k], q[1]); }
  for (let k = 1; k <= NB; k++) if (!haut[k]) haut[k] = dome(k / NB * RX);
  for (let k = NB - 1; k >= 0; k--) if (k / NB * RX < a_b) haut[k] = Math.max(haut[k], haut[k + 1]);
  const pied = a_b + rf, top = Hp + bombe + dome(0), base = dome(pied);
  return { Rm, L, at, dome, RX, pied, top, base, a_b, prof: (r) => (r >= RX ? 0 : haut[Math.min(NB, Math.round(r / RX * NB))]) };
})();
function tetonsV3(P, Nn, tips, pos, axes) {
  const V = TETON.v3, n = P.count, A = new THREE.Vector3(), R = new THREE.Vector3(), Q = new THREE.Vector3(), N0 = new THREE.Vector3();
  TETON.prof = V.prof;                                                         // le corps de collision (tetonsProxy) prend la même forme
  for (const [ti_, ti] of tips.entries()) {
    const c = pos(ti, new THREE.Vector3()); A.set(0, 0, 0);
    if (axes && axes[ti_]) A.copy(axes[ti_]);                                    // axe mesuré sur le maillage d'origine (identique à la version 2)
    else for (let i = 0; i < n; i++) { if (pos(i, Q).distanceTo(c) < 0.012) A.add(N0.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i))); }
    if (A.lengthSq() < 1e-8) continue; A.normalize(); TETON.liste.push({ c: c.clone(), A: A.clone() });
    // Profil réel du sein autour de l'axe (hauteur moyenne de la peau selon le rayon) : quand un point est rapproché de l'axe pour habiller le
    // mamelon, il glisse LE LONG de ce profil (le sein est très bombé ici : la peau descend de ~14 mm sur 18 mm) — sinon il sort de la peau et
    // les triangles se chevauchent (mesuré : 22 à 66 triangles repliés).
    const nb = 64, zs = new Float64Array(nb), zc = new Float64Array(nb);
    for (let i = 0; i < n; i++) { pos(i, Q); R.copy(Q).sub(c); const ax = R.dot(A); if (Math.abs(ax) > 0.03) continue; R.addScaledVector(A, -ax); const k = Math.floor(R.length() / 0.0005); if (k < nb) { zs[k] += ax; zc[k]++; } }
    const z0t = new Float64Array(nb); let last = 0; for (let k = 0; k < nb; k++) { if (zc[k]) last = zs[k] / zc[k]; z0t[k] = last; }
    for (let it = 0; it < 3; it++) for (let k = 1; k < nb - 1; k++) z0t[k] = (z0t[k - 1] + 2 * z0t[k] + z0t[k + 1]) / 4;
    const z0 = (r) => { const x = Math.min(nb - 1.001, r / 0.0005), k = Math.floor(x), t = x - k; return z0t[k] * (1 - t) + z0t[k + 1] * t; };
    const Dd = new THREE.Vector3(), T = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      pos(i, Q); R.copy(Q).sub(c); let ax = R.dot(A); if (ax > 0.03 || ax < -0.08) continue; R.addScaledVector(A, -ax); const r = R.length(); if (r > V.RX) continue;
      N0.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); if (r > V.Rm && N0.dot(A) < 0.2) continue;   // l'autre face (dessous du sein, bras) : jamais touchée
      const ux = r > 1e-6 ? R.x / r : 0, uy = r > 1e-6 ? R.y / r : 0, uz = r > 1e-6 ? R.z / r : 0;
      if (r < V.Rm) {                                                          // mamelon : réparti le long du profil, en suivant la pente du sein
        let [rr, hh, nr, na] = V.at(r / V.Rm * V.L); ax += z0(rr) - z0(r);
        Q.copy(c).addScaledVector(A, ax + hh); Q.x += ux * rr; Q.y += uy * rr; Q.z += uz * rr; P.setXYZ(i, Q.x, Q.y, Q.z);
        N0.x += ux * nr + A.x * (na - 1); N0.y += uy * nr + A.y * (na - 1); N0.z += uz * nr + A.z * (na - 1); N0.normalize(); Nn.setXYZ(i, N0.x, N0.y, N0.z);
      } else {                                                                 // aréole : dôme posé sur la peau, poussé selon l'axe près du mamelon puis selon la normale de la peau
        const hh = V.dome(r), d = (V.dome(r + 0.0004) - V.dome(r - 0.0004)) / 0.0008, w = TETON.S(V.Rm, 0.030, r);
        Dd.copy(A).lerp(N0, w).normalize(); Q.addScaledVector(Dd, hh); P.setXYZ(i, Q.x, Q.y, Q.z);
        T.set(ux, uy, uz).addScaledVector(N0, -N0.dot(T.set(ux, uy, uz))); if (T.lengthSq() > 1e-10) T.normalize();   // direction radiale dans le plan de la peau
        N0.addScaledVector(T, -d).normalize(); Nn.setXYZ(i, N0.x, N0.y, N0.z);
      }
    }
  }
  P.needsUpdate = true; Nn.needsUpdate = true; return true;
}
function tetonsV2(m, P, tips) {
  const g = m.geometry, Nn = g.attributes.normal, U = g.attributes.uv, ix = g.index && g.index.array; if (!Nn || !U || !ix) return false;
  const n = P.count, pos = (i, v) => v.set(P.getX(i), P.getY(i), P.getZ(i)), Q = new THREE.Vector3(), C = new THREE.Vector3(), S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // --- 1. ancien téton du maillage : là où la texture d'origine le dessine (coordonnées de texture mesurées) ---
  for (const [u, v] of [[0.3252, 0.2959], [0.4326, 0.2959]]) {
    let bi = -1, bd = 9; for (let i = 0; i < n; i++) { const d = Math.hypot(U.getX(i) - u, U.getY(i) - v); if (d < bd) { bd = d; bi = i; } }
    if (bi < 0 || bd > 0.01) continue; pos(bi, C); const r0 = 0.024, reg = new Map();
    for (let i = 0; i < n; i++) { const d = pos(i, Q).distanceTo(C); if (d < r0) reg.set(i, { w: 1 - S(r0 * 0.55, r0, d), v: new Set() }); }
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]]) { const e = reg.get(x); if (e) { e.v.add(y); e.v.add(z); } } }
    for (let it = 0; it < 40; it++) { const neuf = [];
      for (const [i, e] of reg) { if (!e.v.size) continue; C.set(0, 0, 0); for (const j of e.v) C.add(pos(j, Q)); C.divideScalar(e.v.size); pos(i, Q).lerp(C, 0.55 * e.w); neuf.push([i, Q.x, Q.y, Q.z]); }
      for (const [i, x, y, z] of neuf) P.setXYZ(i, x, y, z); }
    { const w = new Float32Array(n); for (const [i, e] of reg) w[i] = Math.min(1, 0.2 + 1.5 * e.w); resculptNormals(m, w); }   // éclairage recalculé sur la zone lissée (avant : normales d'origine gardées, 21 triangles « retournés » pour la lumière)
  }
  // --- 2. mamelon au sommet du sein ---
  if (!window.__tetonV2) return tetonsV3(P, Nn, tips, pos);
  const prof = TETON.prof;
  const A = new THREE.Vector3(), R = new THREE.Vector3(), N0 = new THREE.Vector3();
  for (const ti of tips) {
    pos(ti, C); const c = C.clone(); A.set(0, 0, 0);
    for (let i = 0; i < n; i++) { if (pos(i, Q).distanceTo(c) < 0.012) A.add(N0.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i))); }
    if (A.lengthSq() < 1e-8) continue; A.normalize(); TETON.liste.push({ c: c.clone(), A: A.clone() });
    for (let i = 0; i < n; i++) {
      pos(i, Q); R.copy(Q).sub(c); const ax = R.dot(A); if (Math.abs(ax) > 0.03) continue; R.addScaledVector(A, -ax); const r = R.length(); if (r > 0.04) continue;
      const h = prof(r), dh = (prof(r + 0.0004) - prof(Math.max(0, r - 0.0004))) / (r > 0.0004 ? 0.0008 : 0.0004 + r);
      Q.addScaledVector(A, h); P.setXYZ(i, Q.x, Q.y, Q.z);
      N0.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); if (r > 1e-5) N0.addScaledVector(R, -Math.max(-2.5, Math.min(2.5, dh)) / r); N0.normalize(); Nn.setXYZ(i, N0.x, N0.y, N0.z);
    }
  }
  P.needsUpdate = true; Nn.needsUpdate = true; return true;   // le corps de collision reprend ces positions de lui-même (surfUpdate : chaque sommet suit son sommet de peau)
}
/* AFFINAGE LOCAL DU MAILLAGE AUTOUR DES MAMELONS (version 3)
   Mesuré : sur le maillage d'origine, le mamelon (≈ 17 mm de large) ne tenait que sur 2 à 3 anneaux de sommets espacés de ≈ 5 mm : impossible
   de faire un cylindre arrondi, les triangles se repliaient (tache noire au bout, forme de petit cratère). Recette du modelage et des jeux :
   subdivision locale (chaque triangle coupé en 4) en trois niveaux emboîtés, les voisins coupés en 2 ou 3 pour ne laisser aucune fente ;
   les nouveaux points suivent la courbure de la peau (milieux d'arêtes des triangles PN, Vlachos et al. 2001), pas le plat des triangles.
   Les sommets d'origine gardent leur numéro (les nouveaux sont ajoutés à la fin) ; poids d'os, formes et attributs sont interpolés. */
/* Défroissage : le maillage d'origine a, à ~2 cm du mamelon, quelques triangles retournés (repli hérité de l'ancien petit téton).
   Invisibles tant que les normales étaient lissées, ils apparaissent en tache sombre dès que l'éclairage suit la vraie géométrie.
   On ne lisse QUE les points de ces triangles et leurs voisins immédiats, jusqu'à ce qu'il n'en reste aucun (6 passes au plus). */
function seinDefroisser(m, centres, axes) {
  const g = m.geometry, I = g.index.array, P = () => g.attributes.position, res = { avant: 0, apres: 0, passes: 0 };
  const retournes = () => { const Pp = P(), out = []; for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2];
      const gx = (Pp.getX(a) + Pp.getX(b) + Pp.getX(c)) / 3, gy = (Pp.getY(a) + Pp.getY(b) + Pp.getY(c)) / 3, gz = (Pp.getZ(a) + Pp.getZ(b) + Pp.getZ(c)) / 3;
      for (let k = 0; k < centres.length; k++) { const C = centres[k], A = axes[k], dx = gx - C.x, dy = gy - C.y, dz = gz - C.z, h = dx * A.x + dy * A.y + dz * A.z; if (h < -0.03 || h > 0.02) continue;
        const r = Math.hypot(dx - h * A.x, dy - h * A.y, dz - h * A.z); if (r > 0.045) continue;
        const ux = Pp.getX(b) - Pp.getX(a), uy = Pp.getY(b) - Pp.getY(a), uz = Pp.getZ(b) - Pp.getZ(a), vx = Pp.getX(c) - Pp.getX(a), vy = Pp.getY(c) - Pp.getY(a), vz = Pp.getZ(c) - Pp.getZ(a);
        const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx, l = Math.hypot(fx, fy, fz) || 1; if ((fx * A.x + fy * A.y + fz * A.z) / l < -0.05) { out.push(t); break; } } }
    return out; };
  let L = retournes(); res.avant = L.length;
  const wAll = new Float32Array(P().count);
  for (let pass = 0; pass < 6 && L.length; pass++) {
    const w = new Float32Array(P().count), cible = new Set(); for (const t of L) for (let j = 0; j < 3; j++) cible.add(I[t + j]);
    for (let t = 0; t < I.length; t += 3) if (cible.has(I[t]) || cible.has(I[t + 1]) || cible.has(I[t + 2])) for (let j = 0; j < 3; j++) w[I[t + j]] = Math.max(w[I[t + j]], cible.has(I[t + j]) ? 1 : 0.5);
    for (let i = 0; i < w.length; i++) wAll[i] = Math.max(wAll[i], w[i]);
    resculptSmooth(m, w, 4, 0.5); res.passes++; L = retournes();
  }
  res.apres = L.length; if (res.passes) resculptNormals(m, wAll);
  return res;
}
/* Anneau « bord d'implant » : le maillage d'origine a, juste au-delà de l'aréole (≈ 65 à 75 mm du mamelon, surtout dessous et sur
   les côtés), une bande plate ou creuse prise entre deux zones bombées (courbure moyenne mesurée : -30 dans l'aréole, +8 à 70 mm,
   -30 à 85 mm) : on voit un cercle, comme le bord d'une prothèse. Un sein naturel a une courbure qui varie sans à-coup.
   Lissage de Taubin (λ/μ, Taubin 1995) : un pas qui lisse puis un pas qui regonfle, pour que le volume ne fonde pas.
   Chaque point ne bouge que selon la normale de la peau (la texture ne glisse pas), dans un anneau de 50 à 125 mm autour du
   mamelon (bords fondus larges : un bord net recréerait un cercle), face avant seulement, loin du sillon. Aréole, mamelon, sillon et pli sous le sein ne sont pas touchés.
   7 déc. : la zone commence à 17 mm du mamelon (avant 36 mm) et le lissage passe de 600 à 1500 tours — la bande plate juste au-delà de l'aréole
   (courbure ≈ 0 entre 26 et 34 mm, bombée de chaque côté) restait hors zone et dessinait un cercle. Mesuré : mamelon inchangé (0 mm), 2,8 mm au plus, volume rendu.
   window.__anneauR0 = 0.045, __anneauR1 = 0.055, __anneauIt = 600 rendent le réglage d'avant ; window.__anneauIt = 0 rend l'ancienne forme. Renvoie, par sommet, le poids à donner au recalcul des normales. */
async function seinAnneauLisser(m, liste) {   // async : pause toutes les 150 itérations (≈ 0,5 s de calcul au total, jamais d'un bloc)
  const g = m.geometry, P = g.attributes.position, NA = g.attributes.normal, I = g.index.array, n = P.count, it = window.__anneauIt ?? 1500, EXT = window.__anneauExt ?? 0;
  const wN = new Float32Array(n), res = { it, depl: 0, points: 0 };
  if (!it || liste.length !== 2) { res.wN = wN; return res; }
  const key = new Int32Array(n), map = new Map();
  for (let i = 0; i < n; i++) { const q = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); let id = map.get(q); if (id === undefined) { id = map.size; map.set(q, id); } key[i] = id; }
  const U = map.size, X = new Float64Array(U * 3), W = new Float32Array(U), Nw = new Float32Array(U * 3);
  for (let i = 0; i < n; i++) { const q = key[i] * 3; X[q] = P.getX(i); X[q + 1] = P.getY(i); X[q + 2] = P.getZ(i); Nw[q] += NA.getX(i); Nw[q + 1] += NA.getY(i); Nw[q + 2] += NA.getZ(i); }
  const S = TETON.S, c0 = liste[0].c, c1 = liste[1].c, mx = (c0.x + c1.x) / 2, my = (c0.y + c1.y) / 2, mz = (c0.z + c1.z) / 2;
  let lx = c1.x - c0.x, ly = c1.y - c0.y, lz = c1.z - c0.z; const ll = Math.hypot(lx, ly, lz) || 1; lx /= ll; ly /= ll; lz /= ll;
  // au-dessus et sur les côtés, la zone va jusqu'au bord du sein (+ ext) : le galbe y finissait en arête nette sur le torse (le « cercle » vu
  // à ~10 cm du mamelon) ; dessous, elle s'arrête avant le pli sous le sein, qui reste tel quel
  const poids = (x, y, z, nx, ny, nz, r0, r1, r2, r3, ext = 0) => { let w = 0;
    for (const { c, A } of liste) { const dx = x - c.x, dy = y - c.y, dz = z - c.z, h = dx * A.x + dy * A.y + dz * A.z; if (h < -0.24 || h > 0.03) continue;
      const rx = dx - h * A.x, ry = dy - h * A.y, rz = dz - h * A.z, r = Math.hypot(rx, ry, rz), nl = Math.hypot(nx, ny, nz) || 1, e = ext * S(-0.35, 0.25, ry / (r || 1));
      w = Math.max(w, S(r0, r1, r) * (1 - S(r2 + e, r3 + e, r)) * S(-0.05, 0.25, (nx * A.x + ny * A.y + nz * A.z) / nl)); }
    return w * S(0.03, 0.06, Math.abs((x - mx) * lx + (y - my) * ly + (z - mz) * lz)); };
  const Wv = new Float32Array(U);   // regonflage : bosse douce centrée à 85 mm (là où l'épaulement a été abaissé), pente nulle aux deux bords
  for (let q = 0; q < U; q++) { const k = 3 * q; W[q] = poids(X[k], X[k + 1], X[k + 2], Nw[k], Nw[k + 1], Nw[k + 2], window.__anneauR0 ?? 0.022, window.__anneauR1 ?? 0.034, 0.110, 0.125, EXT); Wv[q] = poids(X[k], X[k + 1], X[k + 2], Nw[k], Nw[k + 1], Nw[k + 2], 0.050, 0.085, 0.085, 0.120, EXT); if (W[q] > 0) res.points++; }
  const Z = new Uint8Array(U), nb = new Map();
  for (let t = 0; t < I.length; t += 3) { const a = key[I[t]], b = key[I[t + 1]], c = key[I[t + 2]]; if (W[a] > 0 || W[b] > 0 || W[c] > 0) { Z[a] = Z[b] = Z[c] = 1; } }
  const lien = (a, b) => { if (a === b || !Z[a]) return; let s = nb.get(a); if (!s) nb.set(a, s = new Set()); s.add(b); };
  for (let t = 0; t < I.length; t += 3) { const a = key[I[t]], b = key[I[t + 1]], c = key[I[t + 2]]; lien(a, b); lien(a, c); lien(b, a); lien(b, c); lien(c, a); lien(c, b); }
  const nrm = new Float64Array(U * 3), X0 = X.slice(), L = new Float64Array(U * 3);
  const normales = () => { nrm.fill(0);
    for (let t = 0; t < I.length; t += 3) { const a = key[I[t]], b = key[I[t + 1]], c = key[I[t + 2]]; if (!(W[a] > 0 || W[b] > 0 || W[c] > 0)) continue;
      const ux = X[3 * b] - X[3 * a], uy = X[3 * b + 1] - X[3 * a + 1], uz = X[3 * b + 2] - X[3 * a + 2], vx = X[3 * c] - X[3 * a], vy = X[3 * c + 1] - X[3 * a + 1], vz = X[3 * c + 2] - X[3 * a + 2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; for (const q of [a, b, c]) { nrm[3 * q] += fx; nrm[3 * q + 1] += fy; nrm[3 * q + 2] += fz; } } };
  for (let k = 0; k < it; k++) {
    if (k && k % 150 === 0) await _corpsPause();
    if (k % 8 === 0) normales();
    for (const [a, s] of nb) { let x = 0, y = 0, z = 0; for (const b of s) { x += X[3 * b]; y += X[3 * b + 1]; z += X[3 * b + 2]; } const c = s.size; L[3 * a] = x / c - X[3 * a]; L[3 * a + 1] = y / c - X[3 * a + 1]; L[3 * a + 2] = z / c - X[3 * a + 2]; }
    for (const [a, s] of nb) { if (!(W[a] > 0)) continue; let x = 0, y = 0, z = 0; for (const b of s) { x += L[3 * b]; y += L[3 * b + 1]; z += L[3 * b + 2]; } const c = s.size;
      const bx = x / c - L[3 * a], by = y / c - L[3 * a + 1], bz = z / c - L[3 * a + 2], nl = Math.hypot(nrm[3 * a], nrm[3 * a + 1], nrm[3 * a + 2]); if (nl < 1e-12) continue;
      const nx = nrm[3 * a] / nl, ny = nrm[3 * a + 1] / nl, nz = nrm[3 * a + 2] / nl, d = (bx * nx + by * ny + bz * nz) * 0.2 * W[a];
      X[3 * a] -= d * nx; X[3 * a + 1] -= d * ny; X[3 * a + 2] -= d * nz; }
  }
  // volume rendu : le lissage creuse un peu (≈ 25 cm³ par sein) ; la zone est regonflée d'autant, en douceur, le long de la normale
  const volume = () => { normales(); let dV = 0, sA = 0; for (let q = 0; q < U; q++) { if (!(W[q] > 0)) continue; const dx = X[3 * q] - X0[3 * q], dy = X[3 * q + 1] - X0[3 * q + 1], dz = X[3 * q + 2] - X0[3 * q + 2]; dV += (dx * nrm[3 * q] + dy * nrm[3 * q + 1] + dz * nrm[3 * q + 2]) / 6; sA += Wv[q] * Math.hypot(nrm[3 * q], nrm[3 * q + 1], nrm[3 * q + 2]) / 6; } return [dV, sA]; };
  for (let pas = 0; pas < 3; pas++) { const [dV, sA] = volume(); if (pas === 0) res.dV0_cm3 = Math.round(dV * 1e7) / 10; if (!(sA > 0)) break; const o = -dV / sA;
    for (let q = 0; q < U; q++) { if (!(W[q] > 0)) continue; const nl = Math.hypot(nrm[3 * q], nrm[3 * q + 1], nrm[3 * q + 2]); if (nl < 1e-12) continue; const f = o * Wv[q] / nl; X[3 * q] += f * nrm[3 * q]; X[3 * q + 1] += f * nrm[3 * q + 1]; X[3 * q + 2] += f * nrm[3 * q + 2]; } }
  res.dV_cm3 = Math.round(volume()[0] * 1e7) / 10;
  for (let q = 0; q < U; q++) res.depl = Math.max(res.depl, Math.hypot(X[3 * q] - X0[3 * q], X[3 * q + 1] - X0[3 * q + 1], X[3 * q + 2] - X0[3 * q + 2]));
  for (let i = 0; i < n; i++) { const q = key[i] * 3; if (W[key[i]] > 0) P.setXYZ(i, X[q], X[q + 1], X[q + 2]); wN[i] = poids(X[q], X[q + 1], X[q + 2], Nw[q], Nw[q + 1], Nw[q + 2], 0.030, 0.040, 0.145, 0.160, EXT); }
  P.needsUpdate = true; res.depl_mm = Math.round(res.depl * 1e4) / 10; res.wN = wN; return res;
}
const SEIN_LOD = { n0: 0, index0: null, fin: null, gros: null, actif: 'fin', t: 0 };   // niveau de détail : maillage fin de près, normal de loin
function seinRaffiner(m, centres) {
  const g = m.geometry, n0 = g.attributes.position.count;
  SEIN_LOD.n0 = n0; SEIN_LOD.index0 = g.index.array.slice();                   // l'affinage garde leurs numéros aux sommets d'origine : l'index d'avant reste valable sur les n0 premiers
  const niveaux = window.__seinNiv ?? [0.032, 0.022, 0.013];                    // rayons (unités du maillage) : 4 cm de peau, puis l'aréole centrale, puis le mamelon
  const noms = Object.keys(g.attributes), morph = Object.keys(g.morphAttributes);
  // décodage : le modèle est compressé (entiers normalisés) ; on travaille et on réécrit en flottants (mêmes valeurs vues par le GPU), sauf les numéros d'os
  const lire = (a) => { const s = a.itemSize, d = new Array(a.count * s), G = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < a.count; i++) for (let c = 0; c < s; c++) d[i * s + c] = a[G[c]](i); return d; };
  const A = {}; for (const k of noms) { const a = g.attributes[k]; A[k] = k === 'skinIndex' ? { s: a.itemSize, d: Array.from(a.array), T: a.array.constructor, norm: false } : { s: a.itemSize, d: lire(a), T: Float32Array, norm: false }; }
  const M = {}; for (const k of morph) M[k] = g.morphAttributes[k].map((a) => ({ s: a.itemSize, d: lire(a), T: Float32Array }));
  let I = Array.from(g.index.array), nv = n0;
  const P = A.position.d, N = A.normal ? A.normal.d : null, C = centres.map((c) => [c.x, c.y, c.z]);
  const dist = (i) => { let b = 9; for (const c of C) b = Math.min(b, Math.hypot(P[3 * i] - c[0], P[3 * i + 1] - c[1], P[3 * i + 2] - c[2])); return b; };
  const milieu = (a, b) => {
    const id = nv++;
    for (const k of noms) { const L = A[k], s = L.s, d = L.d;
      if (k === 'skinIndex' || k === 'skinWeight') continue;
      for (let c = 0; c < s; c++) d.push((d[a * s + c] + d[b * s + c]) / 2); }
    if (A.skinIndex && A.skinWeight) {                                          // poids d'os : moitié de chaque côté, on garde les 4 plus forts
      const W = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) { const j = A.skinIndex.d[v * 4 + c], w = A.skinWeight.d[v * 4 + c]; if (w > 0) W.set(j, (W.get(j) || 0) + w / 2); }
      const L = [...W.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4); const t = L.reduce((x, e) => x + e[1], 0) || 1;
      for (let c = 0; c < 4; c++) { A.skinIndex.d.push(L[c] ? L[c][0] : 0); A.skinWeight.d.push(L[c] ? L[c][1] / t : 0); } }
    if (N) {                                                                    // position : milieu de l'arête du triangle PN (courbe cubique tangente aux deux normales)
      const p1 = [P[3 * a], P[3 * a + 1], P[3 * a + 2]], p2 = [P[3 * b], P[3 * b + 1], P[3 * b + 2]], n1 = [N[3 * a], N[3 * a + 1], N[3 * a + 2]], n2 = [N[3 * b], N[3 * b + 1], N[3 * b + 2]];
      const e = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]], w1 = e[0] * n1[0] + e[1] * n1[1] + e[2] * n1[2], w2 = -(e[0] * n2[0] + e[1] * n2[1] + e[2] * n2[2]);
      for (let c = 0; c < 3; c++) { const b210 = (2 * p1[c] + p2[c] - w1 * n1[c]) / 3, b120 = (2 * p2[c] + p1[c] - w2 * n2[c]) / 3; P[3 * id + c] = (p1[c] + p2[c]) / 8 + 3 * (b210 + b120) / 8; }
      const l = Math.hypot(N[3 * id], N[3 * id + 1], N[3 * id + 2]) || 1; for (let c = 0; c < 3; c++) N[3 * id + c] /= l;
    }
    for (const k of morph) for (const L of M[k]) { const s = L.s, d = L.d; for (let c = 0; c < s; c++) d.push((d[a * s + c] + d[b * s + c]) / 2); }
    return id;
  };
  for (const R of niveaux) {
    const E = new Map(), key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a), nt = I.length / 3;
    for (let t = 0; t < nt; t++) { const a = I[3 * t], b = I[3 * t + 1], c = I[3 * t + 2];
      const gx = (P[3 * a] + P[3 * b] + P[3 * c]) / 3, gy = (P[3 * a + 1] + P[3 * b + 1] + P[3 * c + 1]) / 3, gz = (P[3 * a + 2] + P[3 * b + 2] + P[3 * c + 2]) / 3;
      let d = 9; for (const q of C) d = Math.min(d, Math.hypot(gx - q[0], gy - q[1], gz - q[2]));
      if (d < R) { E.set(key(a, b), -1); E.set(key(b, c), -1); E.set(key(c, a), -1); } }
    const mid = (a, b) => { const k = key(a, b); let v = E.get(k); if (v === undefined) return -1; if (v < 0) { v = milieu(a, b); E.set(k, v); } return v; };
    const J = [];
    for (let t = 0; t < nt; t++) {
      const v = [I[3 * t], I[3 * t + 1], I[3 * t + 2]], m3 = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])], k = m3.filter((x) => x >= 0).length;
      if (k === 0) J.push(v[0], v[1], v[2]);
      else if (k === 3) J.push(v[0], m3[0], m3[2], m3[0], v[1], m3[1], m3[2], m3[1], v[2], m3[0], m3[1], m3[2]);
      else if (k === 1) { const e = m3.findIndex((x) => x >= 0), a = v[e], b = v[(e + 1) % 3], c = v[(e + 2) % 3], x = m3[e]; J.push(a, x, c, x, b, c); }
      else { const e = m3.findIndex((x) => x < 0), a = v[(e + 1) % 3], b = v[(e + 2) % 3], c = v[e], x = m3[(e + 1) % 3], y = m3[(e + 2) % 3];   // arête c→a non coupée : x milieu de a-b, y milieu de b-c
        J.push(a, x, y, x, b, y, a, y, c); }
    }
    I = J;
  }
  for (const k of noms) { const L = A[k]; g.setAttribute(k, new THREE.BufferAttribute(new L.T(L.d), L.s, L.norm)); }
  for (const k of morph) g.morphAttributes[k] = M[k].map((L) => new THREE.BufferAttribute(new L.T(L.d), L.s));
  g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(I) : new Uint32Array(I), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  g.dispose();                                                                  // le GPU reprend tout (tampons et texture des formes) au prochain affichage
  window.__seinRaff = { avant: n0, apres: nv, triangles: I.length / 3 };
  return nv - n0;
}
async function areolaSetup() {   // async : pauses entre ses calculs lourds (aplanir, défroisser, affiner, sculpter)
  try {
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || m.geometry.attributes.aAreo || !bones.hips || !bones.lToes) return;
    const H = bones.hips.getWorldPosition(new THREE.Vector3()), f = bones.lToes.getWorldPosition(new THREE.Vector3()).sub(bones.lFoot.getWorldPosition(new THREE.Vector3()));
    f.y = 0; f.normalize(); const side = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    m.updateWorldMatrix(true, false);
    let P = m.geometry.attributes.position; const V = new THREE.Vector3(), best = [[-9, -1], [-9, -1]], W = [];
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); const r = V.sub(H); W.push([r.dot(side), r.y, r.dot(f)]);
      const lat = r.dot(side); if (r.y < 0.2 || r.y > 0.5 || Math.abs(lat) < 0.04) continue;
      const k = lat > 0 ? 0 : 1, fz = r.dot(f); if (fz > best[k][0]) best[k] = [fz, i];
    }
    if (best[0][1] < 0 || best[1][1] < 0) return;
    const sc = new THREE.Vector3(); m.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc); const k = 1 / (Math.abs(sc.x) || 1);
    const R = 0.07 * k;                                     // rayon ~2,7 cm : proportionné à sa poitrine
    const L = (i) => new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i));
    AREO.uNL.value.copy(L(best[0][1])); AREO.uNR.value.copy(L(best[1][1])); AREO.uAR.value = R;

    // Tétons plus gros : élargis et plus saillants, en douceur autour de leur centre ; le sein ne bouge pas.
    let v2 = false; if (!window.__tetonV1) {
      if (!window.__tetonV2 && !window.__noSeinRaff) {
        // ordre : (1) ancien petit téton du maillage aplani SUR LE MAILLAGE D'ORIGINE (positions des sommets d'origine identiques à avant — mesuré :
        // lissé après l'affinage, il convergeait autrement, jusqu'à 1,6 mm d'écart) ; (2) affinage ; (3) mamelon sculpté sur le maillage fin
        try { tetonsV2(m, P, []); } catch (e) { console.warn('tétons (aplanir)', e); }
        await _corpsPause();
        const axes = [best[0][1], best[1][1]].map((ti) => { const N0 = m.geometry.attributes.normal, P0 = m.geometry.attributes.position, c = L(ti), A = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i < P0.count; i++) { q.set(P0.getX(i), P0.getY(i), P0.getZ(i)); if (q.distanceTo(c) < 0.012) A.x += N0.getX(i), A.y += N0.getY(i), A.z += N0.getZ(i); } return A.normalize(); });
        try { window.__defroisse = seinDefroisser(m, [L(best[0][1]), L(best[1][1])], axes); } catch (e) { console.warn('défroissage', e); }
        await _corpsPause();
        try { seinRaffiner(m, [L(best[0][1]), L(best[1][1])]); P = m.geometry.attributes.position; } catch (e) { console.warn('affinage', e); }   // les sommets d'origine gardent leur numéro
        await _corpsPause();
        try { const N2 = m.geometry.attributes.normal; v2 = tetonsV3(P, N2, [best[0][1], best[1][1]], (i, v) => v.set(P.getX(i), P.getY(i), P.getZ(i)), axes);
          let anneau = null; try { await _corpsPause(); anneau = await seinAnneauLisser(m, TETON.liste); window.__anneau = { it: anneau.it, points: anneau.points, depl_mm: anneau.depl_mm, dV0_cm3: anneau.dV0_cm3, dV_cm3: anneau.dV_cm3 }; } catch (e) { console.warn('anneau du sein', e); }
          // éclairage recalculé sur la VRAIE géométrie sculptée (maillage fin : normales lisses et justes ; les normales « de profil » supposaient
          // une peau perpendiculaire à l'axe, fausse à 25-30° au pied du mamelon — vu : halo pâle autour du pied)
          const wN = new Float32Array(P.count); for (const { c, A } of TETON.liste) for (let i = 0; i < P.count; i++) { const dx = P.getX(i) - c.x, dy = P.getY(i) - c.y, dz = P.getZ(i) - c.z, h = dx * A.x + dy * A.y + dz * A.z; if (h < -0.08 || h > 0.04) continue; const r = Math.hypot(dx - h * A.x, dy - h * A.y, dz - h * A.z); if (r < 0.075) wN[i] = Math.max(wN[i], 1 - TETON.S(0.060, 0.075, r)); }
          if (anneau) for (let i = 0; i < P.count; i++) wN[i] = Math.max(wN[i], anneau.wN[i]);
          resculptNormals(m, wN); try { window.__seinNAdR = seinNormalesAdoucir(m, TETON.liste); } catch (e) { console.warn('normales du bas du sein', e); } } catch (e) { console.warn('tétons', e); }
      } else { try { v2 = tetonsV2(m, P, [best[0][1], best[1][1]]); } catch (e) { console.warn('tétons', e); } } }
    if (!v2) { const inv = new THREE.Matrix3().getNormalMatrix(m.matrixWorld).invert(), N = f.clone().applyMatrix3(inv).normalize();
      const rn = 0.014 * k, Q = new THREE.Vector3(), O = new THREE.Vector3(), orig = P.array.slice();
      for (const ti of [best[0][1], best[1][1]]) {
        const t0 = L(ti), c = new THREE.Vector3(); let n = 0;          // centre : moyenne des points du bout du téton
        for (let i = 0; i < P.count; i++) { Q.set(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2]); if (Q.distanceTo(t0) < 0.004 * k) { c.add(Q); n++; } }
        c.divideScalar(n || 1); const base = c.clone().addScaledVector(N, -0.01 * k);
        for (let i = 0; i < P.count; i++) {
          Q.set(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2]); const dd = Q.distanceTo(c); if (dd > rn * 2) continue;
          let w = 1 - dd / (rn * 2); w = w * w * (3 - 2 * w);
          O.copy(Q).sub(base); const ax = O.dot(N); O.addScaledVector(N, -ax);
          Q.addScaledVector(O, window.__NL ?? 0.6).addScaledVector(N, (window.__NP ?? 0.006) * k * w);
          P.setXYZ(i, Q.x, Q.y, Q.z);
        }
      }
      P.needsUpdate = true; }   // normales d'origine gardées (les recalculer casse les coutures du modèle)
    if (TETON.liste.length === 2) { AREO.uAxL.value.copy(TETON.liste[0].A); AREO.uAxR.value.copy(TETON.liste[1].A); }
    { const tp = (c, A) => { let b = -1, bh = -9; for (let i = 0; i < P.count; i++) { const dx = P.getX(i) - c.x, dy = P.getY(i) - c.y, dz = P.getZ(i) - c.z, h = dx * A.x + dy * A.y + dz * A.z; if (Math.hypot(dx - h * A.x, dy - h * A.y, dz - h * A.z) < 0.0015 && h > bh) { bh = h; b = i; } } return b; };
      if (TETON.liste.length === 2) { TETON.mesh = m; TETON.tips = TETON.liste.map((e) => tp(e.c, e.A)); TETON.ecartRepos = TETON.liste[0].c.distanceTo(TETON.liste[1].c); } }   // bouts des mamelons (pour le toucher et les nerfs)   // axes des mamelons (coordonnées du rendu)
    const A = new Float32Array(P.count), a = L(best[0][1]), b = L(best[1][1]), T = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { T.set(P.getX(i), P.getY(i), P.getZ(i)); if (Math.min(T.distanceTo(a), T.distanceTo(b)) < R * 2) A[i] = 1; }
    m.geometry.setAttribute('aAreo', new THREE.BufferAttribute(A, 1));
    window.__AREO = AREO; window.__areo = { R, n: A.reduce((x, y) => x + y, 0) };
  } catch (e) { console.warn('aréoles', e); }
}
// Outil commun de sculpture : après avoir déplacé des points, recalcule l'éclairage (normales) de la zone SANS casser les coutures.
// Les points dédoublés aux coutures de texture sont regroupés par position ; w[i] (0..1) = force du recalcul par point.
/* Bas du sein : le passage de la face avant au dessous se fait sur ~2,5 cm (mesuré : normale 0,76 → 0,43 entre 65 et 90 mm sous le mamelon),
   ce qui dessine une ligne sombre nette, comme le bord d'une prothèse. Un vrai sein s'arrondit sur bien plus. Ici seules les NORMALES
   (l'éclairage) sont adoucies sur une bande large, par diffusion entre voisins : aucun point ne bouge, la forme et le volume sont inchangés.
   window.__seinNAd = 0 coupe (rendu d avant) ; c est le nombre de passes (120). */
function seinNormalesAdoucir(m, liste) {
  const it = window.__seinNAd ?? 120; if (!it || !liste || liste.length !== 2) return { it: 0 };
  const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, I = g.index.array, n = P.count, S = TETON.S;
  const key = new Int32Array(n), map = new Map();
  for (let i = 0; i < n; i++) { const q = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); let id = map.get(q); if (id === undefined) { id = map.size; map.set(q, id); } key[i] = id; }
  const U = map.size, X = new Float32Array(U * 3), V = new Float32Array(U * 3), W = new Float32Array(U);
  for (let i = 0; i < n; i++) { const q = key[i] * 3; X[q] = P.getX(i); X[q + 1] = P.getY(i); X[q + 2] = P.getZ(i); V[q] += N.getX(i); V[q + 1] += N.getY(i); V[q + 2] += N.getZ(i); }
  const R0 = window.__seinNAdR0 ?? 0.070, R1 = window.__seinNAdR1 ?? 0.20; let pts = 0;
  for (let q = 0; q < U; q++) { const k = 3 * q; let w = 0; const l = Math.hypot(V[k], V[k + 1], V[k + 2]) || 1; V[k] /= l; V[k + 1] /= l; V[k + 2] /= l;
    for (const { c, A } of liste) { const dx = X[k] - c.x, dy = X[k + 1] - c.y, dz = X[k + 2] - c.z, h = dx * A.x + dy * A.y + dz * A.z; if (h < -0.26 || h > 0.03) continue;
      const rx = dx - h * A.x, ry = dy - h * A.y, rz = dz - h * A.z, r = Math.hypot(rx, ry, rz); w = Math.max(w, S(R0, R0 + 0.025, r) * (1 - S(R1 - 0.03, R1, r)) * (1 - S(-0.5, -0.1, ry / (r || 1)))); }
    W[q] = w; if (w > 0) pts++; }
  const nb = new Map(); const lien = (a, b) => { if (a === b || !(W[a] > 0)) return; let s = nb.get(a); if (!s) nb.set(a, s = new Set()); s.add(b); };
  for (let t = 0; t < I.length; t += 3) { const a = key[I[t]], b = key[I[t + 1]], c = key[I[t + 2]]; lien(a, b); lien(a, c); lien(b, a); lien(b, c); lien(c, a); lien(c, b); }
  const T = new Float32Array(U * 3);
  for (let k = 0; k < it; k++) { T.set(V);
    for (const [a, s] of nb) { let x = 0, y = 0, z = 0; for (const b of s) { x += T[3 * b]; y += T[3 * b + 1]; z += T[3 * b + 2]; } const c = s.size, w = 0.5 * W[a];
      let nx = T[3 * a] + w * (x / c - T[3 * a]), ny = T[3 * a + 1] + w * (y / c - T[3 * a + 1]), nz = T[3 * a + 2] + w * (z / c - T[3 * a + 2]); const l = Math.hypot(nx, ny, nz) || 1; V[3 * a] = nx / l; V[3 * a + 1] = ny / l; V[3 * a + 2] = nz / l; } }
  for (let i = 0; i < n; i++) { const q = key[i]; if (W[q] > 0) N.setXYZ(i, V[3 * q], V[3 * q + 1], V[3 * q + 2]); }
  N.needsUpdate = true; return { it, pts };
}
function resculptNormals(m, w) {
  const g = m.geometry, P = g.attributes.position, NA = g.attributes.normal, I = g.index, key = new Int32Array(P.count), map = new Map();
  for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); let id = map.get(k); if (id === undefined) { id = map.size; map.set(k, id); } key[i] = id; }
  const acc = new Float32Array(map.size * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = I ? I.count / 3 : P.count / 3, ix = (t) => (I ? I.getX(t) : t);
  for (let t = 0; t < tri; t++) {
    const i0 = ix(3 * t), i1 = ix(3 * t + 1), i2 = ix(3 * t + 2); if (!(w[i0] > 0 || w[i1] > 0 || w[i2] > 0)) continue;
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2); n.copy(b).sub(a).cross(c.sub(a));   // pondéré par l'aire
    for (const i of [i0, i1, i2]) { const k = key[i] * 3; acc[k] += n.x; acc[k + 1] += n.y; acc[k + 2] += n.z; }
  }
  for (let i = 0; i < P.count; i++) { if (!(w[i] > 0)) continue; const k = key[i] * 3; n.set(acc[k], acc[k + 1], acc[k + 2]); if (n.lengthSq() < 1e-20) continue;
    a.fromBufferAttribute(NA, i).lerp(n.normalize(), Math.min(1, w[i])).normalize(); NA.setXYZ(i, a.x, a.y, a.z); }
  NA.needsUpdate = true;
}
// Lissage de sculpture (comme « Smooth » dans Blender) : chaque point de la zone glisse vers la moyenne de ses voisins,
// ce qui efface marches, plis durs et bosses. w[i] (0..1) = force par point ; les points dédoublés aux coutures restent soudés.
function resculptSmooth(m, w, iters, k) {
  const g = m.geometry, P = g.attributes.position, I = g.index, key = new Int32Array(P.count), map = new Map();
  for (let i = 0; i < P.count; i++) { const q = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); let id = map.get(q); if (id === undefined) { id = map.size; map.set(q, id); } key[i] = id; }
  const n = map.size, X = new Float32Array(n * 3), W = new Float32Array(n), nb = new Map();
  for (let i = 0; i < P.count; i++) { const q = key[i] * 3; X[q] = P.getX(i); X[q + 1] = P.getY(i); X[q + 2] = P.getZ(i); if (w[i] > W[key[i]]) W[key[i]] = w[i]; }
  const tri = I ? I.count / 3 : P.count / 3, ix = (t) => key[I ? I.getX(t) : t];
  const link = (a, b) => { if (a === b || !(W[a] > 0)) return; let s = nb.get(a); if (!s) nb.set(a, s = new Set()); s.add(b); };
  for (let t = 0; t < tri; t++) { const a = ix(3 * t), b = ix(3 * t + 1), c = ix(3 * t + 2); link(a, b); link(a, c); link(b, a); link(b, c); link(c, a); link(c, b); }
  const Y = new Float32Array(X.length);
  for (let it = 0; it < iters; it++) {
    Y.set(X);
    for (const [a, s] of nb) { let x = 0, y = 0, z = 0; for (const b of s) { x += X[3 * b]; y += X[3 * b + 1]; z += X[3 * b + 2]; } const c = s.size, f = W[a] * k;
      Y[3 * a] += (x / c - X[3 * a]) * f; Y[3 * a + 1] += (y / c - X[3 * a + 1]) * f; Y[3 * a + 2] += (z / c - X[3 * a + 2]) * f; }
    X.set(Y);
  }
  for (let i = 0; i < P.count; i++) if (w[i] > 0) { const q = key[i] * 3; P.setXYZ(i, X[q], X[q + 1], X[q + 2]); }
  P.needsUpdate = true;
}
// Pubis : la bosse trop saillante (avec un creux brutal dessous) devient une courbe douce et continue depuis le bas-ventre.
// On recule seulement la peau, en fondu sur les côtés ; rien d'autre ne change.
function monsSetup() {
  try {
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || m.userData.monsDone || !bones.hips || !bones.lToes) return; m.userData.monsDone = 1;
    { let sc = 0; vrm.scene.traverse((o) => { if (o.userData && o.userData.sculptV) sc = Math.max(sc, +o.userData.sculptV || 1); }); if (sc) { window.__sculptV = 1; window.__mons = 0; window.__monsN = 0; MONS.MB.value.set(0, 0, 0); MONS.MO.value = 0; MONS.PIG.value = window.__pig ?? (sc === 2 ? 0.3 : 0.7); MONS.LIFT.value = window.__lift ?? (sc >= 3 ? 0.05 : sc >= 2 ? 0.1 : 0.25); } }   // sculptV 2 : lèvres restaurées (plus de sillon à masquer) → teinte et redressement plus légers ; sculptV 3 : volume des grandes lèvres remis → presque plus de redressement (il aplatissait l'éclairage de la zone : peau lisse, volume illisible, grain effacé)   // corps déjà sculpté en volume (Blender) : aucune retouche ici
    const H = bones.hips.getWorldPosition(new THREE.Vector3()), f = bones.lToes.getWorldPosition(new THREE.Vector3()).sub(bones.lFoot.getWorldPosition(new THREE.Vector3()));
    f.y = 0; f.normalize(); const side = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    const T = [[-0.03, 0], [-0.05, 0.003], [-0.065, 0.008], [-0.075, 0.012], [-0.085, 0.015], [-0.095, 0.013], [-0.105, 0.012], [-0.115, 0.009], [-0.121, 0.004], [-0.128, 0]];
    const G = window.__mons ?? 1.5;
    const dl = (y) => { for (let k = 0; k < T.length - 1; k++) { const [y0, d0] = T[k], [y1, d1] = T[k + 1]; if (y <= y0 && y >= y1) return d0 + (d1 - d0) * (y0 - y) / (y0 - y1); } return 0; };
    const T2 = [[-0.118, 0], [-0.126, 0.02], [-0.133, 0.03], [-0.142, 0.022], [-0.152, 0.01], [-0.162, 0]];
    const dl2 = (y) => { for (let k = 0; k < T2.length - 1; k++) { const [y0, d0] = T2[k], [y1, d1] = T2[k + 1]; if (y <= y0 && y >= y1) return d0 + (d1 - d0) * (y0 - y) / (y0 - y1); } return 0; };
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    m.updateWorldMatrix(true, false);
    const P = m.geometry.attributes.position, V = new THREE.Vector3(), sc = new THREE.Vector3();
    m.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc); const k = 1 / (Math.abs(sc.x) || 1);
    const N = f.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(m.matrixWorld).invert()).normalize();
    const NA = m.geometry.attributes.normal, nv = new THREE.Vector3();
    const WR = new Float32Array(P.count), REAL = window.__monsReal ?? 0;
    const tn = new THREE.Vector3(), DN = new THREE.Vector3(0, -1, 0).applyMatrix3(new THREE.Matrix3().getNormalMatrix(m.matrixWorld).invert()).normalize();
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); V.sub(H);
      const lat = Math.abs(V.dot(side)); if (V.dot(f) < 0.03 || lat > 0.11) continue;
      // éclairage : sous la bosse, les normales pointaient vers le bas (croissant d'ombre dur) ; on les redresse vers l'avant, en fondu
      const wn = (1 - sm(0.05, 0.11, lat)) * sm(-0.17, -0.13, V.y) * (1 - sm(-0.06, -0.02, V.y)) * (window.__monsN ?? 0.75);
      WR[i] = (1 - sm(0.06, 0.12, lat)) * sm(-0.19, -0.15, V.y) * (1 - sm(-0.05, -0.01, V.y));
      if (wn > 0 && REAL < 1 && !(window.__monsS > 0)) { tn.copy(N).addScaledVector(DN, 0.9 * (1 - sm(-0.135, -0.105, V.y))).normalize();   // en bas : ombre douce gardée (pas de tache claire)
        nv.set(NA.getX(i), NA.getY(i), NA.getZ(i)).lerp(tn, wn).normalize(); NA.setXYZ(i, nv.x, nv.y, nv.z); }
      // dessous : le creux brutal sous le mont est comblé (la peau avance), en pointe douce entre les cuisses
      const up = dl2(V.y) * (1 - sm(0.012, 0.045, lat)) * (window.__monsF ?? 0);
      const d = dl(V.y) * (1 - sm(0.045, 0.1, lat)) * G - up; if (d === 0) continue;
      P.setXYZ(i, P.getX(i) - N.x * d * k, P.getY(i) - N.y * d * k, P.getZ(i) - N.z * d * k);
    }
    { const M = new Float32Array(P.count * 3); let off = 0, n = 0; const L = [];
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); V.sub(H); L.push([V.dot(side), V.y, V.dot(f)]); if (Math.abs(L[i][0]) < 0.02 && L[i][1] < -0.1 && L[i][1] > -0.15 && L[i][2] > 0.03) { off += L[i][0]; n++; } }
      off = n ? off / n : 0; let g = 0;
      for (let i = 0; i < P.count; i++) { const [la, y, fz] = L[i]; M[3 * i] = la - off; M[3 * i + 1] = y; { const al = Math.abs(la - off), gw = (1 - sm(0.12, 0.19, al)) * sm(-0.26, -0.15, y) * (1 - sm(0.0, 0.06, y)) * sm(-0.02, 0.03, fz);   // zone en fondu continu (plus de ligne nette à sa limite)
          M[3 * i + 2] = (!window.__sculptV && al < 0.04 && y < -0.05 && y > -0.128 && fz > 0.02) ? 1 : 0.3 + 0.3 * gw; } g += M[3 * i + 2]; }
      m.geometry.setAttribute('aMons', new THREE.BufferAttribute(M, 3)); window.__monsDbg = { off, g }; }
    P.needsUpdate = true; NA.needsUpdate = true;
    const IT = window.__monsS ?? 0; if (IT > 0) { resculptSmooth(m, WR, IT, 0.5); resculptNormals(m, WR); }
    else if (REAL > 0) { for (let i = 0; i < WR.length; i++) WR[i] *= REAL; resculptNormals(m, WR); }
  } catch (e) { console.warn('pubis', e); }
}
// ══ Mesure de l'aine (outil de diagnostic, ne modifie rien) ══
// Aiko mesure sa propre aine dans la pose où elle est : symétrie gauche/droite dans le repère du bassin
// (la bascule du bassin ne compte pas), triangles écrasés ou étirés (facettes, pincements), angles des cuisses,
// et trois vues de la zone. Rien n'est écrit dans le corps ; les déformations faites par le shader (écrasement au sol) ne sont pas incluses.
function mesureAine() {
  try {
    let m = null; if (vrm) vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || !vrm.humanoid) return { ok: false, texte: 'Je ne trouve pas mon corps chargé : attends que je sois affichée, puis redemande.' };
    const raw = (n) => { try { return vrm.humanoid.getRawBoneNode(n); } catch (_) { return null; } };
    const R = { h: raw('hips'), s: raw('spine'), lU: raw('leftUpperLeg'), rU: raw('rightUpperLeg'), lL: raw('leftLowerLeg'), rL: raw('rightLowerLeg') };
    for (const k in R) if (!R[k]) return { ok: false, texte: 'Il me manque un os (' + k + ') pour mesurer.' };
    vrm.scene.updateMatrixWorld(true);
    const S = m.skeleton, bi = (b) => S.bones.indexOf(b), ih = bi(R.h), ilU = bi(R.lU), irU = bi(R.rU);
    if (ih < 0 || ilU < 0 || irU < 0) return { ok: false, texte: 'Les os du bassin ne pilotent pas la peau de ce corps : mesure impossible.' };
    S.update();
    const V3 = THREE.Vector3, M4 = THREE.Matrix4;
    // repère du bassin : au repos (bind) et dans la pose actuelle, mêmes unités locales
    const restToH = new M4().multiplyMatrices(S.boneInverses[ih], m.bindMatrix);
    const worldToH = new M4().copy(R.h.matrixWorld).invert();
    const sc = R.h.getWorldScale(new V3()).x || 1, mm = (d) => Math.round(d * sc * 10000) / 10;   // unités locales → mm
    const restBone = (b) => new V3().setFromMatrixPosition(new M4().multiplyMatrices(S.boneInverses[ih], new M4().copy(S.boneInverses[bi(b)]).invert()));
    const poseBone = (b) => b.getWorldPosition(new V3()).applyMatrix4(worldToH);
    const rlU = restBone(R.lU), rrU = restBone(R.rU);
    const A = rlU.clone().sub(rrU).normalize(), C = rlU.clone().add(rrU).multiplyScalar(0.5);   // axe latéral (vers la gauche d'Aiko) et plan du milieu
    const U = restBone(R.s).sub(new V3()).normalize(); U.addScaledVector(A, -U.dot(A)).normalize();   // haut
    const F = new V3().crossVectors(A, U).normalize();
    const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight, n = P.count;
    const rest = new Float32Array(n * 3), pose = new Float32Array(n * 3), V = new V3(), W = new V3();
    for (let i = 0; i < n; i++) {
      V.fromBufferAttribute(P, i).applyMatrix4(restToH); rest[3 * i] = V.x; rest[3 * i + 1] = V.y; rest[3 * i + 2] = V.z;
      m.getVertexPosition(i, W); W.applyMatrix4(m.matrixWorld).applyMatrix4(worldToH); pose[3 * i] = W.x; pose[3 * i + 1] = W.y; pose[3 * i + 2] = W.z;
    }
    const get = (arr, i, out) => out.set(arr[3 * i], arr[3 * i + 1], arr[3 * i + 2]);
    // bande de l'aine = peau partagée entre le bassin et les cuisses (là où la pose déforme)
    const legW = new Float32Array(n), inR = new Uint8Array(n);
    for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) { const b = SI.getComponent(i, k); if (b === ilU || b === irU) w += SW.getComponent(i, k); } legW[i] = w; }
    const thigh = rlU.distanceTo(restBone(R.lL));
    let ventre = 0, nv = 0;
    for (let i = 0; i < n; i++) { get(rest, i, V).sub(C); const y = V.dot(U), lat = Math.abs(V.dot(A));
      if (legW[i] > 0.06 && legW[i] < 0.94 && y < 0.25 * thigh && y > -0.45 * thigh && lat < 0.75 * thigh) inR[i] = 1;
      if (Math.abs(y - 0.3 * thigh) < 0.05 * thigh && lat < 0.05 * thigh) { ventre += V.dot(F); nv++; } }
    if (nv && ventre < 0) F.negate();   // F pointe vers l'avant (côté ventre)
    // paires gauche/droite par miroir au repos
    const cell = 0.004 / sc, key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell), grid = new Map();
    for (let i = 0; i < n; i++) { if (!inR[i]) continue; const k = key(rest[3 * i], rest[3 * i + 1], rest[3 * i + 2]); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    const mir = (v) => { const d = v.clone().sub(C).dot(A); return v.clone().addScaledVector(A, -2 * d); };
    const zone = (v) => { const q = v.clone().sub(C), fz = q.dot(F) / thigh, y = q.dot(U) / thigh, lat = Math.abs(q.dot(A)) / thigh;
      const ou = lat < 0.12 ? 'entrejambe' : fz > 0.15 ? (lat < 0.45 ? 'pli de l\'aine (devant)' : 'avant de la hanche') : fz < -0.15 ? (lat < 0.45 ? 'pli sous la fesse' : 'arrière de la hanche') : 'côté de la hanche';
      return ou + (y > 0 ? ', haut' : y < -0.25 ? ', bas' : ''); };
    let restMax = 0, nPair = 0, sum = 0; const pires = [];
    const a = new V3(), b = new V3(), c = new V3(), d = new V3();
    for (let i = 0; i < n; i++) {
      if (!inR[i]) continue; get(rest, i, a); if (a.clone().sub(C).dot(A) <= 0.002 / sc) continue;   // côté gauche seulement, hors ligne du milieu
      const t = mir(a); let best = -1, bd = 0.003 / sc;
      const cx = Math.floor(t.x / cell), cy = Math.floor(t.y / cell), cz = Math.floor(t.z / cell);
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const L = grid.get((cx + x) + ',' + (cy + y) + ',' + (cz + z)); if (!L) continue;
        for (const j of L) { get(rest, j, b); const dd = b.distanceTo(t); if (dd < bd) { bd = dd; best = j; } } }
      if (best < 0) continue;
      restMax = Math.max(restMax, bd); nPair++;
      get(pose, i, c); get(pose, best, d); const e = c.distanceTo(mir(d)); sum += e;
      pires.push({ i, j: best, e, ou: zone(a) });
    }
    if (!nPair) return { ok: false, texte: 'Je ne trouve pas de paires gauche/droite dans la zone : le corps n\'est peut-être pas symétrique au repos.' };
    pires.sort((x, y) => y.e - x.e);
    // le défaut vient-il d'un côté ? on compare chaque côté à son propre repos, après avoir retiré le mouvement rigide de la cuisse
    const triInfo = (() => { const I = m.geometry.index; if (!I) return null; const o = { g: { pince: 0, etire: 0, min: 9, ou: '' }, d: { pince: 0, etire: 0, min: 9, ou: '' } };
      const ar = (arr, i0, i1, i2) => { get(arr, i0, a); get(arr, i1, b); get(arr, i2, c); return b.sub(a).cross(c.sub(a)).length(); };
      for (let t = 0; t < I.count; t += 3) { const i0 = I.getX(t), i1 = I.getX(t + 1), i2 = I.getX(t + 2); if (!(inR[i0] && inR[i1] && inR[i2])) continue;
        const r0 = ar(rest, i0, i1, i2); if (r0 <= 0) continue; const r = ar(pose, i0, i1, i2) / r0;
        get(rest, i0, a); const s = a.clone().sub(C).dot(A) > 0 ? o.g : o.d;
        if (r < 0.5) s.pince++; if (r > 1.8) s.etire++; if (r < s.min) { s.min = r; s.ou = zone(a.clone()); } }
      return o; })();
    // pose : angles des cuisses (dans le repère du bassin) et bascule du bassin dans le monde
    const ang = (U0, U1) => U1.clone().sub(U0).normalize();
    const leg = (up, low, rUp, rLow) => { const r0 = ang(rUp, rLow), p0 = ang(poseBone(up), poseBone(low));
      const flex = (v) => Math.atan2(v.dot(F), -v.dot(U)) * 180 / Math.PI, abd = (v) => Math.asin(Math.max(-1, Math.min(1, v.dot(A) * (up === R.lU ? 1 : -1)))) * 180 / Math.PI;   // positif = la cuisse s'écarte vers l'extérieur
      return { flexion: Math.round(flex(p0) - flex(r0)), ecart: Math.round(abd(p0) - abd(r0)) }; };
    const gL = leg(R.lU, R.lL, rlU, restBone(R.lL)), gR = leg(R.rU, R.rL, rrU, restBone(R.rL));
    const hq = R.h.getWorldQuaternion(new THREE.Quaternion()), hU = U.clone().applyQuaternion(hq), hF = F.clone().applyQuaternion(hq), hA = A.clone().applyQuaternion(hq);
    const bascAvant = Math.round(Math.asin(Math.max(-1, Math.min(1, -hF.y))) * 180 / Math.PI), bascCote = Math.round(Math.asin(Math.max(-1, Math.min(1, hA.y))) * 180 / Math.PI);
    const top = []; const vus = new Set(); for (const p of pires) { if (top.length >= 5) break; if (vus.has(p.ou)) continue; vus.add(p.ou); top.push(p); }
    const res = {
      pose: { cuisse_gauche: gL, cuisse_droite: gR, bassin_bascule_avant_deg: bascAvant, bassin_penche_cote_deg: bascCote },
      symetrie_repos_max_mm: mm(restMax), paires: nPair,
      ecart_gauche_droite_mm: { max: mm(pires[0].e), moyen: mm(sum / nPair) },
      pires_endroits: top.map((p) => ({ ou: p.ou, ecart_mm: mm(p.e), sommets: [p.i, p.j] })),
      triangles: triInfo ? { gauche: { ecrases: triInfo.g.pince, etires: triInfo.g.etire, pire_ratio: Math.round(triInfo.g.min * 100) / 100, ou: triInfo.g.ou },
        droite: { ecrases: triInfo.d.pince, etires: triInfo.d.etire, pire_ratio: Math.round(triInfo.d.min * 100) / 100, ou: triInfo.d.ou } } : 'maillage sans index',
      sommets_zone: inR.reduce((s, x) => s + x, 0), note: 'mesure sur la peau calculée par les os et les formes ; l\'écrasement au sol fait dans le shader n\'est pas inclus',
    };
    // trois vues de la zone (caméra à part : la vue principale ne bouge pas)
    const vues = [];
    try {
      const cw = renderer.domElement.width, ch = renderer.domElement.height, cam = new THREE.PerspectiveCamera(30, cw / ch, 0.01, 30);
      const tgtH = C.clone().addScaledVector(U, -0.12 * thigh), Mh = R.h.matrixWorld, tgt = tgtH.clone().applyMatrix4(Mh);
      const dist = thigh * sc * 2.2;
      for (const [nom, dir] of [['face', hF.clone()], ['profil', hA.clone()], ['trois quarts', hF.clone().add(hA).normalize()]]) {
        cam.position.copy(tgt).addScaledVector(dir.setY(dir.y + 0.15).normalize(), dist); cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.updateMatrixWorld();
        renderer.render(scene, cam);
        const k = Math.min(1, 520 / Math.max(cw, ch)), cv = document.createElement('canvas'); cv.width = Math.round(cw * k); cv.height = Math.round(ch * k);
        cv.getContext('2d').drawImage(renderer.domElement, 0, 0, cv.width, cv.height); vues.push([nom, cv.toDataURL('image/jpeg', 0.85)]);
      }
    } catch (e) { console.warn('vues aine', e); }
    const t = res.ecart_gauche_droite_mm, tr = res.triangles;
    const texte = 'Mesure de mon aine dans cette pose : écart gauche/droite ' + t.max + ' mm au pire (' + top[0].ou + '), ' + t.moyen + ' mm en moyenne ; au repos j\'étais symétrique à ' + res.symetrie_repos_max_mm + ' mm.'
      + (typeof tr === 'object' ? ' Triangles écrasés : ' + tr.gauche.ecrases + ' à gauche, ' + tr.droite.ecrases + ' à droite.' : '')
      + ' Cuisses : gauche ' + gL.flexion + '° de flexion et ' + gL.ecart + '° d\'écart, droite ' + gR.flexion + '° et ' + gR.ecart + '°. Copie les mesures et envoie-les avec les images.';
    return { ok: true, texte, res, vues };
  } catch (e) { console.warn('mesure aine', e); return { ok: false, texte: 'La mesure a échoué : ' + (e && e.message || e) }; }
}
function montrerMesureAine() {
  const r = mesureAine(), el = addLog(r.ok ? 'ai' : 'err', r.texte);
  if (!r.ok) return r.texte;
  for (const [nom, src] of r.vues) { const im = document.createElement('img'); im.src = src; im.alt = 'Aine, vue de ' + nom; im.style.cssText = 'display:block;max-width:100%;border-radius:8px;margin-top:6px'; el.appendChild(im); }
  const json = JSON.stringify(r.res, null, 1), bt = document.createElement('button'); bt.type = 'button'; bt.textContent = 'Copier les mesures'; bt.className = 'chip'; bt.style.marginTop = '6px';
  bt.addEventListener('click', async () => { try { await navigator.clipboard.writeText(json); bt.textContent = 'Copié ✓'; } catch (_) { const ta = document.createElement('textarea'); ta.value = json; ta.style.cssText = 'width:100%;height:120px;font:11px monospace'; el.appendChild(ta); ta.select(); bt.textContent = 'Sélectionne et copie'; } });
  el.appendChild(bt);
  return r.texte + '\nMesures : ' + json;
}
// Sourcils et cils : brun foncé accordé aux cheveux (le noir pur faisait des pointillés durs), bords adoucis
function browSetup() {
  try { vrm.scene.traverse((o) => { if (!o.isMesh || !o.material || o.userData.browDone) return;
    const eb = /eyebrow/i.test(o.name), el = /eyelash/i.test(o.name); if (!eb && !el) return; o.userData.browDone = 1;
    o.material = o.material.clone(); o.material.color.copy(HAIR_COL.value).multiplyScalar(eb ? 0.55 : 0.3); o.material.roughness = 0.9; o.material.metalness = 0;
    o.material.transparent = true; o.material.opacity = eb ? 0.82 : 0.9; o.material.alphaToCoverage = true; o.material.depthWrite = !eb; o.material.needsUpdate = true;
    if (el && !window.__cilsBruts) cilsFins(o); }); } catch (e) { console.warn('sourcils', e); }
}
/* Cils plus fins et plus vrais : les cartes d'origine faisaient des pointes noires épaisses, surtout en bas (« rangée d'épines »).
   Par sommet : cils du bas (sous le centre de l'œil) plus clairsemés et plus clairs, pointes affinées (plus transparentes en s'éloignant
   de la paupière), brun très foncé au lieu du noir pur, léger brillant. Mesuré une fois sur la pose de repos. */
function cilsFins(o) {
  try {
    const eyes = vrm.scene.getObjectByName('head_highpoly'), P = o.geometry.attributes.position; if (!eyes || !P) return;
    const V = new THREE.Vector3(), c = [new THREE.Vector3(), new THREE.Vector3()], n = [0, 0], EP = eyes.geometry.attributes.position; eyes.updateWorldMatrix(true, false); o.updateWorldMatrix(true, false);
    let mx = 0; for (let i = 0; i < EP.count; i += 3) { eyes.getVertexPosition(i, V); V.applyMatrix4(eyes.matrixWorld); mx += V.x; } mx /= Math.ceil(EP.count / 3);
    for (let i = 0; i < EP.count; i += 3) { eyes.getVertexPosition(i, V); V.applyMatrix4(eyes.matrixWorld); const k = V.x < mx ? 0 : 1; c[k].add(V); n[k]++; }
    if (!n[0] || !n[1]) return; c[0].divideScalar(n[0]); c[1].divideScalar(n[1]);
    let r = 0; for (let i = 0; i < EP.count; i += 7) { eyes.getVertexPosition(i, V); V.applyMatrix4(eyes.matrixWorld); r = Math.max(r, V.distanceTo(V.x < mx ? c[0] : c[1])); }
    const A = new Float32Array(P.count * 2), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, V); V.applyMatrix4(o.matrixWorld); const e = V.x < mx ? c[0] : c[1], d = V.distanceTo(e);
      A[2 * i] = sm(0.001, -0.002, V.y - e.y);                                   // 1 = cil du bas
      A[2 * i + 1] = sm(r + 0.0015, r + 0.0085, d); }                             // 0 = racine (au bord de la paupière), 1 = pointe
    o.geometry.setAttribute('aCil', new THREE.BufferAttribute(A, 2));
    const m = o.material; m.color.setRGB(0.032, 0.022, 0.018); m.roughness = 0.62;
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec2 aCil; varying vec2 vCil;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCil = aCil;');
      sh.fragmentShader = 'varying vec2 vCil;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a *= (1.0 - 0.55 * vCil.x) * (1.0 - 0.82 * pow(vCil.y, 1.4)) * 0.92; diffuseColor.rgb *= 1.0 + 0.6 * vCil.x;\n#include <alphatest_fragment>');
    };
    m.customProgramCacheKey = () => 'aiko-cils-fins'; m.needsUpdate = true;
  } catch (e) { console.warn('cils', e); }
}
/* FESSES « BRÉSILIENNES », MÊME TAILLE (demande : « forme brésilienne, même taille ») — remodelage de la forme au repos, volume conservé.
   Critère publié : de profil, le point le plus saillant de la fesse se place au niveau du pubis, sur l'horizontale où finit la courbe
   abdominale et commence le profil de la cuisse (Cuenca-Guerra ; Springer 2023, s00238-023-02138-1). Mesuré sur son corps (repère de liaison,
   1 unité = 833,8 mm) : sommet ≈ 2,7 cm sous la symphyse pubienne. Méthode :
   (1) sommet actuel de chaque fesse mesuré sur le maillage (profil arrière lissé, tranches de 2,5 mm) ;
   (1 bis) la surface est mesurée par intersection exacte des triangles (le maillage est trop lâche ici pour se fier aux sommets) ;
   (2) la fesse ENTIÈRE monte (pli sous-fessier compris) jusqu'à ce que son sommet soit au niveau de la symphyse : sa rondeur est gardée ;
       l'étirement est pris sous le pli, à l'arrière de la cuisse (surface presque verticale), sur 75 mm (gradient < 0,5 : aucun retournement) ;
   (3) au-dessus du sommet la fesse est translatée telle quelle ; la montée s'atténue sur ≈ 100 mm vers le bas du dos (tassement ≤ 0,3 : pas d'arête ;
       avec 59 mm, une arête brillante se voyait en travers du bas du dos) ;
       mesuré : forme, projection maximale et largeur identiques ; le volume TOTAL du corps baisse un peu (≈ 0,65 %) : c'est le creux de la jonction
       fesse-cuisse sous le pli qui se resserre (le « tombant »), pas la fesse ; rendre ce volume ailleurs créait une bosse fausse, donc non ;
   (4) fixes : la région périanale (rien ne bouge à moins de 29 mm de la marge anale,
       transition jusqu'à 110 mm : assez douce pour ne jamais retourner la surface), le devant du corps ; (5) la même déformation est appliquée aux vêtements (chaque géométrie une seule fois) ;
   (6) normales recalculées seulement là où la peau bouge. Mesures avant / après dans window.__fesseBr. Désactivable : window.__noFesseBr. */

