import cv2,numpy as np,cairocffi as C
im=cv2.imread("net/c05b.png"); ms=cv2.resize(cv2.imread("masque/c05b.png",0),(2240,1260)).astype(np.float32)/255
import sys; sys.argv=["x"]; import film as F
f=cv2.resize(im[90:1170,160:2080],(1920,1080)); m=cv2.resize(ms[90:1170,160:2080],(1920,1080)); f=(f.astype(np.float32)*.62).astype(np.uint8)
def z(a,k,cx,cy): return cv2.warpAffine(a,np.float32([[k,0,960-cx*k],[0,k,540-cy*k]]),(1920,1080),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REFLECT)
k=1.75; f=z(f,k,800,760); m=np.clip(z(m,k,800,760),0,1)
A=cv2.imread("eng/pose/0000.png",-1); x0,x1,y0,y1=F.bbox(A); A=A[y0:y1,x0:x1]
ys=np.where(m.max(1)>.5)[0]; xs=np.where(m.max(0)>.5)[0]; print(xs[0],xs[-1],ys[0],ys[-1]); X=(xs[0]+xs[-1])/2
Y=430
glow=np.zeros((1080,1920),np.float32); cv2.ellipse(glow,(int(X),Y+20),(640,260),0,0,360,1,-1); glow=cv2.GaussianBlur(glow,(0,0),150)[...,None]*(1-m[...,None]); f=(f+glow*np.array([70,150,255],np.float32)*.85).clip(0,255).astype(np.uint8)
f=F.colle(f,F.chauffe(A,0),X,Y,1240,m,0,(.95,1.02,1.12),0,.6,((90,170,255),190,140))
f=F.grade(f,.95); f=cv2.convertScaleAbs(f,alpha=1.12,beta=4)
b,c=F.surf()
def t(s,x,y,ta,col):
    c.select_font_face("Anton" if F.os.system("fc-list|grep -qi anton")==0 else "Inter",0,1); c.set_font_size(ta); c.move_to(x,y); c.text_path(s); c.set_source_rgba(0,0,0,.92); c.set_line_width(26); c.set_line_join(C.LINE_JOIN_ROUND); c.stroke_preserve(); c.set_source_rgb(*col); c.fill()
t("HE TOUCHED IT",70,1000,205,(1,.86,.16))
f=F.pose(f,b); cv2.imwrite("vignette.png",cv2.resize(f,(1280,720),interpolation=cv2.INTER_AREA))
