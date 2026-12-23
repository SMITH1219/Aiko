# Fabrication automatique d'une vidéo (marche à suivre)

Cette page est lue par la session automatique hebdomadaire. Elle suffit pour fabriquer une vidéo de bout en bout.

## Règles qui ne se discutent pas
- On copie uniquement ce qui marche : le format décrit dans `recette/FORMAT-TABLEAU-BLANC.md` (liste de 6 sujets, 8 à 9 minutes, fond blanc, bonshommes au trait, un élément toutes les 2 à 5 secondes, ni introduction ni appel à s'abonner). Un ajout n'est permis que s'il est utile et évite un problème.
- Chaque fait a au moins une source lue pendant la session, deux pour les faits centraux. Un fait sans source ne va pas dans le texte. Donner l'explication des sceptiques à côté du récit des témoins.
- Dessins, musique et bruitages viennent du moteur. Aucune image, aucun texte, aucun son repris d'une autre chaîne.
- Aucune dépense. Rien n'est publié : la mise en ligne est faite par Aman.
- Répondre à Aman en français, court, le résultat d'abord, avec la liste de `PLAN.md` à jour.

## Les étapes
1. Prendre le premier sujet non fait de `PLAN.md` (file des vidéos). Créer `videos/NNN-nom/`.
2. Recherche : pour chacun des 6 sujets, réunir les faits et leurs sources dans `videos/NNN-nom/faits.json`
   (`[{"sujet": "1", "fait": "...", "sources": ["url", "url"]}]`).
3. Écrire `items/N-nom.txt` : une phrase par ligne, 195 à 215 mots par sujet, la première ligne donne la date et le lieu.
4. Écrire `items/N-nom.plan` : première ligne `TITRE: titre court`, puis une ligne par phrase (syntaxe en tête de `moteur/moteur.py`,
   dessins disponibles dans `moteur/icones.py`, une ou deux scènes `S:` par sujet aux moments forts). S'il manque un dessin, l'ajouter dans `icones.py`.
5. Lancer `python3 studio/moteur/fabriquer.py studio/videos/NNN-nom`. La commande contrôle tout, puis fabrique la voix, l'image, le son,
   les chapitres, les sous-titres, le rendu et la description. Elle s'arrête au premier contrôle qui échoue : corriger et relancer.
   Prérequis : `pip install --break-system-packages kokoro-onnx soundfile numpy opencv-python-headless`, Node avec `npx`, ffmpeg. Le rendu complet prend environ 20 minutes : le lancer en arrière-plan et attendre.
6. Regarder au moins 18 images réparties sur la vidéo (ffmpeg) et corriger ce qui se chevauche ou manque.
7. Écrire `titres.txt` : trois titres calqués sur les formes des vidéos modèles.
8. Enregistrer dans le dépôt (sans la vidéo ni les voix), cocher la vidéo dans `PLAN.md`, envoyer à Aman la vidéo, la description et les titres.

## État au 23 déc. 2026
- Étapes 5 à 8 : automatiques, essayées de bout en bout (vidéo 001).
- Étapes 1 à 4 : faites par Claude dans la session. Le rédacteur `moteur/ecrire.py` (pour un autre cerveau) est prêt mais n'a jamais tourné en vrai :
  le moteur gratuit sans clé a refusé, et GitHub Models a été arrêté le 30 juillet 2026.
- Pièces d'archives : Wikimedia a refusé les téléchargements depuis ce poste (trop de demandes). Ne pas contourner.

## Angles morts relevés le 23 déc. 2026 (contrôle de A à Z)
- Règle YouTube « contenu inauthentique » (aide YouTube, page 1311392 ; précisée en juillet 2026) : pas de monétisation pour le contenu produit en série sur gabarit, peu varié. Parade : chaque vidéo a ses recherches, ses sources, ses dessins propres et l'explication des sceptiques ; un style reconnaissable ; pas de lecture de Wikipédia.
- Niveau sonore : la 001 sortait à -21,2 LUFS. Corrigé dans fabriquer.py (étape 4b, -14 LUFS) ; la 002 mesure -14,7.
- Vignette : absente. Ajoutée (moteur/vignette.py, fichier vignette.txt par vidéo).
- Identité visuelle : écriture manuscrite Kalam (licence OFL), fond papier, trait qui bouge. Appliquée à la vidéo 002 entière (rendu 18 min 21). Reste : scènes composées trop petites, baleine qui ressemble à un poisson, un mot collé à une étiquette vers 1:00 (tailles corrigées dans le moteur pour la suite).
- Voix : Kokoro (Apache 2.0), voix am_michael ; validée par Aman le 23 déc. 2026 (« la voix actuelle est bien, on continue ») ; jamais écoutée par Claude.
- Faits à source unique : 7 sur 15 dans la 002.
- Mise en ligne : manuelle. Tâche hebdomadaire : pas créée (accord attendu). Écriture automatique sans Claude : aucun moteur gratuit disponible.
- Aucune mesure d'audience tant que rien n'est en ligne.

## Contrôle avant rendu (ajouté le 23 déc. 2026)
`moteur/controle_pages.py` photographie la fin de chaque page (HyperFrames snapshot) et lit la boîte de chaque élément : chevauchement, sortie d'image, élément sur le titre. Environ 1 minute pour 46 pages, contre 18 minutes de rendu pour découvrir un défaut à l'œil. La commande unique le lance à l'étape 3b et ne rend rien tant qu'une page a un défaut. Le rendu est aussi détaché de son lanceur (il tombait quand le lanceur se fermait) et réessayé une fois, journal dans sortie/rendu.log.

## Ajouts du 23 déc. 2026 (soir)
- Vignettes : fond de couleur vive, un seul grand dessin dans un rond blanc, mascotte choquée, trois mots dont le dernier en rouge, flèche rouge (moteur/vignette.py).
- Sujet d'actualité : au début de chaque session hebdomadaire, avant de choisir le sujet de la file, regarder ce qui monte dans le genre (vidIQ : vidéos qui percent sur 7 jours, 5 crédits) et avancer le sujet de la file qui s'en rapproche le plus.
- Monétisation (aide YouTube 72851 et 13429240) : 500 abonnés + 3 vidéos publiques en 90 jours + 3 000 heures vues en 12 mois ouvrent les dons, abonnements payants et la boutique ; 1 000 abonnés + 4 000 heures ouvrent la part des revenus publicitaires. Les heures comptent : viser des vidéos plus longues (modèle : environ 20 min).
- Chaîne reliée à vidIQ : 3 envois gratuits par jour.
