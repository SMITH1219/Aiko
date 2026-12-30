import cv2,numpy as np
r=np.random.default_rng(4)
def nz(h,w,s): b=cv2.GaussianBlur(r.normal(0,1,(h,w)).astype(np.float32),(0,0),s); return b/b.std()
# casquette : brûlure (tissu noirci, trou, cendre)
a=cv2.imread("brut/s05_56o.png").astype(np.float32); h,w=a.shape[:2]; Y,X=np.mgrid[0:h,0:w].astype(np.float32)
d=np.sqrt(((X-.585*w)/98)**2+((Y-.46*h)/58)**2)+.13*nz(h,w,9)+.07*nz(h,w,3)
s=np.clip((1.25-d)/.75,0,1)[...,None]**1.1; a=a*(1-s*.86)+np.array([14,18,26])*s*.5
bord=np.exp(-((d-.47)/.07)**2)[...,None]; trou=np.clip((.44-d)/.06,0,1)[...,None]
a=a*(1-trou)+np.array([5,5,7])*trou; a+=bord*np.array([70,88,104])*np.clip(.55+.4*nz(h,w,1.2),0,1)[...,None]
cv2.imwrite("brut/s05_900.png",a.clip(0,255).astype(np.uint8))
# clairière : disque métallique derrière les troncs
b=cv2.imread("brut/s12_126.png").astype(np.float32); L=cv2.GaussianBlur(cv2.cvtColor(b.astype(np.uint8),cv2.COLOR_BGR2GRAY),(0,0),1.2).astype(np.float32)
cx,cy=.405*w,.70*h; rx,ry=132,24; u=(X-cx)/rx; v=(Y-cy)/ry
bas=np.clip((1-np.sqrt(u*u+v*v))*14,0,1); dome=np.clip((1-np.sqrt((u/.42)**2+((Y-(cy-13))/27)**2))*12,0,1)*(Y<cy-6); m=np.maximum(bas,dome)
teinte=88+70*np.clip(-v,-1,1)-34*np.abs(u)+26*np.exp(-((v+.25)/.12)**2)+3*nz(h,w,.8); teinte=np.where((dome>bas),128-1.3*(Y-(cy-40))+20*np.exp(-((u+.12)/.1)**2),teinte)
col=np.stack([teinte*.86,teinte*.97,teinte*1.05],2); fente=np.exp(-((Y-cy)/1.6)**2)*(np.abs(u)<.93); col+=fente[...,None]*np.array([20,60,85])
dev=1-np.clip((70-L)/28,0,1); 
ombre=np.exp(-(((X-cx)/(rx*1.05))**2+((Y-(cy+30))/13)**2)); b*=(1-.55*ombre)[...,None]
mm=(m*dev*.97)[...,None]; b=b*(1-mm)+col*mm
devh=1-np.clip((70-L)/28,0,1); q=np.clip((Y-(cy+4))/70,0,1); devh=devh*(1-q)+q; halo=np.exp(-(((X-cx)/215)**2+((Y-cy)/95)**2))*(.12+.88*devh); b+=halo[...,None]*np.array([14,40,58])
b=b*.94+np.array([150,165,170])*.06*np.exp(-((Y-cy)/60)**2)[...,None]
cv2.imwrite("brut/s12_900.png",b.clip(0,255).astype(np.uint8))
cv2.imwrite("p5.jpg",np.hstack([cv2.imread("brut/s05_900.png"),cv2.imread("brut/s12_900.png")]))
