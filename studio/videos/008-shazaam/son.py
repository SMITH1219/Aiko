"""Bande-son originale : six climats (un par partie), silences voulus, bruitages liés aux images, voix chaleureuse."""
import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve
SR=48000; J=json.load(open("temps.json")); T=J["total"]; N=int(T*SR); rng=np.random.default_rng(3); t=(np.arange(N)/SR).astype(np.float32)
P={p["n"]:p for p in J["lignes"]}; IM={}
for p in J["plans"]: IM.setdefault(p["img"],[]).append((p["deb"],p["fin"]))
def desser(v):
    """adoucit les « s » trop forts : au-dessus de 4,2 kHz, compression 5:1 au-delà du seuil"""
    h=sosfiltfilt(butter(2,4200,"high",fs=SR,output="sos"),v); e=np.sqrt(np.maximum(sosfilt(butter(1,45,fs=SR,output="sos"),h*h),1e-12)); s=np.sqrt((v[np.abs(v)>.02]**2).mean())*.42; g=np.minimum(1,(s/np.maximum(e,s))**.8); return (v-h*(1-g)).astype(v.dtype)
def filt(x,a,b=None,k="low"): return sosfilt(butter(2,[a,b] if b else a,"band" if b else k,fs=SR,output="sos"),x).astype(np.float32)
def place(L,x,at,g=1.,pan=0.):
    i=int(at*SR)
    if i<0: x=x[-i:]; i=0
    n=min(len(x),N-i)
    if n>0: L[0,i:i+n]+=x[:n]*g*np.cos((pan+1)*np.pi/4)*1.2; L[1,i:i+n]+=x[:n]*g*np.sin((pan+1)*np.pi/4)*1.2
r=int(3.4*SR); ir=np.stack([filt(rng.normal(0,1,r),2600)*np.exp(-np.arange(r)/SR*1.75) for _ in (0,1)]); ir/=np.sqrt((ir**2).sum(1,keepdims=True))
def rev(x): return np.stack([fftconvolve(x[c],ir[c])[:N] for c in (0,1)]).astype(np.float32)
def note(m): return 440*2**((m-69)/12)
d=lambda n:P[n]["deb"]; f=lambda n:P[n]["fin"]
mus=np.zeros((2,N),np.float32); dry=np.zeros((2,N),np.float32)
# --- six climats : (début, fin, accords, durée d'accord, timbre, motif de piano)
CL=[(0,d("t1"),[[40,47,52,55],[36,43,52,55],[38,45,50,54]],6.5,1.0,[76,71,67,66]),(d("t1"),d("c1"),[[45,52,57,60],[41,48,57,60],[43,50,55,59]],8,.85,[72,76,69,67]),
(d("c1"),d("d1"),[[38,45,50,53],[34,41,50,53],[36,43,52,55]],7,1.0,[69,74,65,64]),(d("d1"),d("e1"),[[43,50,55,58],[39,46,55,58],[41,48,53,57]],8,.85,[70,67,74,65]),
(d("e1"),d("f1"),[[40,47,52,55],[39,46,51,54],[36,43,52,55]],6.5,1.05,[64,67,71,66]),(d("f1"),d("g1"),[[37,44,49,52],[33,40,49,52],[35,42,51,54]],8,1.1,[61,64,68,63]),
(d("g1"),d("h1"),[[41,48,53,56],[37,44,53,56],[39,46,51,55]],7.5,.95,[68,72,65,63]),(d("h1"),d("j1"),[[43,50,55,59],[45,52,57,60],[41,48,57,60]],6.5,.95,[71,74,67,76]),(d("j1"),T+1,[[36,43,52,55],[41,48,53,57],[33,45,52,57],[43,50,55,59]],8,1.0,[76,72,67,69])]
def nappe(ns,dur,amp):
    m=int(dur*SR); q=np.arange(m,dtype=np.float32)/SR; e=np.clip(q/2.6,0,1)*np.clip((dur-q)/3.,0,1); o=np.zeros((2,m),np.float32)
    for k,nn in enumerate(ns):
        for c in (0,1):
            x=np.zeros(m,np.float32)
            for det in (-.35,.28):
                fr=note(nn)*(1+(det+(.12 if c else -.12))/420); ph=rng.uniform(0,6.3); x+=sum(np.sin(2*np.pi*fr*h*q+ph*h)/h**1.7 for h in (1,2,3))
            o[c]+=x*e*(.8+.2*np.sin(2*np.pi*(.07+.02*k)*q+k))*(.06 if k else .09)*amp
    return o
