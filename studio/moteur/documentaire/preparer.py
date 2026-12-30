"""Images choisies -> agrandies (Real-ESRGAN, BSD) + carte de profondeur (Depth-Anything V2 Small, Apache 2.0).
usage : preparer.py <dossier>   lit choix.txt (nom graine) ; écrit net/<nom>.png et prof/<nom>.png"""
import sys, os, cv2, numpy as np, torch
from PIL import Image
D = sys.argv[1]; torch.set_num_threads(2); os.makedirs(D + "/net", exist_ok=True); os.makedirs(D + "/prof", exist_ok=True)
from spandrel import ModelLoader
up = ModelLoader().load_from_file(D + "/esrgan.pth").eval()
from transformers import pipeline
prof = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf", device="cpu")
for l in open(D + "/choix.txt"):
    n, g = l.split(); src = f"{D}/brut/{n}_{g}.png"; o = f"{D}/net/{n}.png"
    if os.path.exists(o) and os.path.getmtime(o) > os.path.getmtime(src) and open(o + ".g").read() == g: continue
    im = Image.open(src).convert("RGB"); a = torch.from_numpy(np.asarray(im).copy()).permute(2, 0, 1)[None].float() / 255
    with torch.no_grad(): b = up(a)[0].clamp(0, 1).permute(1, 2, 0).numpy()
    b = cv2.resize((b * 255).astype(np.uint8), (2240, 1260), interpolation=cv2.INTER_AREA); Image.fromarray(b).save(o); open(o + ".g", "w").write(g)
    d = np.asarray(prof(im)["depth"], dtype=np.float32); d = (d - d.min()) / (d.max() - d.min() + 1e-6)
    d = cv2.resize(d, (2240, 1260), interpolation=cv2.INTER_CUBIC); d = cv2.dilate(d, np.ones((9, 9))); d = cv2.GaussianBlur(d, (0, 0), 9)
    cv2.imwrite(f"{D}/prof/{n}.png", (d.clip(0, 1) * 255).astype(np.uint8)); print(n, "ok", flush=True)
