import sys
from PIL import Image,ImageDraw,ImageFont,ImageEnhance,ImageFilter
import numpy as np
P=sys.argv[1]; T=sys.argv[2]
def grad(im,cote):
    a=np.asarray(im).astype(float); h,w=a.shape[:2]
    if cote=="bas": k=1-np.clip((np.arange(h)/h-.45)/.55,0,1)[:,None,None]*.8
    else: k=1-np.clip(1-(np.arange(w)/w)/.5,0,1)[None,:,None]*.85
    return Image.fromarray((a*k).astype("uint8"))
def txt(im,lignes,x,y,t,c):
    d=ImageDraw.Draw(im)
    for s,col in zip(lignes,c):
        f=ImageFont.truetype(P,t); d.text((x,y),s,font=f,fill=col,stroke_width=10,stroke_fill="#000"); y+=int(t*1.13)
J="#ffd91f"; W="#ffffff"
e=Image.open(T+"/mcp-vidIQ-blob-1798598541585-tdoneo-3328e905.jpg").convert("RGB")
e=ImageEnhance.Color(ImageEnhance.Contrast(ImageEnhance.Brightness(e).enhance(1.12)).enhance(1.22)).enhance(1.25)
e=grad(e,"bas"); txt(e,["29 MEN. GONE."],48,520,160,[J]); e.save("edmund.jpg",quality=93)
w=Image.open(T+"/mcp-vidIQ-blob-1798598541585-mz8yam-26db3493.jpg").convert("RGB")
# le visage passe a droite : on decale l'image, le bord gauche est prolonge par le fond sombre
n=Image.new("RGB",(1280,720),(14,14,14)); n.paste(w,(270,0)); b=w.crop((0,0,270,720)).transpose(Image.FLIP_LEFT_RIGHT).filter(ImageFilter.GaussianBlur(6)); n.paste(b,(0,0)); n.paste(n.crop((0,80,270,160)).transpose(Image.FLIP_TOP_BOTTOM),(0,0))
z=n.crop((190,0,300,170)).filter(ImageFilter.GaussianBlur(28)); m=Image.new('L',z.size,0); ImageDraw.Draw(m).rectangle((25,0,85,140),fill=255); n.paste(z,(190,0),m.filter(ImageFilter.GaussianBlur(12)))
n=ImageEnhance.Contrast(ImageEnhance.Brightness(n).enhance(1.15)).enhance(1.2); d=ImageDraw.Draw(n)
n=grad(n,"gauche"); txt(n,["3:00 AM","2 RADARS","1 PILOT"],48,150,150,[J,W,W]); n.save("washington.jpg",quality=93)
s=Image.new("RGB",(1290,1090)); s.paste(e.resize((640,360)),(0,0)); s.paste(n.resize((640,360)),(650,0)); s.paste(e.resize((168,94)),(0,380)); s.paste(n.resize((168,94)),(180,380)); s.crop((0,0,1290,480)).save("/tmp/ap.png")