def piano(m,dd=5.):
    q=np.arange(int(dd*SR),dtype=np.float32)/SR; fr=note(m); return sum(np.sin(2*np.pi*fr*h*np.sqrt(1+.0004*h*h)*q)*np.exp(-q*(.7+.45*h))/h**1.25 for h in range(1,8))*np.clip(q/.004,0,1)
PN={}
for a,b,acc,da,amp,mot in CL:
    x=a;i=0
    while x<b:
        dur=min(da,b-x)+3; o=nappe(acc[i%len(acc)],dur,amp); j=int(x*SR); n=min(o.shape[1],N-j)
        if n>0: mus[:,j:j+n]+=o[:,:n]
        for k,off in enumerate((.4,da*.55)):
            if x+off<b-1 and rng.random()<.8: nn=mot[(i*2+k)%len(mot)]; PN.setdefault(nn,piano(nn)); place(dry,PN[nn],x+off,.065,rng.uniform(-.3,.3))
        x+=da;i+=1
mus=np.stack([filt(mus[c],1500) for c in (0,1)])
def plage(a,b,e=.5): return (np.clip((t-a)/e,0,1)*np.clip((b-t)/e,0,1)).astype(np.float32)
# battement de tension : pouls grave, jamais en continu
def pouls():
    q=np.arange(int(.5*SR))/SR; return np.sin(2*np.pi*(46*q+5*(1-np.exp(-q*30))))*np.exp(-q*11)
pu=pouls()
for a,b,pas in ((d("a2"),f("a4"),1.2),(d("a6"),f("a6"),1.0),(d("c4"),f("c5"),1.0),(d("d7"),f("d9"),1.15),(d("e1"),f("e7"),1.1),(d("f3"),f("f6"),.95),(d("g4"),f("g5"),1.2),(d("g7"),f("g9"),1.05),(d("h1"),f("h3"),1.0)):
    x=a
    while x<b: place(dry,pu,x,.17); place(dry,pu,x+.27,.10); x+=pas
def impact():
    q=np.arange(int(3*SR))/SR; return np.sin(2*np.pi*(38*q+16*(1-np.exp(-q*9))))*np.exp(-q*1.9)+.25*filt(rng.normal(0,1,len(q)),420)*np.exp(-q*9)
im=impact()
def montee(dd): q=np.arange(int(dd*SR))/SR; return filt(rng.normal(0,1,len(q)),300,1400)*(q/dd)**3
for n,g in (("a4",.30),("t1",.42),("c2",.24),("d10",.24),("e1",.22),("e7",.26),("f1",.30),("f4",.40),("f5",.30),("g3",.24),("g9",.34),("h3",.38),("h7",.24),("j3",.20)): place(dry,im,d(n)+.03,g*.62)
for n,dd in (("a4",1.2),("t1",2.2),("f4",1.4),("g9",1.3),("h3",1.5)): place(dry,montee(dd),d(n)-dd,.15)
amb=np.zeros((2,N),np.float32); hiss=np.stack([filt(rng.normal(0,1,N),900,7000) for _ in (0,1)]); mot_=filt(rng.normal(0,1,N),120,520); secteur=(np.sin(2*np.pi*50*t)+.6*np.sin(2*np.pi*100*t)+.3*np.sin(2*np.pi*300*t)).astype(np.float32)
def clac(g=1.):
    q=np.arange(int(.35*SR))/SR; return g*(filt(rng.normal(0,1,len(q)),250,3200)*np.exp(-q*75)+.8*np.sin(2*np.pi*150*q)*np.exp(-q*38)+.5*np.pad(filt(rng.normal(0,1,len(q)),600,4200)*np.exp(-q*110),(int(.11*SR),0))[:len(q)])
for k in ("v_k7","v_k7b"):       # bande qui tourne : souffle, moteur, petit battement régulier
    for a,b in IM.get(k,[]):
        amb+=hiss*.020*plage(a,b,.25)+mot_*(.75+.25*np.sin(2*np.pi*5.2*t))*.055*plage(a,b,.3); place(dry,clac(),a+.05,.16)
for k in ("v_tvneige","i58","v_mur"):
    for a,b in IM.get(k,[]): amb+=hiss*.050*plage(a,b,.05)+secteur*.012*plage(a,b,.05); place(dry,clac(),a,.12)
for k in ("v_tv2","v_tv3"):
    for a,b in IM.get(k,[]): amb+=hiss*.026*plage(a,b,.05)+secteur*.014*plage(a,b,.05); place(dry,clac(),a,.12)
for k in ("i10","i04","i57","i03","i45","i56"):
    for a,b in IM.get(k,[]): amb+=secteur*.010*plage(a,b,.2)+hiss*.008*plage(a,b,.2)
