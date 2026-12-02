# Mémoire profonde d'Aiko — bibliothèques hébergées avec elle

Copiées telles quelles depuis le registre npm (aucune modification), pour ne dépendre d'aucun CDN :

| Fichier | Paquet npm | Version | Licence déclarée |
|---|---|---|---|
| `transformers.min.js` (version autonome) | `@huggingface/transformers` | 4.3.2 | Apache-2.0 (texte : `LICENSE-transformers.txt`) |
| `ort-wasm-simd-threaded.mjs`, `ort-wasm-simd-threaded.wasm` | `onnxruntime-web` | 1.31.0-dev.20260914-8d85527a0 | MIT (déclarée dans son `package.json`) |

Modèle : `Xenova/multilingual-e5-small` (dérivé de `intfloat/multilingual-e5-small`, licence MIT), téléchargé
une seule fois depuis Hugging Face sur l'appareil de la personne, puis gardé par le navigateur (Cache API).
