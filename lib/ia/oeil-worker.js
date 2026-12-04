/* Travailleur des YEUX d'Aiko : décrit une photo sur l'appareil (SmolVLM-256M, licence Apache-2.0), sans clé ni fournisseur.
   Sa description rejoint le message, et ses moteurs de texte (son propre moteur compris) répondent comme s'ils voyaient l'image.
   Modèle téléchargé une fois (≈ 180 Mo sur processeur, ≈ 190 Mo en WebGPU) puis gardé par le navigateur (Cache API). */
import { AutoProcessor, AutoModelForVision2Seq, RawImage, env } from './transformers.min.js';
let proc = null, model = null;
self.onmessage = async (e) => {
  const { id, type } = e.data || {};
  try {
    if (type === 'init') {
      const c = e.data.cfg || {}, mid = c.modele || 'HuggingFaceTB/SmolVLM-256M-Instruct';
      env.allowRemoteModels = c.distant !== false; env.allowLocalModels = !!c.local; if (c.local) env.localModelPath = c.local;
      env.backends.onnx.wasm.wasmPaths = c.wasmPaths || new URL('./', import.meta.url).href; env.backends.onnx.wasm.numThreads = 1;
      let dernier = 0; const progress_callback = (p) => { const now = Date.now(); if (p && p.status === 'progress' && now - dernier < 700) return; dernier = now; self.postMessage({ type: 'progres', p: { status: p.status, file: p.file, progress: p.progress } }); };
      proc = await AutoProcessor.from_pretrained(mid, { progress_callback });
      const essais = (c.device === 'webgpu' ? [['webgpu', { embed_tokens: 'fp16', vision_encoder: 'q4', decoder_model_merged: 'q4' }]] : []).concat([['wasm', { embed_tokens: 'q8', vision_encoder: 'q4', decoder_model_merged: 'q4' }]]);
      let derr = null;
      for (const [device, dtype] of essais) { try { model = await AutoModelForVision2Seq.from_pretrained(mid, { device, dtype, progress_callback }); break; } catch (err) { derr = err; model = null; } }
      if (!model) throw derr || new Error('les yeux n\'ont pas pu se charger');
      self.postMessage({ id, ok: true });
    } else if (type === 'voir') {
      if (!model) throw new Error('pas initialisé');
      const image = await RawImage.fromBlob(e.data.blob);
      const messages = [{ role: 'user', content: [{ type: 'image' }, { type: 'text', text: e.data.question || 'Describe this image in detail: people, their clothes, pose and expression, objects, place, colors, any text.' }] }];
      const texte = proc.apply_chat_template(messages, { add_generation_prompt: true });
      const inputs = await proc(texte, [image], { do_image_splitting: false });
      const out = await model.generate({ ...inputs, max_new_tokens: e.data.max || 220, do_sample: false, repetition_penalty: 1.1 });
      const dec = proc.batch_decode(out.slice(null, [inputs.input_ids.dims.at(-1), null]), { skip_special_tokens: true });
      self.postMessage({ id, ok: true, text: String(dec[0] || '').trim() });
    }
  } catch (err) { self.postMessage({ id, ok: false, err: String((err && err.message) || err).slice(0, 300) }); }
};
