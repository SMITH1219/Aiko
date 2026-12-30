"""i05g (horizontal) et i05v (vertical) : la silhouette de lumiere entre les deux enfants"""
import cairocffi as C, numpy as np, cv2, math
D="/tmp/studio/f8"; cairo=C; L=open(D+"/film.py").read().split("\n"); i=[k for k,l in enumerate(L) if l.startswith("def genie(")][0]; exec("\n".join(L[i:i+14]))
def lumiere(b,X,Y,e):
    h,w=b.shape[:2]; a=np.zeros((h,w,4),np.uint8); c=C.Context(C.ImageSurface.create_for_data(memoryview(a.reshape(-1)),C.FORMAT_ARGB32,w,h,w*4)); genie(c,X,Y,e,(1,.86,.45),True,1.); al=a[...,3].astype(np.float32)/255; col=a[...,:3].astype(np.float32)
    s=e*62/8; m=cv2.resize(al,(w//8,h//8),interpolation=cv2.INTER_AREA); halo=np.clip(cv2.GaussianBlur(m,(0,0),s)*1.35,0,1); halo=cv2.resize(halo,(w,h))[...,None]*np.array([60,170,255],np.float32); core=cv2.GaussianBlur(col,(0,0),max(.8,2.2*e)); o=b.astype(np.float32)
    for q in (halo,core): o=255-(255-o)*(255-q)/255
    return o.clip(0,255).astype(np.uint8)
def vif(b,k=1.45,s=1.4): b=b.astype(np.float32)*k; g=b.mean(2,keepdims=True); return (g+(b-g)*s).clip(0,255).astype(np.uint8)
im=cv2.imread(D+"/net/i05.png"); pr=cv2.imread(D+"/prof/i05.png",0); h,w=im.shape[:2]; k=.78*w/1280
b=vif(im); M_=np.zeros((h,w),np.float32); cv2.ellipse(M_,(int(.393*w),int(.665*h)),(int(.062*w),int(.085*h)),0,0,360,1,-1); M_=cv2.GaussianBlur(M_,(0,0),14)[...,None]; b=(b*(1-.8*M_)).astype(np.uint8); cv2.imwrite(D+"/net/i05g.png",lumiere(b,.12*w+712*k,268*k+150,.98*k)); cv2.imwrite(D+"/prof/i05g.png",pr)
# vertical : de l'epaule de la fille a celle du garcon, plafond et sol prolonges
x0,x1=int(.292*w),int(.822*w); W=1296; e=W/(x1-x0); c=cv2.resize(b[:,x0:x1],None,fx=e,fy=e,interpolation=cv2.INTER_CUBIC); hc=c.shape[0]; H=2304; y0=int(H*.40); y0=min(y0,H-hc) if hc<H else 0
v=np.zeros((H,W,3),np.uint8); p=np.full((H,W),60,np.uint8); pc=cv2.resize(pr[:,x0*pr.shape[1]//w:x1*pr.shape[1]//w],(W,hc))
n=min(hc,H-y0); v[y0:y0+n]=c[:n]; p[y0:y0+n]=pc[:n]
haut=cv2.GaussianBlur(cv2.resize(c[:hc//5][::-1],(W,y0)),(0,0),26); v[:y0]=haut*np.linspace(.35,1,y0)[:,None,None]
if y0+n<H: bas=cv2.GaussianBlur(cv2.resize(c[-hc//8:][::-1],(W,H-y0-n)),(0,0),14); v[y0+n:]=bas*np.linspace(1,.25,H-y0-n)[:,None,None]; p[y0+n:]=200
for yj in [y0]+([y0+n] if y0+n<H else []):   # raccords
    a,z=max(0,yj-50),min(H,yj+50); r=cv2.GaussianBlur(v[a:z],(0,0),16); m=np.interp(np.arange(z-a),[0,(z-a)/2,z-a],[0,1,0])[:,None,None]; v[a:z]=(v[a:z]*(1-m)+r*m).astype(np.uint8)
X=(.12*w+712*k-x0)*e; Y=y0+268*k*e-250; v=lumiere(v,X,Y,1.06*k*e*1.18); cv2.imwrite(D+"/net/i05v.png",v); cv2.imwrite(D+"/prof/i05v.png",p); print(w,h,hc,y0,X,Y)
