import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,fftconvolve
SR=48000; J=json.load(open("temps.json")); T=J["total"]; N=int(T*SR); rng=np.random.default_rng(3); t=np.arange(N)/SR
P={p["n"]:p for p in J["plans"]}
def filt(x,a,b=None,k="low"): return sosfilt(butter(2,[a,b] if b else a,"band" if b else k,fs=SR,output="sos"),x)
def place(L,x,at,g=1.,pan=0.):
    i=int(at*SR); 
    if i<0: x=x[-i:]; i=0
    n=min(len(x),N-i)
    if n>0: L[0,i:i+n]+=x[:n]*g*np.cos((pan+1)*np.pi/4)*1.2; L[1,i:i+n]+=x[:n]*g*np.sin((pan+1)*np.pi/4)*1.2
def env(points): a=np.array(points); return np.interp(t,a[:,0],a[:,1])
# réverbération : grande pièce sombre
r=int(3.4*SR); ir=np.stack([filt(rng.normal(0,1,r),2600)*np.exp(-np.arange(r)/SR*1.75) for _ in (0,1)]); ir/=np.sqrt((ir**2).sum(1,keepdims=True))
def reverb(x): return np.stack([fftconvolve(x[c],ir[c])[:N] for c in (0,1)])
mus=np.zeros((2,N)); 
# nappe : accords graves qui changent lentement (ré mineur, sans mélodie entraînante)
def note(m): return 440*2**((m-69)/12)
acc=[(0,[38,45,50,53]),(P["s05"]["deb"],[34,41,50,53]),(P["s09"]["deb"],[43,50,55,58]),(P["s11"]["deb"],[37,44,49,52]),(P["s13"]["deb"],[38,45,50,53]),(P["s15"]["deb"],[34,41,46,53]),(P["s16"]["deb"],[38,45,50,57])]
for i,(a,ns) in enumerate(acc):
    b=acc[i+1][0] if i+1<len(acc) else T; d=b-a+3.; m=int(d*SR); q=np.arange(m)/SR; e=np.clip(q/2.6,0,1)*np.clip((d-q)/3.,0,1)
    for k,nn in enumerate(ns):
        for c in (0,1):
            x=np.zeros(m)
            for det in (-.35,.28,.05): 
                f=note(nn)*(1+(det+(.12 if c else -.12))/420); ph=rng.uniform(0,6.3); x+=sum(np.sin(2*np.pi*f*h*q+ph*h)/h**1.7 for h in (1,2,3,4))
            x*=e*(.8+.2*np.sin(2*np.pi*(.07+.02*k)*q+k)); j=int(a*SR); n=min(m,N-j); mus[c,j:j+n]+=x[:n]*(.05 if k else .075)
mus=np.stack([filt(mus[c],1500) for c in (0,1)])
# notes de piano rares
def piano(m,d=5.):
    q=np.arange(int(d*SR))/SR; f=note(m); return sum(np.sin(2*np.pi*f*h*np.sqrt(1+.0004*h*h)*q)*np.exp(-q*(.7+.45*h))/h**1.25 for h in range(1,8))*np.clip(q/.004,0,1)
dry=np.zeros((2,N))
for at,m,g,p in [(P["s02"]["deb"]+.1,69,.5,-.2),(P["s04"]["deb"],65,.45,.2),(P["s05"]["deb"]+.2,62,.6,0),(P["s08"]["deb"]+.2,57,.6,-.1),(P["s09"]["deb"]+.2,70,.45,.2),(P["s09"]["deb"]+3.4,67,.4,-.2),(P["s12"]["deb"]+2.4,61,.6,0),(P["s14"]["deb"],69,.45,.2),(P["s15"]["deb"]+.1,65,.45,-.2),(P["s16"]["deb"]+.3,62,.5,.1),(P["s17"]["deb"]+.1,50,.9,0),(P["s17"]["deb"]+.1,62,.6,.1)]: place(dry,piano(m),at,g*.16,p)
# impacts graves et montées
def impact():
    q=np.arange(int(3*SR))/SR; return np.sin(2*np.pi*(38*q+16*(1-np.exp(-q*9))))*np.exp(-q*1.9)+.25*filt(rng.normal(0,1,len(q)),420)*np.exp(-q*9)
for n,g in (("s05",.30),("s08",.34),("s12",.42),("s17",.5)): place(dry,impact(),P[n]["deb"]+(.05 if n!="s12" else 2.3),g*.6)
def montee(d):
    q=np.arange(int(d*SR))/SR; return filt(rng.normal(0,1,len(q)),300,1400)*(q/d)**3
