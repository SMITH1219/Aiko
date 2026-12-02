#!/bin/bash
cd "$(dirname "$0")"
[ -f main.py ] || { echo "[ERREUR] main.py introuvable dans $(pwd)"; read -r -p "Entree pour fermer"; exit 1; }
command -v python3 >/dev/null && python3 -c "import sys; sys.exit(0 if sys.version_info>=(3,9) else 1)" || { echo "Python 3.9 ou plus requis. Installe-le depuis python.org puis relance."; open https://www.python.org/downloads/ 2>/dev/null; read -r -p "Entree pour fermer"; exit 1; }
[ -x .venv/bin/python ] || python3 -m venv .venv || { echo "[ERREUR] Creation de l'environnement impossible."; read -r -p "Entree pour fermer"; exit 1; }
. .venv/bin/activate
if [ ! -f .venv/.deps_ok ]; then
  echo "Installation (une seule fois, quelques minutes)..."
  pip install -q --disable-pip-version-check fastapi uvicorn edge-tts httpx segno || { echo "[ERREUR] L'installation a echoue : verifie ta connexion internet puis relance."; read -r -p "Entree pour fermer"; exit 1; }
  echo ok > .venv/.deps_ok
fi
if [ ! -s cle.txt ]; then
  echo; echo "Aiko a besoin d'un cerveau. Cree une cle gratuite sur https://openrouter.ai/keys puis colle-la ici."
  read -r -p "Cle : " K
  [ -n "$K" ] || { echo "[ERREUR] Aucune cle saisie."; read -r -p "Entree pour fermer"; exit 1; }
  printf '%s' "$K" > cle.txt
fi
export AIKO_LLM_KEY="$(head -n1 cle.txt)"
[ -s token.txt ] || python -c "import secrets;print(secrets.token_urlsafe(12))" > token.txt
export AIKO_TOKEN="$(head -n1 token.txt)"
export AIKO_LLM_URL=https://openrouter.ai/api/v1
export AIKO_LLM_MODEL=mistralai/mistral-small-3.2-24b-instruct
echo; echo "Aiko demarre sur http://localhost:8000 (laisse cette fenetre ouverte)"
( sleep 4; open "http://localhost:8000/?token=$AIKO_TOKEN" 2>/dev/null || xdg-open "http://localhost:8000/?token=$AIKO_TOKEN" 2>/dev/null ) &
python -m uvicorn main:app --host 0.0.0.0 --port 8000
