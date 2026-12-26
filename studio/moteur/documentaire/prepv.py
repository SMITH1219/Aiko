import cv2,numpy as np
def haut(n,x0,x1,o,y=.42,fonce=.45):
    a=cv2.imread(f"net/{n}.png"); h,w=a.shape[:2]; a=a[:,int(x0*w):int(x1*w)]; h,w=a.shape[:2]; H=int(w*16/9); t=int((H-h)*y); b=cv2.copyMakeBorder(a,t,H-h-t,0,0,cv2.BORDER_REFLECT); g=cv2.resize(cv2.GaussianBlur(cv2.resize(b,(270,480)),(0,0),14),(w,H)).astype(np.float32)*fonce
    m=np.zeros((H,1,1),np.float32); f=int(h*.07); m[t:t+h]=1; m[t:t+f,0,0]=np.linspace(0,1,f); m[t+h-f:t+h,0,0]=np.linspace(1,0,f); m=m*m*(3-2*m); r=(b*m+g*(1-m)).astype(np.uint8); cv2.imwrite(f"net/{o}.png",cv2.resize(r,(1620,2880),interpolation=cv2.INTER_AREA))
haut("avro1",.11,.73,"avro1v"); haut("avro2",.17,.79,"avro2v")
a=cv2.imread("net/avro3.png"); cv2.imwrite("net/avro3v.png",cv2.resize(a,(1920,2880)))
