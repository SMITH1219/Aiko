import sys,math,cairocffi as cairo,cv2,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageEnhance,ImageFilter,ImageChops
A="/usr/share/fonts/truetype/google-fonts/ofl/anton/Anton-Regular.ttf"; T="/tmp/claude-tool-results/28b0e569-7f6a-5c31-a2ec-0046d95de169/"
J="#ffd91f"
def t(im,s,x,y,k,c="#fff",anc="la"):
    f=ImageFont.truetype(A,k); o=Image.new("RGBA",im.size,(0,0,0,0)); ImageDraw.Draw(o).text((x,y),s,font=f,fill=(0,0,0,255),anchor=anc,stroke_width=14); o=o.filter(ImageFilter.GaussianBlur(9)); im.paste(o,(0,0),o)
    ImageDraw.Draw(im).text((x,y),s,font=f,fill=c,anchor=anc,stroke_width=7,stroke_fill="#000")
# --- 008 : deux enfants, une silhouette de lumiere
C=cairo; L=open("/tmp/studio/f8/film.py").read().split("\n"); i=[k for k,l in enumerate(L) if l.startswith("def genie(")][0]; exec("\n".join(L[i:i+14]))
dessin=genie
def genie():
    s=cairo.ImageSurface(cairo.FORMAT_ARGB32,1280,720); c=cairo.Context(s); c.save(); dessin(c,712,268,1.06,(1,.86,.45),True,1.); c.restore()
    try: c.restore()
    except Exception: pass
    a=np.ndarray((720,1280,4),np.uint8,s.get_data()[:])[:,:,[2,1,0,3]].copy(); return Image.fromarray(a,"RGBA")
b=Image.open("/tmp/studio/f8/net/i05.png").convert("RGB"); w,h=b.size; b=b.crop((int(w*.12),0,int(w*.90),int(w*.78*9/16))).resize((1280,720),Image.LANCZOS)
b=ImageEnhance.Color(ImageEnhance.Brightness(b).enhance(1.45)).enhance(1.45)
b.save("/tmp/vg/b.png"); g=genie(); g.save("/tmp/vg/g.png"); al=g.split()[3]
halo=Image.composite(Image.new("RGB",b.size,(255,170,60)),Image.new("RGB",b.size),al.filter(ImageFilter.GaussianBlur(60)).point(lambda v:min(255,int(v*1.3))))
im=ImageChops.screen(b,halo); core=Image.composite(g.convert("RGB"),Image.new("RGB",b.size),al.filter(ImageFilter.GaussianBlur(3))).filter(ImageFilter.GaussianBlur(2)); im=ImageChops.screen(im,core)
# les enfants repassent devant la lumiere
lum=np.asarray(b.convert("L")).astype(float); 
t(im,"REMEMBER IT?",640,690,150,J,"ms"); im.save("/tmp/vg/film008.jpg",quality=93)
# --- film IA
a=cv2.imread(T+"mcp-vidIQ-blob-1798599997755-sld6zb-0e952b8f.jpg"); m=np.zeros(a.shape[:2],np.uint8); m[312:392,165:1110]=255
r=Image.fromarray(cv2.cvtColor(a,cv2.COLOR_BGR2RGB)); x=np.asarray(r).astype(float); H,Wd=x.shape[:2]; yy,xx=np.mgrid[0:H,0:Wd]; d=np.exp(-(((xx-630)/330)**2+((yy-350)/170)**2)); red=np.array([255,30,20.]); x=x*(1-.75*d[...,None])*1.1+red*d[...,None]*.42; r=Image.fromarray(np.clip(x,0,255).astype("uint8"))
band=r.crop((0,392,1280,472)).transpose(Image.FLIP_TOP_BOTTOM); mk=Image.new("L",(1280,80),0); ImageDraw.Draw(mk).rectangle((160,4,1115,76),fill=255); r.paste(band,(0,312),mk.filter(ImageFilter.GaussianBlur(5)))
t(r,"700 ESCAPED",640,440,230,"#fff","ms"); r.save("/tmp/vg/ia.jpg",quality=93)
# --- le pilote
p=Image.open(T+"mcp-vidIQ-blob-1798599997755-qei5pt-379442d3.jpg").convert("RGB"); p=ImageEnhance.Color(ImageEnhance.Contrast(p).enhance(1.15)).enhance(1.2); t(p,"WHAT DID",46,72,150); t(p,"HE SEE?",46,232,150,J); p.save("/tmp/vg/pilote.jpg",quality=93)
S=Image.new("RGB",(1300,900))
for i,n in enumerate(("film008","ia","pilote")):
    q=Image.open(f"/tmp/vg/{n}.jpg"); S.paste(q.resize((640,360)),(i%2*650,i//2*370)); S.paste(q.resize((168,94)),(660+i*180,400))
S.save("/tmp/vg/p.jpg")
