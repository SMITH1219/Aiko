---
name: recit-vrai-youtube
description: Recette pour écrire, contrôler et monter une vidéo longue de récit vrai (ovni, paranormal, mystère) pour YouTube, tirée de vidéos qui marchent. À utiliser pour toute vidéo de la chaîne d'Aiko.
---

# Recette du récit vrai

Tirée de trois vidéos lues en entier le 23 décembre 2026. Chaque règle cite la vidéo et la minute où on la voit.

- **L** = Lighthouse Mysteries, « The 1955 Kentucky Alien Encounter », 28 min 36, 490 000 vues, 4 028 mots.
- **R** = rook, « I Went Down Skinwalker Ranch's Darkest Rabbit Hole », 39 min 06, 592 000 vues, 6 382 mots.
- **P** = Paintify, « Every Unexplored Place on Earth », 11 min 54, 1,6 million de vues, 2 063 mots. Sert de modèle pour la forme seulement : son texte affirme des choses invérifiables (chutes d'eau qui remontent, signaux radio réguliers). Ne jamais copier son fond.

Limite : seul le texte a été lu. L'image des vidéos modèles n'a pas été regardée.

## 1. Avant d'écrire

1. Une seule affaire par vidéo, avec une date, un lieu et des témoins nommés (L, tout du long).
2. Dresser la fiche de faits : chaque fait, sa date, au moins deux sources indépendantes pour les faits centraux. Un fait sans source ne va pas dans le récit.
3. Chercher un accroche-actualité s'il existe : un document rendu public, un anniversaire, une nouvelle pièce (R 0:00 ouvre sur un rapport déclassifié le mois précédent).
4. Lister les explications ordinaires de l'affaire et, pour chacune, ce qu'elle explique et ce qu'elle n'explique pas (L 21:35 à 27:14).

## 2. L'ouverture (les 45 à 100 premières secondes)

1. Entrer dans la scène au moment le plus fort, avec des détails que l'on voit : l'heure, le lieu, qui tient quoi (L 0:00).
2. Aucune salutation, aucune présentation de la chaîne, aucun appel à s'abonner (L et R, de 0:00 à la fin : zéro).
3. Résumer en quelques phrases ce qui a suivi et ce que l'enquête n'a pas trouvé, puis laisser une question ouverte (L 0:45 à 1:36).
4. Donner la date exacte, le lieu et les noms seulement après la scène d'ouverture (L 1:36).
5. Une phrase de signature courte est permise, une seule (R 0:40 ; L 28:20 à la fin).
6. Promettre un élément gardé pour plus tard, et tenir la promesse (R 0:46 « on y viendra », tenue à 36:06).

## 3. Le corps du récit

1. Débit : 141 mots par minute (L) à 163 (R). Viser 140 à 165.
2. Phrases courtes : 11 mots en moyenne chez L, 15 chez R ; un tiers des phrases a 8 mots ou moins.
3. Suivre l'ordre du temps. Finir chaque passage sur une phrase très courte qui relance (L 3:11, 7:13).
4. Dire qui dit quoi, à chaque fois : « selon la famille », « d'après les témoins », « ce détail vient d'un témoignage » (L 5:31). Mesuré chez L : 17,6 marques de prudence pour 1 000 mots.
5. Dire ce qui n'a pas été trouvé : pas de trace, pas de sang, pas de pièce (L 5:31, 15:17).
6. Expliquer pourquoi le décor compte pour ce que les gens ont pu voir (L 2:24).
7. Marquer les tournants : le moment où l'affaire cesse d'être le récit d'un seul homme (L 6:22).
8. Être juste envers les sceptiques : leur meilleur argument est donné tel quel (R 1:32).
9. Chiffres, noms et dates exacts partout : surfaces, distances, calibres, années (R 0:46 à 4:36).
10. Découper en chapitres titrés, un par époque ou par étape : 7 chapitres en 39 minutes chez R, 8 en 12 minutes chez P.
11. Distinguer la réponse de la police d'une confirmation : venir sur place prouve que le signalement a été fait, pas que la chose existe (L 13:44).
12. Corriger une idée reçue quand les pièces le permettent (L 18:26 : les témoins n'ont jamais dit « vert »).
13. Respect des personnes : ni moquerie ni sacralisation des témoins (L 20:01).

## 4. La fin

1. Consacrer environ un cinquième de la vidéo aux explications, une par une : ce qu'elle explique, puis ses limites (L 21:35 à 27:14).
2. Dire l'état réel du dossier officiel, y compris ce qui n'a jamais été enquêté (L 20:48 à 21:35).
3. Garder l'hypothèse la plus étrange pour la toute fin, en trois ou quatre phrases (L 27:14 à 28:10).
4. Finir par une question au public ou une image qui reprend l'ouverture (L 28:10 ; R 38:42).

## 5. Le titre

- Forme L : l'année, le lieu, la chose. « The 1955 Kentucky Alien Encounter ».
- Forme R : la première personne et l'enquête. « I Investigated Yellowstone's Darkest Cases ».
- Avertissement mesuré sur 750 chaînes : ces formes sont aussi fréquentes chez les chaînes qui échouent. Le titre ne suffit pas.

## 6. L'image et le son

1. Jamais de diaporama : YouTube cite les diaporamas d'images parmi les contenus non monétisables. Chaque plan bouge.
2. Monter avec HyperFrames (HTML vers vidéo, licence Apache 2.0) : un plan par paragraphe, calé sur la durée réelle de la voix.
3. Voix Kokoro (licence Apache 2.0), vitesse 0,92.
4. Dessins originaux uniquement. Aucune image prise aux chaînes modèles.

## 7. La boucle de contrôle

Après chaque écriture, lancer `studio/recette/verifier_recit.py script.txt --minutes N --faits faits.json`, corriger ce qui échoue, relancer jusqu'à « TOUT PASSE ». Ne rendre le travail qu'après.

Le vérificateur contrôle : le débit, la longueur des phrases, la part de phrases courtes, les marques de prudence (8 pour 1 000 mots au moins), la place du doute (6 pour 1 000 mots au moins), une année dans les 300 premiers mots, l'absence de salutation et d'appel à s'abonner, l'absence de formule sensationnelle sans source, et une source pour chaque fait.

Calage : le récit L passe tous les contrôles. Le récit R échoue sur la prudence (5,8) et le doute (2,7) : ces deux seuils sont une exigence de vérité de la chaîne d'Aiko, pas une condition de succès. Le récit P est rejeté pour formules sans source, comme voulu.

Ce que le vérificateur ne voit pas : si un fait est vrai, si le récit est prenant, si l'image est belle. Ces trois points restent à juger par une personne.

## Ce qui accroche et retient (recherche du 23 déc. 2026)
Sources : aide YouTube 9314415 (moments clés de rétention), 12942217 (onglet Contenu), 7628154 (impressions et taux de clics) ; transcription vidIQ de « Truly EVIL Human Experiments That Actually Happened » de Chat History (10,4 M de vues, 17 min 17).
1. Les 30 premières secondes décident : YouTube mesure la part du public encore là à 30 s ; une vidéo qui en garde 50 % ou plus est citée comme repère. Le début doit tenir la promesse du titre et de la vignette.
2. Le titre et la vignette décident du clic : la moitié des chaînes et vidéos ont un taux de clics entre 2 % et 10 %. À lire seulement après assez d'impressions.
3. Le meilleur d'abord : YouTube conseille d'avancer le contenu fort, car le public diminue au fil de la vidéo.
4. Modèle mesuré (Chat History) : 2 737 mots en 17 min 17 (158 mots/min, le nôtre 153) ; le premier sujet commence à 0:00 sans introduction ; ton de conversation avec des apartés drôles dans presque chaque passage ; dernière phrase qui envoie vers une autre vidéo.
Règles ajoutées pour les prochaines vidéos :
- sujet le plus fort en premier ; les 30 premières secondes livrent déjà un fait étonnant ;
- un aparté de ton (une remarque, une comparaison de tous les jours) par sujet, sans inventer de fait ;
- dernière phrase : renvoi vers une autre vidéo de la chaîne ;
- titres au superlatif en liste (formes de Chat History) ;
- après chaque mise en ligne, relever à 7 jours : part du public à 30 s, taux de clics, durée moyenne vue ; corriger la recette avec ces trois chiffres.

## Signature et mot de soutien (demandés le 23 déc. 2026)
- Ouverture : 2,6 secondes, la même à chaque vidéo (mascotte qui saute, trois notes montantes, « strange cases, explained. »). Faite par le moteur, rien à écrire.
- Fin : une phrase de soutien sobre avant le renvoi vers une autre vidéo (« If you enjoyed this one, subscribing really helps this small channel. Thank you for watching. »). Jamais au début, jamais d'injonction.

## Esprit de communauté (demandé le 23 déc. 2026)
- Dans la vidéo : avant le mot de soutien, une question ouverte au public sur le sujet (« Which of these six do you believe? Tell me below. »). Une seule, jamais d'injonction.
- Dans la description : la même question en première ligne, puis les chapitres et les sources.
- Après la mise en ligne : lire les commentaires à 7 jours ; les sujets demandés par le public passent en tête de la file.
- Public du monde entier : anglais simple, phrases courtes, unités en double quand c'est utile ; pistes audio en d'autres langues seulement quand YouTube ouvre la fonction à la chaîne (aide YouTube 13338784 : réservée pour l'instant à une partie des chaînes ayant les fonctions avancées).
- Voix : ElevenLabs gratuit interdit tout usage commercial (aide ElevenLabs) ; la voix reste Kokoro tant qu'aucune dépense n'est décidée.

## Style choisi le 23 déc. 2026 : dessin animé + dossier d'enquête
- Choix d'Aman : scènes de dessin animé pour le récit, pièces du dossier (fond sombre, photos, tampons) pour les preuves.
- Dans un plan, « @nom » en tête de ligne pose un décor (ranch_jour, ranch_nuit, dossier ; « @blanc » revient au tableau blanc). Personnages à visage : fermier, fermiere, riche, savant, sceptique, policier, fille, homme (+ _peur).
- Animation : le trait se dessine, la caméra avance, les pages glissent, la mascotte saute.
- Ce que montrent les vignettes des vidéos qui marchent (vues le 23 déc.) : Chat History (10,4 M de vues) = personnages dessinés à la main aux visages très exagérés, fond blanc, texte énorme, étiquette « NO AI » ; ZiggyBTW (1,1 M de vues en 4 jours, 3 800 abonnés) = une seule image sombre et inquiétante, un mot en rouge ; Professor Relic = grille de huit vignettes illustrées.
- À faire : personnages plus grands et plus expressifs, un décor par sujet, scènes animées (personnages qui bougent).

## Donner envie de rester et de revenir (recherche du 23 déc. 2026)
Sources : aide YouTube 9314415 (moments clés de la rétention), aide YouTube 13615784 (spectateurs nouveaux, occasionnels, réguliers), document interne de MrBeast (fuite de 2024, authenticité non confirmée par lui), analyses de la technique des « boucles ouvertes ».
1. Les 30 premières secondes tiennent la promesse du titre et de la vignette, et annoncent le meilleur moment à venir (« the last one has never been explained »).
2. Une relance toutes les 3 minutes environ : un fait nouveau qui change l'histoire, pas une répétition.
3. Ne jamais fermer une histoire sans en ouvrir une autre : la dernière phrase d'un sujet annonce le suivant.
4. Montrer plutôt qu'annoncer : après l'ouverture, on est dans l'histoire, plus dans la promesse.
5. Garder le sujet le plus fort pour la fin, et le dire dès le début.
6. Pour faire revenir : même format, même voix, mêmes rendez-vous ; séries sur les sujets qui ont déjà marché ; répondre aux commentaires.
7. Mesure : part du public à 30 s, creux et pics de la courbe, spectateurs réguliers (YouTube Studio).
Défaut constaté sur la 003 : elle commence par « 1994. Utah. » sans promesse d'ensemble, et chaque sujet se referme complètement (« The proof is still missing. ») sans annoncer le suivant : cinq occasions de partir.

## Son agréable sur la durée (remarque d'Aman du 24 déc. 2026)
- Constat : l'ancien son rejouait le même « pop » 221 fois en 9 min 34 (un toutes les 2,6 s) et la même boucle de 4 accords avec la même batterie du début à la fin.
- Règles lues (Descript, guides de mixage) : la voix d'abord, les bruitages en dernier et en petit nombre ; une boucle unique fatigue, changer la musique marque un changement de récit ; musique 18 à 24 dB sous la voix pour une narration.
- Dans le moteur : un bruitage seulement s'il n'y a rien eu depuis 3,5 s, hauteur, timbre et force tirés au sort ; une ambiance par sujet (tonalité, tempo, motif), qui évolue dans le sujet (nappe seule, puis arpège, respirations) ; 4 s de calme entre deux sujets ; pas de batterie en continu ; musique réglée à 24 dB sous la voix par mesure.
- Limite : Claude n'entend pas le son ; le niveau et la variété sont mesurés, l'agrément se juge à l'oreille par Aman.

## Titres, durée, vignette : ce que font Good Enough, Chat History et Cipher (24 déc. 2026)
- Titre : un seul moule, « The + superlatif + nom au pluriel » (ou « The X That Changed Y » pour une histoire unique).
- Durée visée : 11 à 19 min.
- Vignette : fond blanc, titre en gros, la mascotte à gauche, une foule de visages exagérés.
- Détail et chiffres : etude/ce-qui-distingue-2026-12-24.md.

## Avant chaque vidéo : regarder ce qui marche déjà sur le sujet (ajouté le 24 déc. 2026)
- Un relevé vidIQ des vidéos les plus vues sur le sujet exact (5 crédits) AVANT d'écrire : titres, durées, vignettes, dates.
- Reprendre le mot commun aux titres gagnants (Miami : « Incident ») et le motif commun des vignettes (Miami : nuit, voitures de police, silhouette, « MIAMI MALL ALIEN »), avec nos propres dessins.
- Si le sujet connaît une nouvelle vague, la traiter dans la vidéo (ce qui circule maintenant, ce que ça vaut).
- Ouvrir sur l'image la plus forte du sujet, avec un personnage, jamais sur des fiches seules.
- Vignette : 5e ligne `nuit` dans vignette.txt = formule scène de nuit.
- Avant d'envoyer : regarder la planche de TOUTES les pages (sortie/controle-pages.jpg), pas un échantillon ; mesurer la crête du son (elle doit rester sous -1 dBFS ; un limiteur est maintenant dans la fabrication).
- `bulle` est une bulle de pensée avec une voiture retournée (vidéo 001) : pour une citation, utiliser `parole`.

## Style documentaire avec images (demandé le 25 déc. 2026 : « je veux des images », plus de bonshommes dessinés)
- Images réalistes fabriquées sur place, gratuitement : modèle libre LCM_Dreamshaper_v7 (licence MIT), 768×432, 5 pas, environ 75 s par image sur l'atelier (moteur/images/generer.py, une ligne par image : nom|graine|description).
- Sources d'archives joignables depuis l'atelier : NASA (images-api.nasa.gov), Bibliothèque du Congrès (loc.gov/pictures, fonds FSA), Archives nationales américaines. Wikimedia et Openverse répondent 429, Pexels et Pixabay 403 : ne pas contourner.
- Toute image fabriquée est une reconstitution : le dire dans la description, ne jamais la présenter comme une photo de l'événement.
- Le style « documentaire » du moteur (style.txt) sert d'habillage : bandes noires, textes en serif, grain.
- Mise à jour (25 déc.) : modèle retenu Realistic_Vision_V5.1 + LCM-LoRA (896×504, 7 pas, environ 40 s par image), 3 essais par plan, choix à l'œil sur planche, agrandissement Real-ESRGAN, profondeur Depth-Anything V2 Small pour le mouvement de caméra (moteur/documentaire/).
- « RECONSTRUCTION » affiché sur chaque image fabriquée de scène ; visages évités ; objets impossibles à générer (soucoupe, brûlure) ajoutés par retouche.
