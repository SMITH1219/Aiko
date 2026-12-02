# Aiko en app sur ton téléphone (avec son propre cerveau)

Dossier sur ton ordinateur ou ton serveur :
  backend/main.py  run.sh  setup.sh  requirements.txt
  static/ : index.html, model.json, clips.json, aiko-3d.js, lib/ (les fichiers d'Aiko)
           + manifest.webmanifest, sw.js, icon-192.png, icon-512.png (l'app)

1. `pip install -r requirements.txt`, puis `bash setup.sh` : choisis Ollama (gratuit, sur ton PC), OpenRouter ou Mistral (clé API).
2. Dans .env, mets `AIKO_TUNNEL=1` (installe cloudflared une fois), puis `./run.sh`.
3. run.sh affiche une adresse https…/?token=… : ouvre-la sur ton téléphone,
   puis menu du navigateur > « Ajouter à l'écran d'accueil ». Aiko s'ouvre en plein écran comme une app.
Le jeton protège ton cerveau : ne partage pas cette adresse.
