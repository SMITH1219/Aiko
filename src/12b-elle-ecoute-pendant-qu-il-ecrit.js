/* ══ ELLE ÉCOUTE PENDANT QU'IL ÉCRIT (30 déc., « prends exemple sur Nora ») ══
   Nora (Nuance Labs, modèle Nuplex, nov. 2026) paraît humaine surtout parce qu'elle réagit PENDANT qu'on lui parle :
   hochements, expressions, regard, au lieu d'attendre immobile la fin du tour. Aiko avait déjà ce comportement, mais
   seulement en appel visio (src/12, VCOMP). Hors visio — l'usage de tous les jours, au clavier — elle ne bougeait pas
   tant que le message n'était pas envoyé.
   Ici, hors visio, pendant qu'il tape :
     · son regard se pose sur lui (saccades réduites, comme celle qui écoute) ;
     · à chaque pause de frappe (après 8 caractères au moins), un petit hochement, au plus toutes les 4 s (une pause = 1 s sans frappe) ;
     · son visage suit ce qu'il écrit : inquiet si les mots vont mal, souriant s'ils vont bien ; il revient à ce qu'il
       était si le texte est effacé ou abandonné.
   Rien n'est envoyé nulle part, aucun modèle. Interrupteur : localStorage aiko.ecouteFrappe = '0'. */
const ECOUTE = { ok: (() => { try { return localStorage.getItem('aiko.ecouteFrappe') !== '0'; } catch (_) { return true; } })(),
  der: 0, debut: 0, n: 0, bc: 0, nodT: -1, nodA: 0, t0: performance.now(), mienne: null, avant: null, pause: false };
window.__ecoute = { hochements: 0, expr: 0 };
function ecouteRendre() { try { if (ECOUTE.mienne && emotion === ECOUTE.mienne && ECOUTE.avant) setEmotion(ECOUTE.avant); } catch (_) {} ECOUTE.mienne = null; ECOUTE.avant = null; }
try { const I = document.querySelector('#chat-input'), F = document.querySelector('#chat-form');
  if (I && ECOUTE.ok) {
    I.addEventListener('input', () => { const t = Date.now(); if (!ECOUTE.der || t - ECOUTE.der > 4000) { ECOUTE.debut = t; ECOUTE.n = 0; } ECOUTE.der = t; ECOUTE.n++; ECOUTE.pause = false; if (!I.value.trim()) ecouteRendre(); });
    if (F) F.addEventListener('submit', () => { ECOUTE.der = 0; ECOUTE.mienne = null; ECOUTE.avant = null; });   // envoyé : sa réponse posera son visage
  } } catch (_) {}
function ecouteTick() {
  const now = performance.now(), dt = Math.min(0.1, (now - ECOUTE.t0) / 1000); ECOUTE.t0 = now;
  try {
    if (ECOUTE.ok && !VISIO.on) {
      const t = Date.now(), vt = window.__vt, vg = window.__vg, I = document.querySelector('#chat-input'), actif = ECOUTE.der && t - ECOUTE.der < 4000 && !mouthOn;
      if (actif && vg) vg.s += (0.45 - vg.s) * Math.min(1, dt * 3);
      if (actif && !ECOUTE.pause && t - ECOUTE.der > 1000 && ECOUTE.n >= 8 && t - ECOUTE.bc > 4000) {
        ECOUTE.pause = true; ECOUTE.bc = t; ECOUTE.nodT = 0; ECOUTE.nodA = 0.08 + Math.random() * 0.04; window.__ecoute.hochements++;
        const v = I ? I.value : '', neg = FIL_NEG.test(v) && !/pas (fatigu|mal\b|stress|triste)/i.test(v), pos = !neg && FIL_POS.test(v), e = neg ? 'sad' : pos ? 'happy' : null;
        if (e && emotion !== e) { if (!ECOUTE.mienne) ECOUTE.avant = emotion; ECOUTE.mienne = e; setEmotion(e); window.__ecoute.expr++; }
      }
      if (ECOUTE.nodT >= 0 && vt) { ECOUTE.nodT += dt; const d = 0.55; vt.p = ECOUTE.nodA * Math.sin(ECOUTE.nodT / d * Math.PI * 3) * Math.sin(Math.min(1, ECOUTE.nodT / d) * Math.PI); if (ECOUTE.nodT > d) { ECOUTE.nodT = -1; vt.p = 0; } }
      if (ECOUTE.der && t - ECOUTE.der > 8000 && ECOUTE.mienne) ecouteRendre();   // texte laissé en plan
    }
  } catch (_) {}
  requestAnimationFrame(ecouteTick);
}
if (ECOUTE.ok) requestAnimationFrame(ecouteTick);
