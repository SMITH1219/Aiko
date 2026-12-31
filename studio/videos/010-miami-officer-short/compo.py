import cv2,numpy as np
from sil import pose
def w(n,i): cv2.imwrite(f"net/{n}.png",i)
import shutil,glob
W,H=1296,2268
n=lambda k: cv2.imread(f"net/{k}.png")
# dos du policier : lettres illisibles effacees
for k,(x0,y0,x1,y1) in {"flic":(.45,.655,.55,.685),"flic1":(.57,.67,.70,.71)}.items():
    f=n(k); a,b,c,d=int(x0*W),int(y0*H),int(x1*W),int(y1*H); r=f[b:d,a:c]; m=np.zeros(f.shape[:2],np.float32); m[b+6:d-6,a+6:c-6]=1; m*= (f.max(2)<150); m=cv2.GaussianBlur(m,(0,0),6)[...,None]; t=np.median(r[r.max(2)<60],axis=0) if (r.max(2)<60).any() else np.array([14,10,8]); f=(f*(1-m)+t*m).astype(np.uint8); w(k,f)
f=n("flic"); w("geant",pose(f,.59,.725,.44,flou=3.2,halo=1.6,op=.94)); shutil.copy("prof/flic.png","prof/geant.png")
c=n("couloir")
for j,(y,h,x) in enumerate(((.765,.30,.50),(.775,.36,.55),(.80,.46,.46),(.84,.60,.53),(.92,.80,.50))): w(f"om{j}",pose(c,x,y,h,flou=2.6+.3*j,halo=1.,op=.96)); shutil.copy("prof/couloir.png",f"prof/om{j}.png")
w("geant2",pose(n("mall"),.52,.73,.50,flou=2.8,halo=1.5,op=.95)); shutil.copy("prof/mall.png","prof/geant2.png")
f=n("flic1"); x0,x1=int(.50*W),int(.78*W); dx=-int(.33*W); y0=int(.60*H); g=f.copy(); p=f[y0:,x0:x1][:, ::-1].astype(np.float32); u=np.linspace(0,1,x1-x0); al=np.clip(np.minimum(u,1-u)/.22,0,1)[None,:,None]; v=np.clip(np.arange(H-y0)/60,0,1)[:,None,None]; al=al*v; bg=g[y0:,x0+dx:x1+dx].astype(np.float32); g[y0:,x0+dx:x1+dx]=(bg*(1-al)+np.minimum(bg,p)*al).astype(np.uint8); w("duo",g); shutil.copy("prof/flic1.png","prof/duo.png")
b=n("badge"); a_,b_,c_,d_=[int(q) for q in (.54*W,.43*H,.69*W,.465*H)]; b[b_:d_,a_:c_]=cv2.GaussianBlur(b[b_:d_,a_:c_],(0,0),14); q=slice(int(.045*H),int(.075*H)); b[q]=cv2.GaussianBlur(b[q],(0,0),16); w("badge",b)
