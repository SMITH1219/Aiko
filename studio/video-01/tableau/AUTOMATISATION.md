# Chaîne de fabrication automatique (format tableau blanc)

Une vidéo = un dossier `items/` avec, par sujet, un texte (`N-nom.txt`, une phrase par ligne) et un plan d'images
(`N-nom.plan`, une ligne par phrase). Tout le reste est calculé.

| Étape | Outil | Automatique ? |
|---|---|---|
| 1. Choisir les sujets, réunir les faits et leurs sources (`faits.json`) | recherche web | à faire par le cerveau d'Aiko, contrôlé par une personne |
| 2. Écrire les textes | cerveau d'Aiko | oui, puis contrôle par `recette/verifier_recit.py` jusqu'à « TOUT PASSE » |
| 3. Écrire les plans d'images (choisir un dessin et un mot-clé par phrase) | cerveau d'Aiko, avec la liste des dessins de `icones.py` | oui ; le moteur refuse un dessin inconnu ou un plan qui n'a pas une ligne par phrase |
| 4. Voix | Kokoro (libre) | oui |
| 5. Mise en page, animation, bruitages, musique, chapitres, sous-titres | `moteur.py` | oui, sans aucune position écrite à la main |
| 6. Rendu | HyperFrames | oui |
| 7. Description avec sources et mention de la voix de synthèse | script | oui |
| 8. Mise en ligne | à la main pendant le pilote | non |

Le 23 déc. 2026, les étapes 1 à 3 ont été faites par Claude ; les étapes 4 à 7 ont tourné sans intervention.
Pour éviter les problèmes : chaque fait a ses sources, la description les liste, la voix de synthèse est déclarée,
les dessins et la musique sont fabriqués ici (rien de repris).
