# Relief d'Aiko (occlusion ambiante) — bibliothèque hébergée avec elle

`aiko-ao.js` : `EffectComposer`, `RenderPass`, `GTAOPass`, `OutputPass` du paquet npm `three` 0.160.1 (licence MIT),
assemblés en un seul fichier par esbuild, sans modification. Le module utilise le three.js déjà chargé par Aiko
(`globalThis.__AIKO_THREE`), pas une deuxième copie.
