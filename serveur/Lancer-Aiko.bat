@echo off
setlocal EnableExtensions EnableDelayedExpansion
chcp 65001 >nul
cd /d "%~dp0"

rem --- Une fois tout installe, on relance en fenetre reduite : effet "application" ---
if not defined AIKO_MIN (
  if exist ".venv\Scripts\python.exe" if exist ".venv\.deps_ok2" if exist "cle.txt" if exist "token.txt" (
    set "AIKO_MIN=1"
    start "Aiko" /min cmd /c "%~f0"
    exit /b
  )
)

if not exist "main.py" (
  echo [ERREUR] main.py introuvable dans %CD%
  pause
  exit /b 1
)

where python >nul 2>nul
if errorlevel 1 goto :no_python
python -c "import sys; sys.exit(0 if sys.version_info>=(3,9) else 1)" >nul 2>nul
if errorlevel 1 goto :no_python

if exist ".venv\Scripts\python.exe" goto :venv_ok
echo Premiere installation d'Aiko...
python -m venv .venv
if errorlevel 1 (
  echo [ERREUR] Creation de l'environnement impossible.
  pause
  exit /b 1
)
:venv_ok
call ".venv\Scripts\activate.bat"

if exist ".venv\.deps_ok2" goto :deps_ok
echo Installation des composants (une seule fois, quelques minutes)...
python -m pip install -q --disable-pip-version-check fastapi uvicorn edge-tts httpx segno
if errorlevel 1 (
  echo [ERREUR] L'installation a echoue : verifie ta connexion internet puis relance.
  pause
  exit /b 1
)
>".venv\.deps_ok2" echo ok
:deps_ok

if exist "cle.txt" goto :have_key
echo.
echo Aiko a besoin d'un cerveau. Cree une cle gratuite sur https://openrouter.ai/keys
echo puis colle-la ici (clic droit pour coller) et appuie sur Entree.
set "K="
set /p "K=Cle : "
if not defined K (
  echo [ERREUR] Aucune cle saisie.
  pause
  exit /b 1
)
>"cle.txt" <nul set /p "=%K%"
:have_key
set "AIKO_LLM_KEY="
set /p AIKO_LLM_KEY=<"cle.txt"
if not defined AIKO_LLM_KEY (
  echo [ERREUR] cle.txt est vide : supprime ce fichier puis relance.
  pause
  exit /b 1
)
if not exist "token.txt" python -c "import secrets;print(secrets.token_urlsafe(12))" >"token.txt"
set /p AIKO_TOKEN=<"token.txt"
set "AIKO_LLM_URL=https://openrouter.ai/api/v1"
set "AIKO_LLM_MODEL=mistralai/mistral-small-3.2-24b-instruct"

rem --- Creer l'icone "Aiko" sur le bureau (une seule fois) ---
if not exist "%USERPROFILE%\Desktop\Aiko.lnk" (
  powershell -NoProfile -Command "$w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut([Environment]::GetFolderPath('Desktop')+'\Aiko.lnk'); $s.TargetPath='%~f0'; $s.WorkingDirectory='%~dp0'; $s.WindowStyle=7; $s.Description='Lancer Aiko'; $s.Save()" >nul 2>nul
)

rem --- Trouver l'adresse du PC sur le reseau local (pour le telephone) ---
set "IP="
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do if not defined IP set "IP=%%a"
if defined IP set "IP=!IP: =!"

echo.
echo  Aiko demarre... la fenetre va s'ouvrir toute seule.
echo  (laisse cette petite fenetre ouverte en fond ; tu peux la reduire)
echo.
echo  SUR CE PC : dans le navigateur, clique sur "Installer Aiko" (icone a droite
echo  de la barre d'adresse) -^> Aiko devient une appli avec son icone.
echo.
if defined IP (
  echo  SUR TON TELEPHONE ^(meme Wi-Fi que ce PC^) : ouvre cette adresse dans
  echo  le navigateur, puis "Ajouter a l'ecran d'accueil" :
  echo.
  echo        http://!IP!:8000/?token=!AIKO_TOKEN!
  echo.
)
start "" /b cmd /c "timeout /t 4 >nul & start http://localhost:8000/?token=!AIKO_TOKEN!"
echo  Si Windows demande d'autoriser le reseau, clique sur Autoriser
echo  (sinon ton telephone ne pourra pas se connecter).
python -m uvicorn main:app --host 0.0.0.0 --port 8000
exit /b

:no_python
echo Python 3.9 ou plus n'est pas installe (ou il pointe vers le Microsoft Store).
echo Une page va s'ouvrir : installe Python en cochant "Add python.exe to PATH",
echo puis relance Aiko.
start https://www.python.org/downloads/
pause
exit /b 1
