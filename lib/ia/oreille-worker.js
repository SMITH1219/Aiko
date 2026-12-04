/* Travailleur de l'OREILLE d'Aiko : transcrit la voix sur l'appareil (Whisper base multilingue, ≈ 77 Mo en int8), sans clé ni serveur,
   là où le navigateur n'a pas de reconnaissance vocale (appli Android, cadre de l'artefact). Modèle téléchargé une fois puis gardé (Cache API). */
import { pipeline, env } from './transformers.min.js';
let asr = null;
self.onmessage = async (e) => {
  const { id, type } = e.data || {};
  try {
    if (type === 'init') {
      const c = e.data.cfg || {};
      env.allowRemoteModels = c.distant !== false; env.allowLocalModels = !!c.local; if (c.local) env.localModelPath = c.local;
      env.backends.onnx.wasm.wasmPaths = c.wasmPaths || new URL('./', import.meta.url).href; env.backends.onnx.wasm.numThreads = 1;
      let dernier = 0;
      asr = await pipeline('automatic-speech-recognition', c.modele || 'onnx-community/whisper-base', { device: 'wasm', dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' },
        progress_callback: (p) => { const now = Date.now(); if (p && p.status === 'progress' && now - dernier < 700) return; dernier = now; self.postMessage({ type: 'progres', p: { status: p.status, file: p.file, progress: p.progress } }); } });
      self.postMessage({ id, ok: true });
    } else if (type === 'ecouter') {
      if (!asr) throw new Error('pas initialisé');
      const out = await asr(e.data.pcm, { language: e.data.langue || 'french', task: 'transcribe', chunk_length_s: 30, stride_length_s: 5 });
      self.postMessage({ id, ok: true, text: String((out && out.text) || '').trim() });
    }
  } catch (err) { self.postMessage({ id, ok: false, err: String((err && err.message) || err).slice(0, 300) }); }
};
