/* Travailleur du PROPRE MOTEUR d'Aiko : un modèle de langage qui tourne sur l'appareil (aucune clé, aucun fournisseur, hors connexion
   une fois téléchargé). Bibliothèque et moteurs ONNX hébergés avec Aiko ; le modèle (Qwen3, licence Apache-2.0) est téléchargé une
   seule fois depuis Hugging Face puis gardé par le navigateur (Cache API). Hors du fil de rendu : l'avatar reste fluide pendant qu'elle pense.
   WebGPU si l'appareil l'a (rapide, q4f16), sinon WASM (q4) : chaque essai qui échoue passe au suivant. */
import { pipeline, env, TextStreamer, InterruptableStoppingCriteria } from './transformers.min.js';
let gen = null, info = null;
const stop = new InterruptableStoppingCriteria();
self.onmessage = async (e) => {
  const { id, type } = e.data || {};
  try {
    if (type === 'init') {
      const c = e.data.cfg || {};
      env.allowRemoteModels = c.distant !== false; env.allowLocalModels = !!c.local; if (c.local) env.localModelPath = c.local;
      env.backends.onnx.wasm.wasmPaths = c.wasmPaths || new URL('./', import.meta.url).href;   // dossier : ONNX choisit lui-même le moteur (simple ou WebGPU « asyncify »)
      env.backends.onnx.wasm.numThreads = 1;                                                  // sans isolation cross-origin, pas de mémoire partagée : un seul fil
      const essais = (c.device === 'webgpu' ? [['webgpu', c.dtype || 'q4f16']] : []).concat((c.sansCpu !== undefined ? c.sansCpu : /1\.7B/.test(c.modele)) ? [] : [['wasm', c.device === 'webgpu' ? 'q8' : (c.dtype || 'q8')], ['wasm', 'q4']]);   // sans WebGPU : int8 (plus léger et plus rapide sur processeur) ; le 1,7B ne tente pas le processeur (fichiers trop lourds)
      let dernier = 0, derr = null;
      for (const [device, dtype] of essais) {
        try {
          gen = await pipeline('text-generation', c.modele, { device, dtype,
            progress_callback: (p) => { const now = Date.now(); if (p && p.status === 'progress' && now - dernier < 700) return; dernier = now; self.postMessage({ type: 'progres', p: { status: p.status, file: p.file, progress: p.progress, loaded: p.loaded, total: p.total } }); } });
          info = { device, dtype }; break;
        } catch (err) { derr = err; gen = null; self.postMessage({ type: 'essai', device, dtype, err: String((err && err.message) || err).slice(0, 200) }); }
      }
      if (!gen) throw derr || new Error('aucun moteur n\'a pu se charger');
      self.postMessage({ id, ok: true, info });
    } else if (type === 'gen') {
      if (!gen) throw new Error('pas initialisé');
      stop.reset();
      const streamer = new TextStreamer(gen.tokenizer, { skip_prompt: true, skip_special_tokens: true, callback_function: (t) => self.postMessage({ id, type: 'bout', t }) });
      /* (19 déc.) Qwen3 : la réflexion se coupe DANS LE GABARIT (enable_thinking), jamais par « /no_think » dans le message — mesuré :
         sans ça le modèle écrit son raisonnement EN ANGLAIS et SANS balise <think> (« Okay, the user says… »), donc rien ne le filtre
         et ce texte part dans sa bouche à la place de sa réponse. */
      let entree = e.data.msgs, gabarit = false;
      try { if (gen.tokenizer && typeof gen.tokenizer.apply_chat_template === 'function' && Array.isArray(entree)) {
        const t = gen.tokenizer.apply_chat_template(entree, { tokenize: false, add_generation_prompt: true, enable_thinking: false });
        if (t && typeof t === 'string') { entree = t; gabarit = true; } } } catch (_) {}
      const out = await gen(entree, { max_new_tokens: e.data.max || 220, do_sample: true, temperature: 0.8, top_p: 0.9, repetition_penalty: 1.1, streamer, stopping_criteria: stop });
      const g = out && out[0] && out[0].generated_text; let txt = Array.isArray(g) ? String((g[g.length - 1] || {}).content || '') : String(g || '');
      if (gabarit && typeof g === 'string') {   // en gabarit, la sortie contient aussi la consigne : on ne garde que ce qui suit la fin de la réflexion
        const i = txt.lastIndexOf('</think>');
        if (i >= 0) txt = txt.slice(i + 8);
        else { const der = Array.isArray(e.data.msgs) && e.data.msgs.length ? String((e.data.msgs[e.data.msgs.length - 1] || {}).content || '') : '';
          const j = der ? txt.lastIndexOf(der) : -1; if (j >= 0) txt = txt.slice(j + der.length).replace(/^\s*assistant\s*/i, ''); }
        txt = txt.trim(); }
      self.postMessage({ id, ok: true, text: txt });
    } else if (type === 'stop') { stop.interrupt(); }
  } catch (err) { self.postMessage({ id, ok: false, err: String((err && err.message) || err).slice(0, 300) }); }
};
