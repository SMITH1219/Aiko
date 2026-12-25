"""Bande-son originale : six climats (un par partie), silences voulus, bruitages liés aux images, voix chaleureuse."""
import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000; J=json.load(open("temps.json")); T=J["total"]; N=int(T*SR); rng=np.random.default_rng(3); t=(np.arange(N)/SR).astype(np.float32)
P={p["n"]:p for p in J["lignes"]}; IM={}
for p in J["plans"]: IM.setdefault(p["img"],[]).append((p["deb"],p["fin"]))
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
CL=[(0,d("t1"),[[38,45,50,53],[34,41,50,53]],7.5,.9,[69,65,62,64]),(d("t1"),d("d1"),[[38,45,50,57],[36,43,52,55],[41,48,53,57]],8.5,1.0,[74,69,65,72]),
(d("d1"),d("d5"),[[43,50,55,59],[40,47,55,59]],9,.8,[71,74,67,69]),(d("d5"),d("h1"),[[37,44,49,52],[36,43,48,51],[34,41,49,53]],8,1.15,[61,64,60,56]),
(d("h1"),d("i1"),[[45,52,57,60],[41,48,57,60],[43,50,55,59]],9,.8,[72,69,67,64]),(d("i1"),d("k1"),[[40,47,52,55],[36,43,52,55],[42,47,54,57]],7.5,1.0,[67,64,71,66]),
(d("k1"),d("m1"),[[38,45,50,53],[37,44,53,56],[34,41,50,53]],8,1.05,[65,62,69,61]),(d("m1"),d("o1"),[[41,48,53,57],[38,45,53,57],[43,50,55,58]],8.5,.85,[69,72,65,67]),(d("o1"),T+1,[[34,41,50,53],[41,48,53,57],[36,43,52,55],[38,45,50,57]],8.5,1.0,[74,72,69,65])]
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
for a,b,pas in ((d("a3"),f("a7"),1.25),(d("d6"),f("e1"),1.1),(d("e7"),f("g3"),.95),(d("i3"),f("i5"),1.2),(d("j1"),f("k1"),1.2),(d("k3"),f("k7"),1.15)):
    x=a
    while x<b: place(dry,pu,x,.17); place(dry,pu,x+.27,.10); x+=pas
def impact():
    q=np.arange(int(3*SR))/SR; return np.sin(2*np.pi*(38*q+16*(1-np.exp(-q*9))))*np.exp(-q*1.9)+.25*filt(rng.normal(0,1,len(q)),420)*np.exp(-q*9)
im=impact()
def montee(dd): q=np.arange(int(dd*SR))/SR; return filt(rng.normal(0,1,len(q)),300,1400)*(q/dd)**3
for n,g in (("t1",.40),("c0",.22),("d9",.26),("g3",.42),("i4",.24),("k7",.32),("l3",.38),("m8",.30),("n3",.18),("o7",.22)): place(dry,im,d(n)+.03,g*.62)
for n,dd in (("t1",2.2),("g3",1.8),("k7",1.5),("l3",1.2),("m8",1.4),("d6",1.6)): place(dry,montee(dd),d(n)-dd,.15)
# ambiances
vv=np.arange(0,T+3,1.7); vent=np.stack([filt(rng.normal(0,1,N),180,700)*(.55+.45*np.interp(t,vv,rng.uniform(0,1,len(vv))).astype(np.float32)) for _ in (0,1)]); amb=np.zeros((2,N),np.float32)
for a,b,g in ((0,d("a3"),.04),(d("t1"),d("c1"),.055),(d("d2"),f("g8"),.062),(d("h5"),f("h5"),.05),(d("h9"),f("i4"),.05),(d("j1"),f("j1"),.05),(d("m1"),f("m4"),.04),(d("o1"),T,.045)): amb+=vent*g*plage(a,b)
mo=filt(np.sign(np.sin(2*np.pi*31*t+.6*np.sin(2*np.pi*.4*t)))*.5+rng.normal(0,.6,N),210)
for k,g in (("s02",.10),("s03",.10),("s07",.09),("d01",.12),("d02",.12)): 
    for a,b in IM.get(k,[]): amb+=mo*g*plage(a,b,.6)
