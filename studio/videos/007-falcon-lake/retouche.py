import cv2,numpy as np
from scipy.ndimage import gaussian_filter
def brul(src,dst,zones,seed=4):
    a=cv2.imread(src).astype(np.float32); h,w=a.shape[:2]; r=np.random.default_rng(seed); n=sum(gaussian_filter(r.normal(0,1,(h,w)),s)*s for s in (3,8,20)); n/=n.std(); Y,X=np.mgrid[0:h,0:w]; d=np.full((h,w),9.)
    for x,y,rx,ry in zones: d=np.minimum(d,np.sqrt(((X-x*w)/(rx*w))**2+((Y-y*h)/(ry*h))**2)+.16*n)
    trou=np.clip((.62-d)/.05,0,1)[...,None]; ch=np.clip((1.0-d)/.36,0,1)[...,None]; br=np.clip((1.45-d)/.45,0,1)[...,None]
    a=a*(1-br*.5)+np.array([18,34,62])*br*.28; a=a*(1-ch)+np.array([13,14,18])*(1+.3*n[...,None])*ch; braise=np.exp(-((d-.64)/.03)**2)[...,None]*.35; a=a*(1-braise)+np.array([95,110,125])*braise; a=a*(1-trou)+np.array([4,5,8])*trou
    cv2.imwrite(dst,a.clip(0,255).astype(np.uint8))
brul("brut/a02_204.png","brut/a02_900.png",[(.60,.48,.075,.11),(.50,.60,.055,.085),(.68,.66,.05,.09),(.42,.36,.045,.07),(.56,.82,.05,.08)])
a=cv2.imread("brut/e05_79.png"); h,w=a.shape[:2]; m=np.zeros((h,w),np.uint8); cv2.rectangle(m,(int(w*.33),int(h*.06)),(int(w*.62),int(h*.25)),255,-1); cv2.rectangle(m,(int(w*.6),int(h*.93)),(int(w*.78),h),255,-1); cv2.imwrite("brut/e05_900.png",cv2.inpaint(a,m,9,cv2.INPAINT_TELEA))
cv2.imwrite("ret.jpg",np.hstack([cv2.imread("brut/a02_900.png"),cv2.imread("brut/e05_900.png")]))
a=cv2.imread("brut/c08_236.png").astype(np.float32); h,w=a.shape[:2]; r=np.random.default_rng(3); n=sum(gaussian_filter(r.normal(0,1,(h,w)),s)*s for s in (2,5,12)); n/=n.std(); Y,X=np.mgrid[0:h,0:w]; d=np.minimum(np.sqrt(((X-.575*w+0)/(.05*w))**2+((Y-.36*h)/(.10*h))**2),9)
d=np.full((h,w),9.)
for x,y,rx,ry in ((.15,.42,.045,.10),(.16,.58,.05,.09),(.17,.68,.05,.08),(.20,.49,.05,.08)): d=np.minimum(d,np.sqrt(((X-x*w)/(rx*w))**2+((Y-y*h)/(ry*h))**2)+.22*n)
g=a.mean(2); peau=np.clip((95-g)/40,0,1); ch=np.clip((1.25-d)/.4,0,1)*peau; cendre=np.clip(n*.8+.35,0,1); a=a*(1-ch[...,None])+(np.array([14,15,18])+cendre[...,None]*np.array([80,84,88]))*ch[...,None]; br=np.exp(-((d-1.2)/.07)**2)*peau; a=a*(1-br[...,None]*.7)+np.array([20,70,190])*br[...,None]*.7
cv2.imwrite("brut/c08_900.png",a.clip(0,255).astype(np.uint8))
