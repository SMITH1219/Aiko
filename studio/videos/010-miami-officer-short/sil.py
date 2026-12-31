"""silhouette inventee : tres haute, tres mince, floutee par la brume ; posee dans un decor"""
import cv2,numpy as np,cairocffi as C,sys
def sil(h):
    S=2; H=h*S; W=int(H*.5); a=np.zeros((H,W,4),np.uint8); c=C.Context(C.ImageSurface.create_for_data(memoryview(a.reshape(-1)),C.FORMAT_ARGB32,W,H,W*4)); c.scale(H/1000,H/1000); c.translate(250,0); c.set_source_rgba(1,1,1,1)
    c.set_line_cap(C.LINE_CAP_ROUND); c.set_line_join(C.LINE_JOIN_ROUND)
    c.save(); c.translate(12,60); c.rotate(.12); c.scale(.62,1); c.arc(0,0,50,0,7); c.restore(); c.fill()
    c.move_to(-4,92); c.curve_to(-8,120,-22,140,-62,168); c.curve_to(-78,182,-76,215,-66,262); c.curve_to(-54,330,-44,380,-42,440); c.line_to(-46,530); c.line_to(44,530); c.line_to(38,440); c.curve_to(40,380,52,330,62,266); c.curve_to(74,220,78,190,66,174); c.curve_to(34,146,22,122,20,92); c.close_path(); c.fill()
    def membre(P,L):
        P=np.array(P,float); L=np.array(L,float); n=len(P); u=np.linspace(0,n-1,160*n)
        from scipy.interpolate import PchipInterpolator as I
        X,Y,R=I(range(n),P[:,0])(u),I(range(n),P[:,1])(u),I(range(n),L)(u)/2
        for x,y,r in zip(X,Y,R): c.arc(x,y,r,0,7); c.fill()
    membre([(-58,186),(-84,300),(-92,390),(-84,520),(-76,660)],[36,27,20,19,10]); membre([(58,190),(84,300),(98,392),(104,530),(96,676)],[36,27,20,19,10])
    membre([(-24,505),(-34,640),(-36,745),(-40,860),(-44,975)],[52,40,28,28,17]); membre([(22,505),(34,630),(46,728),(40,850),(28,962)],[52,40,28,28,17])
    membre([(-44,978),(-62,990)],[18,11]); membre([(28,966),(44,980)],[18,11])
    for X,Y,s_ in((-76,655,-1),(96,672,1)):
        for d in(-8,-2,5): membre([(X,Y),(X+d*.9,Y+38),(X+d*1.5-s_*3,Y+74)],[8,5,3])
    return cv2.resize(a[...,3],(W//S,H//S),interpolation=cv2.INTER_AREA)
def pose(im,x,ybas,h,col=(16,12,8),op=.97,flou=2.,reflet=.35,halo=0.):
    """x, ybas, h en fractions de l'image"""
    f=im.astype(np.float32); Hh,Ww=im.shape[:2]; m=sil(int(h*Hh)).astype(np.float32)/255; hh,ww=m.shape; M=np.zeros((Hh,Ww),np.float32); y0=int(ybas*Hh)-hh; x0=int(x*Ww)-ww//2; M[max(0,y0):y0+hh,x0:x0+ww]=m[max(0,-y0):]
    if halo: g=cv2.GaussianBlur(cv2.resize(M,(Ww//8,Hh//8)),(0,0),14); f+=cv2.resize(g,(Ww,Hh))[...,None]*np.array([200,190,170])*halo
    if reflet:
        r=np.zeros_like(M); n=min(int(hh*.6),Hh-y0-hh); r[y0+hh:y0+hh+n,x0:x0+ww]=m[::-1][:n]*np.linspace(1,0,n)[:,None]; r=cv2.GaussianBlur(r,(0,0),7); f*=1-reflet*2*r[...,None]
    M=cv2.GaussianBlur(M,(0,0),flou)*op; k=np.linspace(0,1,Hh)[:,None]; M=M[...,None]
    return (f*(1-M)+np.array(col,np.float32)*M).clip(0,255).astype(np.uint8)