for a,b in IM.get("d08",[]): amb+=filt(np.sign(np.sin(2*np.pi*88*t))*.6+rng.normal(0,.3,N),400)*.07*plage(a,b,.8)
neon=np.sin(2*np.pi*120*t)+.5*np.sin(2*np.pi*240*t)+.25*np.sin(2*np.pi*480*t)
for k in ("s13","d03","f05","a03"): 
    for a,b in IM.get(k,[]): amb+=neon*.006*plage(a,b,.15)
# engin : bourdonnement qui respire, sifflement, départ
eng=sum(np.sin(2*np.pi*h*(57+.6*np.sin(2*np.pi*.23*t))*t.astype(np.float64)+h)/h**.9 for h in (1,2,3,5)).astype(np.float32)*(.75+.25*np.sin(2*np.pi*3.1*t)); 
for a,b,g in ((d("d7"),f("d9"),.045),(d("e1"),f("e3"),.05),(d("e4"),f("e8"),.055),(d("g1"),f("g2"),.075)): amb+=eng*g*plage(a,b,.9)
sf_=filt(rng.normal(0,1,N),3000,8000); amb+=sf_*.03*plage(d("e4")+.4,d("e4")+2.6,.5)+sf_*.035*plage(d("e5"),d("e5")+1.8,.3)
# voix étouffées derrière la porte (sans mots : bruit filtré par formants)
a=d("e5")+2.0; m=int(3.2*SR); q=np.arange(m)/SR
for f0,pan in ((118,-.4),(152,.45)):
    s=np.sign(np.sin(2*np.pi*np.cumsum(f0*(1+.10*np.sin(2*np.pi*.9*q+f0)))/SR)); syl=np.clip(np.sin(2*np.pi*(3.1 if f0<130 else 3.7)*q+f0),0,1)**.7*np.clip(np.sin(2*np.pi*.42*q+f0*.1)+.5,0,1); place(dry,filt(filt(s*syl,300,900),1100),a,.05,pan)
q=np.arange(int(2.4*SR))/SR; place(dry,filt(rng.normal(0,1,len(q)),250,5200)*np.clip(q/.05,0,1)*np.exp(-q*1.7),d("g3")+.25,.30)
a,b=d("g1"),f("g2"); q=np.arange(int((b-a)*SR))/SR; place(dry,np.sin(2*np.pi*np.cumsum(70+190*(q/(b-a))**2)/SR)*(q/(b-a))**2,a,.06)
a=IM["v_vol"][0][0]; q=np.arange(int(3.5*SR))/SR; place(dry,(np.sin(2*np.pi*np.cumsum(120+260*(1-np.exp(-q*1.1)))/SR)*.4+filt(rng.normal(0,1,len(q)),200,1800))*np.exp(-q*1.1)*np.clip(q/.2,0,1),a,.12)
for a,b in IM.get("c09",[]):   # feu
    amb+=filt(rng.normal(0,1,N),90,900)*.06*plage(a,b,.3)
    for u in rng.uniform(a,b,60): m=int(rng.uniform(.004,.02)*SR); place(dry,filt(rng.normal(0,1,m),1200,7000)*np.hanning(m),u,rng.uniform(.03,.13),rng.uniform(-.6,.6))
def oie(f0):
    dd=rng.uniform(.13,.24); q=np.arange(int(dd*SR))/SR; fr=f0*(1+.28*np.sin(np.pi*q/dd)); ph=2*np.pi*np.cumsum(fr)/SR; return filt(sum(np.sin(ph*h)/h**.55 for h in range(1,14)),700,2600)*np.sin(np.pi*q/dd)**.6
