/* 30 déc. — sa voix locale (Piper, fr_FR-siwis-medium) SANS aucun téléchargement extérieur.
   Le moteur d'origine (voix-worker.js, inchangé) va chercher son modèle sur Hugging Face et ses moteurs sur deux CDN :
   dans claude.ai ces adresses sont bloquées. Ici, les mêmes fichiers sont servis depuis lib/ia/voix/, à côté de la page.
   Si ce dossier n'est pas là (ancienne copie du site), rien ne change : les adresses d'origine sont utilisées. */
import './voix-worker.js';
const L = new URL('./voix/', import.meta.url).href;
const HF = 'https://huggingface.co/diffusionstudio/piper-voices/resolve/main/';
const ORT = 'https://cdnjs.cloudflare.com/ajax/libs/onnxruntime-web/1.18.0/';
const PH = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/';
const _fetch = self.fetch.bind(self);
let present = null, presentOK = false;
const sonde = () => present || (present = _fetch(L + 'present.txt').then((r) => { presentOK = !!r.ok; return presentOK; }, () => false));
function local(u) {                       // adresse extérieure → fichier à côté de la page ('' si ce n'en est pas une)
  u = String(u);
  if (u.startsWith(ORT)) return L + 'ort/' + u.slice(ORT.length);
  if (u.startsWith(PH)) { const n = u.slice(PH.length).split('?')[0]; return L + (n === 'piper_phonemize.data' ? 'piper_phonemize.data.bin' : n); }
  if (u.startsWith(HF) && /fr_FR-siwis-medium\.onnx\.json$/.test(u)) return L + 'fr_FR-siwis-medium.onnx.json';
  if (u.startsWith(HF) && /fr_FR-siwis-medium\.onnx$/.test(u)) return 'MODELE';
  return '';
}
self.fetch = async function (res, init) {
  const u = typeof res === 'string' ? res : (res && res.url) || String(res);
  const l = local(u);
  if (!l || !(await sonde())) return _fetch(res, init);
  if (l !== 'MODELE') return _fetch(l, init);
  const parts = []; for (let i = 0; i < 9; i++) { const r = await _fetch(L + 'siwis-' + i + '.bin'); if (!r.ok) break; parts.push(await r.blob()); }   // le modèle est découpé en morceaux de moins de 32 Mo
  if (!parts.length) return _fetch(res, init);
  const b = new Blob(parts, { type: 'application/octet-stream' });
  return new Response(b, { status: 200, headers: { 'Content-Type': 'application/octet-stream', 'Content-Length': String(b.size) } });
};
{ const _open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) { const a = Array.prototype.slice.call(arguments); try { const l = presentOK && local(u); if (l && l !== 'MODELE') a[1] = l; } catch (_) {} return _open.apply(this, a); }; }
sonde();
