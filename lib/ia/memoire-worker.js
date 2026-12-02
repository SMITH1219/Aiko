/* Travailleur de la mémoire profonde d'Aiko : encode des phrases en vecteurs de sens (multilingual-e5-small, 384 dimensions),
   HORS du fil de rendu (l'avatar reste fluide). Bibliothèque et moteur WASM hébergés avec Aiko (aucun CDN) ; le modèle est
   téléchargé une seule fois puis gardé par le navigateur (Cache API) : ensuite, ça marche hors connexion. */
import { pipeline, env } from './transformers.min.js';   // version AUTONOME (moteur ONNX intégré) : la version « web » importe « onnxruntime-web/webgpu » par nom nu, impossible dans un Worker
let ext = null;
self.onmessage = async (e) => {
  const { id, type } = e.data || {};
  try {
    if (type === 'init') {
      const c = e.data.cfg || {};
      env.allowRemoteModels = c.distant !== false; env.allowLocalModels = !!c.local; if (c.local) env.localModelPath = c.local;
      env.backends.onnx.wasm.wasmPaths = c.wasmPaths || { mjs: new URL('./ort-wasm-simd-threaded.mjs', import.meta.url).href, wasm: new URL('./ort-wasm-simd-threaded.wasm', import.meta.url).href };
      env.backends.onnx.wasm.numThreads = 1;                                      // sans isolation cross-origin, pas de mémoire partagée : un seul fil
      let dernier = 0;
      ext = await pipeline('feature-extraction', c.modele || 'Xenova/multilingual-e5-small', { dtype: 'q8', device: 'wasm',
        progress_callback: (p) => { const now = Date.now(); if (p && p.status === 'progress' && now - dernier < 500) return; dernier = now; self.postMessage({ type: 'progres', p: { status: p.status, file: p.file, progress: p.progress } }); } });
      self.postMessage({ id, ok: true });
    } else if (type === 'encoder') {
      if (!ext) throw new Error('pas initialisé');
      const out = await ext(e.data.textes, { pooling: 'mean', normalize: true });
      self.postMessage({ id, ok: true, dims: out.dims, data: out.data }, [out.data.buffer]);
    }
  } catch (err) { self.postMessage({ id, ok: false, err: String((err && err.message) || err).slice(0, 300) }); }
};