for n,d in (("s05",1.6),("s17",2.4),("s11",1.5)): place(dry,montee(d),P[n]["deb"]-d,.16)
# ambiances : vent de forêt, moteur, oies, néon, compteur Geiger
vent=np.stack([filt(rng.normal(0,1,N),180,700)*(.55+.45*np.interp(t,np.arange(0,T+3,1.7),rng.uniform(0,1,len(np.arange(0,T+3,1.7))))) for _ in (0,1)])
def plage(a,b,f=.5): return np.clip((t-a)/f,0,1)*np.clip((b-t)/f,0,1)
amb=vent*(.055*plage(P["s02"]["deb"],P["s08"]["deb"])+.07*plage(P["s09"]["deb"],P["s13"]["deb"])+.05*plage(P["s14"]["deb"],P["s16"]["deb"])+.05*plage(P["s17"]["deb"],T))
mot=filt(np.sign(np.sin(2*np.pi*31*t+.6*np.sin(2*np.pi*.4*t)))*.5+rng.normal(0,.6,N),210); amb+=mot*(.10*plage(P["s02"]["deb"],P["s04"]["deb"])+.09*plage(P["s07"]["deb"],P["s07"]["fin"],.9))
neon=np.sin(2*np.pi*120*t)+.5*np.sin(2*np.pi*240*t)+.25*np.sin(2*np.pi*480*t); amb+=neon*.006*plage(P["s13"]["deb"],P["s13"]["fin"],.15)
def oie(f0):
    d=rng.uniform(.13,.24); q=np.arange(int(d*SR))/SR; f=f0*(1+.28*np.sin(np.pi*q/d)); ph=2*np.pi*np.cumsum(f)/SR; x=sum(np.sin(ph*h)/h**.55 for h in range(1,14)); return filt(x,700,2600)*np.sin(np.pi*q/d)**.6
a=P["s10"]["deb"]
for _ in range(34): place(dry,oie(rng.choice([330,390,450])*rng.uniform(.94,1.06)),a-.5+rng.beta(1.6,2.2)*4.2,rng.uniform(.012,.04),rng.uniform(-.8,.8))
a,b=P["s15"]["deb"],P["s15"]["fin"]; q=np.arange(int(.006*SR))/SR
for u in np.sort(rng.uniform(0,1,95)): place(dry,rng.choice([-1,1])*np.exp(-q*900)*np.sin(2*np.pi*2600*q),a+.2+(b-a-.4)*u**.75,rng.uniform(.05,.13),.25)
for u in range(9): 
    m=int(.09*SR); place(dry,filt(rng.normal(0,1,m),1800,6500)*np.hanning(m),P["s06"]["deb"]+1.0+u*.33+rng.uniform(-.05,.05),.035,.3)
lit=mus+dry*.75+reverb(mus*.25+dry*.6)*.55+amb
# voix : chaleur, compression douce, petite pièce
v=np.zeros(N)
for l in open("texte.txt"):
    n=l.split("|")[0]; x,sr=sf.read(f"voix/{n}.wav"); x=np.interp(np.arange(int(len(x)*SR/sr))*sr/SR,np.arange(len(x)),x); i=int(P[n]["voix"]*SR); v[i:i+len(x)]+=x[:N-i]
v=sosfilt(butter(2,75,"high",fs=SR,output="sos"),v); v+=.32*filt(v,90,240)+.12*filt(v,3200,7500)
e=np.sqrt(np.maximum(filt(v*v,14),1e-9)); ref=np.sqrt((v[np.abs(v)>.02]**2).mean()); v*=np.minimum(1,(ref/np.maximum(e,ref*.2))**.4); v/=np.sqrt((v[np.abs(v)>.02]**2).mean())
parle=np.clip(filt((np.convolve(np.abs(v),np.ones(9600)/9600,"same")>.12).astype(float),1.6),0,1)
lit/=np.sqrt((lit**2).mean()); duck=10**(-(6.5*parle)/20); piece=np.stack([fftconvolve(v,ir[c]*np.exp(-np.arange(r)/SR*6))[:N] for c in (0,1)])
mix=v*.16+piece*.006+lit*duck*.045
mix*=np.clip(t/.6,0,1)*np.clip((T-t)/1.6,0,1); sf.write("mix.wav",(mix/max(1,np.abs(mix).max()*1.05)).T,SR); print("ok",round(T,1))
