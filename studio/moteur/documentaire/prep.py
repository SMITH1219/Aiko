import cv2,torch,numpy as np,os
from spandrel import ModelLoader
torch.set_num_threads(2); up=ModelLoader().load_from_file("/tmp/studio/f7/esr_rapide.pth").eval()
G=dict(l.split() for l in open("/tmp/studio/f7/choix.txt")); G.setdefault("s05","900"); G.setdefault("s15","153")
os.makedirs("net",exist_ok=True)
for n in "c05b f05 n09 f06 s15 n11 e04 h01 a01 s05 g03 c10".split():
    s=f"/tmp/studio/f7/brut/{n}_{G[n]}.png"
    if not os.path.exists(s): s=f"/tmp/studio/pilote/brut/{n}_{G[n]}.png"
    a=torch.from_numpy(cv2.imread(s)[...,::-1].copy()).permute(2,0,1)[None].float()/255
    with torch.no_grad(): b=up(a)[0].clamp(0,1).permute(1,2,0).numpy()
    cv2.imwrite(f"net/{n}.png",(b*255).astype(np.uint8)[...,::-1]); print(n,b.shape,flush=True)
N="/tmp/studio/f7/nasa/A-26418-"
a=cv2.imread(N+"001.jpg"); cv2.imwrite("net/avro3.png",a)
for o,f in (("avro1","052"),("avro2","007")): cv2.imwrite(f"net/{o}.png",cv2.imread(N+f+".jpg"))
