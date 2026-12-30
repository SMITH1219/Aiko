import sys; sys.argv=["x","rien"]
src=open("/tmp/studio/f9/ouv.py").read().split('if sys.argv[1] == "apercu"')[0]; exec(src)
a=cv2.imread(D+"/r/vig/0030.jpg").astype(np.float32); a=np.clip((a-14)*1.32,0,255); y,x=np.mgrid[0:H,0:W]; a=np.roll(a,170,1); a*=np.clip(1.15-.55*(((x-1240)/1150)**2+((y-480)/800)**2),.25,1.1)[...,None]
# page à gauche, inclinée, mots lisibles en petit
w,h=1500,1150; s,c=surf(w,h); c.set_source_rgb(.06,.06,.07); F="Liberation Serif"; pol(c,F,118,True); T=["AIRBORNE","HOLOGRAPHIC","PROJECTOR"]; pol(c,F,168,True)
for i,m in enumerate(T): c.move_to(90,290+i*215); c.show_text(m)
MARQ["v"]=(70,350,lar(c,T[1])+60,205); pol(c,F,92); c.move_to(90,1010); c.show_text("U.S. Air Force study, page 115")
p=marque(encre(papier(w,h,(222,228,230),12),s,h,w),"v",1); d=np.float32([[40,150],[900,50],[955,660],[70,760]]); M=cv2.getPerspectiveTransform(np.float32([[0,0],[w,0],[w,h],[0,h]]),d); f=cv2.warpPerspective(p,M,(W,H),flags=cv2.INTER_AREA).astype(np.float32); m=cv2.warpPerspective(np.full((h,w),255,np.uint8),M,(W,H)); o=cv2.GaussianBlur(np.roll(m,(26,18),(0,1)),(0,0),28).astype(np.float32)[...,None]/255; a*=1-.85*o; m=cv2.GaussianBlur(m,(0,0),1).astype(np.float32)[...,None]/255; a=a*(1-m)+f*m
s,c=surf(W,H); pol(c,"Inter",190,True); t="THEY WROTE IT"; X=60; 
c.set_line_join(C.LINE_JOIN_ROUND); c.move_to(X,1000); c.text_path(t); c.set_source_rgba(0,0,0,.95); c.set_line_width(34); c.stroke_preserve(); c.set_source_rgb(1,.86,.10); c.fill(); print(lar(c,t)); a=pose(a,s); a=cv2.resize(a.clip(0,255).astype(np.uint8),(1280,720),interpolation=cv2.INTER_AREA); cv2.imwrite(D+"/o/miniature.png",a)
