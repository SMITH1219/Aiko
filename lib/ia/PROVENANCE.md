# Mémoire profonde d'Aiko — bibliothèques hébergées avec elle

Copiées telles quelles depuis le registre npm (aucune modification), pour ne dépendre d'aucun CDN :

| Fichier | Paquet npm | Version | Licence déclarée |
|---|---|---|---|
| `transformers.min.js` (version autonome) | `@huggingface/transformers` | 4.3.2 | Apache-2.0 (texte : `LICENSE-transformers.txt`) |
| `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm`, `ort-wasm-simd-threaded.asyncify.mjs`, `ort-wasm-simd-threaded.asyncify.wasm` (moteur WebGPU) | `onnxruntime-web` | 1.31.0-dev.20260914-8d85527a0 | MIT (déclarée dans son `package.json`) |

Modèle : `Xenova/multilingual-e5-small` (dérivé de `intfloat/multilingual-e5-small`, licence MIT), téléchargé
une seule fois depuis Hugging Face sur l'appareil de la personne, puis gardé par le navigateur (Cache API).

Son propre moteur (`cerveau-worker.js`) : `onnx-community/Qwen3-0.6B-ONNX` ou `onnx-community/Qwen3-1.7B-ONNX` (dérivés de `Qwen/Qwen3-0.6B` / `Qwen/Qwen3-1.7B`, licence Apache-2.0), téléchargés une seule fois depuis Hugging Face sur l'appareil, puis gardés par le navigateur (Cache API).
Son oreille (`oreille-worker.js`) : `onnx-community/whisper-base` (dérivé de `openai/whisper-base`, licence Apache-2.0), int8, téléchargé une seule fois sur l'appareil.
Ses yeux (`oeil-worker.js`) : `HuggingFaceTB/SmolVLM-256M-Instruct` (licence Apache-2.0), téléchargé une seule fois sur l'appareil.
Sa voix (`voix-worker.js`) : paquet npm `@diffusionstudio/vits-web` (licence MIT, avec `onnxruntime-web` 1.18.0, MIT) assemblé en un seul fichier par esbuild, sans modification ; il charge le moteur ONNX depuis cdnjs, le phonémiseur depuis jsDelivr et la voix `fr_FR-siwis-medium` (Piper, CC BY 4.0, base SIWIS) depuis Hugging Face, une seule fois.