for k in ("i01","i60","i11","i14"):   # magasin : néon
    for a,b in IM.get(k,[]): amb+=(np.sin(2*np.pi*120*t)+.5*np.sin(2*np.pi*240*t)+.25*np.sin(2*np.pi*480*t))*.006*plage(a,b,.2)
for k in ("i13","i17"):
    for a,b in IM.get(k,[]): place(dry,clac(.8),a+.6,.12,.2)
for a,b in IM.get("v_mag",[]):   # cassette avalée : moteur puis claquement
    amb+=mot_*.09*plage(a+.2,min(b,a+3.1),.15); place(dry,clac(1.1),a+2.75,.24); place(dry,clac(.7),a+3.05,.18)
for a,b in IM.get("schema_gen",[]):   # générique de la chaîne : balayage radar, cloche, accord grave
    for j,(dt_,f_,g_) in enumerate(((.05,220,.16),(.05,329.6,.12),(1.5,440,.15),(1.7,523.3,.12),(3.0,164.8,.2),(3.0,246.9,.16),(3.0,392,.13),(3.9,493.9,.10),(4.8,587.3,.08))):
        q=np.arange(int(4.2*SR))/SR; w_=(np.sin(2*np.pi*f_*q)+.45*np.sin(2*np.pi*f_*2.01*q)*np.exp(-q*2)+.2*np.sin(2*np.pi*f_*3.98*q)*np.exp(-q*5))*np.exp(-q*1.15)*np.clip(q/.008,0,1)*np.clip((4.2-q)/.3,0,1); place(dry,w_,a+dt_,g_*1.15,(-1)**j*.35)
    q=np.arange(int(1.5*SR))/SR; place(dry,filt(rng.normal(0,1,len(q)),300,3800)*(q/1.5)**2.2,a-.9 if a>1 else a,.09); q=np.arange(int(2.8*SR))/SR; place(dry,np.sin(2*np.pi*(46*q+22*(1-np.exp(-q*9))/9))*np.exp(-q*1.7),a+3.0,.42); place(dry,np.sin(2*np.pi*(52*q+20*(1-np.exp(-q*9))/9))*np.exp(-q*1.9),a+.1,.30)
vv=np.arange(0,T+3,1.7); vent=np.stack([filt(rng.normal(0,1,N),160,620)*(.55+.45*np.interp(t,vv,rng.uniform(0,1,len(vv))).astype(np.float32)) for _ in (0,1)])
for k,g in (("i18",.05),("i06",.05),("i09",.05),("i28",.055),("i26",.05),("i07",.05),("i30",.05),("i43",.06),("i48",.05),("i54",.055),("i58",.05),("i47",.06)):
    for a,b in IM.get(k,[]): amb+=vent*g*plage(a,b,.5)
def touche(): m=int(rng.uniform(.02,.04)*SR); q=np.arange(m)/SR; return filt(rng.normal(0,1,m),900,5200)*np.exp(-q*130)
for k in ("i21","i19","i51","schema_q"):
    for a,b in IM.get(k,[]):
        x=a+.45
        while x<min(b-.2,a+3.4): place(dry,touche(),x,rng.uniform(.05,.11),.25); x+=rng.uniform(.06,.22)
for k in ("i25",):
    for a,b in IM.get(k,[]):
        for u in range(9): m=int(rng.uniform(.10,.2)*SR); place(dry,filt(rng.normal(0,1,m),2200,6800)*np.hanning(m),a+.4+u*.34,.035,.3)
for k in ("i53","i49"):
    for a,b in IM.get(k,[]):
        for u in (.5,2.2): m=int(.5*SR); place(dry,filt(rng.normal(0,1,m),700,5200)*np.hanning(m)*rng.uniform(.6,1,m),a+u,.05,-.2)
for a,b in IM.get("i42",[]): q=np.arange(int((b-a)*SR))/SR; place(dry,filt(rng.normal(0,1,len(q)),70,650)*np.clip(q/2,0,1)+.3*np.sin(2*np.pi*(180-6*q)*q)*np.clip(q/2,0,1),a,.10)
for k in ("schema_s1","schema_s2","schema_s3"):
    for a,b in IM.get(k,[])[:1]: place(dry,clac(.9),a+.45,.18)
for k in ("i50",):
    for a,b in IM.get(k,[]):
        q=np.arange(int(1.1*SR))/SR; place(dry,(np.sin(2*np.pi*440*q)+np.sin(2*np.pi*480*q))*(np.sin(2*np.pi*20*q)>0)*np.clip((1.1-q)/.1,0,1),a+.15,.022,.3)
for k in ("i08","i32"):   # salle : public lointain, sans mots
    for a,b in IM.get(k,[]): amb+=filt(rng.normal(0,1,N),350,1500)*(.7+.3*np.sin(2*np.pi*.6*t))*.03*plage(a,b,.6)