a=d("d5")
for _ in range(34): place(dry,oie(rng.choice([330,390,450])*rng.uniform(.94,1.06)),a-.3+rng.beta(1.6,2.2)*4.4,rng.uniform(.012,.04),rng.uniform(-.8,.8))
q=np.arange(int(.006*SR))/SR
def geiger(a,b,n):
    for u in np.sort(rng.uniform(0,1,n)): place(dry,rng.choice([-1,1])*np.exp(-q*900)*np.sin(2*np.pi*2600*q),a+.1+(b-a-.2)*u**.75,rng.uniform(.05,.13),.25)
geiger(d("i4"),f("i4"),80); geiger(d("a4")+3,f("a4"),45); geiger(d("i6"),f("i6"),40)
for a,b in IM.get("s06",[]):
    for u in range(10): m=int(.09*SR); place(dry,filt(rng.normal(0,1,m),1800,6500)*np.hanning(m),a+.6+u*.33+rng.uniform(-.05,.05),.035,.3)
for a,b in IM.get("f01",[]):
    x=a
    while x<b: m=int(.07*SR); place(dry,filt(rng.normal(0,1,m),200,2400)*np.hanning(m),x,.05); x+=.16
for a,b in IM.get("c03",[]):
    for x in np.arange(a+.3,b,.7): q2=np.arange(int(.35*SR))/SR; place(dry,(np.sin(2*np.pi*3100*q2)+.6*np.sin(2*np.pi*4730*q2))*np.exp(-q2*26),x,.05,.2)
for p in J["plans"]:   # souffle discret aux changements d'image, irrégulier
    if rng.random()<.3: m=int(.5*SR); place(dry,filt(rng.normal(0,1,m),400,2600)*np.hanning(m)**2,p["deb"]-.25,.018,rng.uniform(-.5,.5))
lit=mus+dry*.75+rev(mus*.25+dry*.6)*.55+amb
# silences voulus avant les phrases clés
sil=np.ones(N,np.float32)
for n,av in (("l3",.55),("k7",.35),("e7",0)):
    if av: sil*=1-.92*plage(d(n)-av,d(n)+.02,.12)
x=P["e7"]; sil*=1-.8*plage(x["fin"]-1.3,x["fin"]+.1,.3)
lit*=sil
v=np.zeros(N,np.float32)
for l in open("texte.txt"):
    n=l.split("|")[0]; x,sr=sf.read(f"voix/{n}.wav"); x=np.interp(np.arange(int(len(x)*SR/sr))*sr/SR,np.arange(len(x)),x); i=int(P[n]["voix"]*SR); v[i:i+len(x)]+=x[:N-i]
v=filt(v,75,k="high"); v=v+.32*filt(v,90,240)+.12*filt(v,3200,7500)
e=np.sqrt(np.maximum(filt(v*v,14),1e-9)); ref=np.sqrt((v[np.abs(v)>.02]**2).mean()); v*=np.minimum(1,(ref/np.maximum(e,ref*.2))**.4); v/=np.sqrt((v[np.abs(v)>.02]**2).mean())
env=np.repeat(np.convolve(np.abs(v)[::480],np.ones(20)/20,"same"),480)[:N]; env=np.pad(env,(0,N-len(env)))
parle=np.clip(filt((env>.12).astype(np.float32),1.6),0,1)
lit/=np.sqrt((lit**2).mean()); duck=10**(-(6.5*parle)/20); piece=np.stack([fftconvolve(v,ir[c]*np.exp(-np.arange(r)/SR*6))[:N] for c in (0,1)])
vv=v*.16; print("voix/lit dB sous la voix", round(20*np.log10(np.sqrt((vv[parle>.8]**2).mean())/np.sqrt(((lit*duck*.045)[:,parle>.8]**2).mean())),1))
mix=vv+piece*.006+lit*duck*.045; mix*=np.clip(t/.25,0,1)*np.clip((T-t)/1.8,0,1); sf.write("mix.wav",(mix/max(1,np.abs(mix).max()*1.05)).T,SR); print("ok",round(T,1))