for k in ("i16",):
    for a,b in IM.get(k,[]): amb+=filt(rng.normal(0,1,N),250,1700)*(.6+.4*np.sin(2*np.pi*.8*t))*.045*plage(a,b,.5)
for a,b in IM.get("schema_55",[])+IM.get("schema_66",[]):
    for u in np.linspace(.25,1.5,26): place(dry,touche(),a+u,.06)
for p in J["plans"]:   # souffle discret aux changements d'image, irrégulier
    if rng.random()<.3: m=int(.5*SR); place(dry,filt(rng.normal(0,1,m),400,2600)*np.hanning(m)**2,p["deb"]-.25,.018,rng.uniform(-.5,.5))
lit=mus+dry*.75+rev(mus*.25+dry*.6)*.55+amb
# silences voulus avant les phrases clés
sil=np.ones(N,np.float32)
for n,av in (("a4",.4),("c2",.45),("f4",.7),("g9",.5),("h3",.5),("e9",.3),("j2",.4)): sil*=1-.93*plage(d(n)-av,d(n)+.02,.10)
x=P["f4"]; sil*=1-.8*plage(x["fin"]-1.2,x["fin"]+.05,.3)
lit*=sil
v=np.zeros(N,np.float32)
for l in open("texte.txt"):
    n=l.split("|")[0]; x,sr=sf.read(f"voix/{n}.wav"); x=np.interp(np.arange(int(len(x)*SR/sr))*sr/SR,np.arange(len(x)),x); i=int(P[n]["voix"]*SR); v[i:i+len(x)]+=x[:N-i]
v=filt(v,75,k="high"); v=v+.32*filt(v,90,240)+.12*filt(v,3200,7500)
v=desser(v); e=np.sqrt(np.maximum(filt(v*v,14),1e-9)); ref=np.sqrt((v[np.abs(v)>.02]**2).mean()); v*=np.minimum(1,(ref/np.maximum(e,ref*.2))**.4); v/=np.sqrt((v[np.abs(v)>.02]**2).mean())
env=np.repeat(np.convolve(np.abs(v)[::480],np.ones(20)/20,"same"),480)[:N]; env=np.pad(env,(0,N-len(env)))
parle=np.clip(filt((env>.12).astype(np.float32),1.6),0,1)
lit/=np.sqrt((lit**2).mean()); duck=10**(-(11.5*parle)/20); piece=np.stack([fftconvolve(v,ir[c]*np.exp(-np.arange(r)/SR*6))[:N] for c in (0,1)])
vv=v*.16; print("voix/lit dB sous la voix", round(20*np.log10(np.sqrt((vv[parle>.8]**2).mean())/np.sqrt(((lit*duck*.095)[:,parle>.8]**2).mean())),1))
# relief : passages intimes plus bas, révélations plus hautes
GA=dict(a1=0,a2=0,a3=.5,a4=-3.5,a5=-.5,a6=1.5,t1=1.5,b1=-1.5,b2=-2,b3=-1,b4=-1,b5=-.5,b6=-1.5,b7=.5,b8=-4,c1=-2,c2=-4.5,c3=-1.5,c4=.5,c5=2,c6=-1.5,c7=-1.5,c8=0,c9=-2,c10=.5,c11=-4,d1=-1.5,d2=-1,d3=-.5,d4=-1,d5=0,d6=-1.5,d7=1,d8=.5,d9=.5,d10=-2.5,e1=1.5,e2=.5,e3=.5,e4=1.5,e5=1,e6=0,e7=1.5,e8=-1,e9=0,e10=-3.5,f1=1,f2=0,f3=.5,f4=-4,f5=2,f6=1.5,f7=0,f8=-2,f9=1.5,g1=-3,g2=-1.5,g3=-4,g4=-1,g5=-1.5,g6=-2.5,g7=-1.5,g8=-2.5,g9=1,g10=0,g11=-3.5,h1=-.5,h2=.5,h3=2,h4=0,h5=0,h6=-1.5,h7=-4,j1=-.5,j2=-3,j3=0,j4=-1,j5=0,j6=-2)
xs=[];ys=[]
for l_ in J["lignes"]:
    g_=1.5*GA.get(l_["n"],0); xs+=[l_["deb"]+.12,l_["fin"]-.12]; ys+=[g_,g_]
rel=10**(np.interp(t,xs,ys)/20).astype(np.float32); vv=vv*rel; lit=lit*(rel**.6)
mix=vv+piece*.006+lit*duck*.095; mix*=np.clip(t/.25,0,1)*np.clip((T-t)/1.8,0,1); mix=np.tanh(mix*1.02); sf.write("mix.wav",mix.T,SR); print("ok",round(T,1))
