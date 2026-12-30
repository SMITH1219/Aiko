import json,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve
D="/tmp/studio/f9/o"; SR=48000; J=json.load(open(D+"/temps.json")); T=J["total"]; N=int(T*SR); rng=np.random.default_rng(21); V=J["V"]; CUT=J["CUT"]; C={}
for n,a,b in CUT: C.setdefault(n,(a,b))
def desser(v):
    """adoucit les « s » trop forts : au-dessus de 4,2 kHz, compression 5:1 au-delà du seuil"""
    h=sosfiltfilt(butter(2,4200,"high",fs=SR,output="sos"),v); e=np.sqrt(np.maximum(sosfilt(butter(1,45,fs=SR,output="sos"),h*h),1e-12)); s=np.sqrt((v[np.abs(v)>.02]**2).mean())*.42; g=np.minimum(1,(s/np.maximum(e,s))**.8); return (v-h*(1-g)).astype(v.dtype)
def filt(x,a,b=None,k="low"): return sosfilt(butter(2,[a,b] if b else a,"band" if b else k,fs=SR,output="sos"),x)
def tq(d): return np.arange(int(d*SR))/SR
def place(L,x,at,g=1.,pan=0.):
    i=int(at*SR)
    if i<0: x=x[-i:]; i=0
    n=min(len(x),N-i)
    if n>0: L[0,i:i+n]+=x[:n]*g*np.cos((pan+1)*np.pi/4)*1.2; L[1,i:i+n]+=x[:n]*g*np.sin((pan+1)*np.pi/4)*1.2
hz=lambda m:440*2**((m-69)/12)
mus=np.zeros((2,N)); fx=np.zeros((2,N))
def nappe(notes,a,b,g,att=1.2,rel=1.,br=1200):
    q=tq(b-a); e=np.clip(q/att,0,1)*np.clip((b-a-q)/rel,0,1)
    for c in (0,1):
        o=0
        for k,m in enumerate(notes):
            for de in (-.003,.0035): f=hz(m)*(1+de*(1 if c else -1)); p=2*np.pi*f*q+k+c*2; o=o+sum(np.sin(p*h)/h for h in range(1,8))
        i=int(a*SR); x=filt(o,br)*e*(.85+.15*np.sin(2*np.pi*.23*q+c)); n=min(len(x),N-i); mus[c,i:i+n]+=x[:n]*g/len(notes)
g0=C["eteint"][0]; n0=C["noir"][0]; e0=C["etude0"][0]; gen=C["gen"][0]
nappe([26,38,45,50],0,V["o2"][0]-.2,.55,.02,.3); nappe([26,38,46,53],V["o2"][0]-.25,V["o3"][0]-.2,.8,.05,.4,1600); nappe([24,36,43,51],V["o3"][0]-.25,g0+1.15,.55,.1,.12)
nappe([26,38,41,45],e0,V["o6"][0],.42,.05,.4,900); nappe([22,34,41,46,50],V["o6"][0]-.1,V["o7"][0]-.2,.62,.5,.3,1300); nappe([26,38,45,50,53],V["o7"][0]-.3,gen,.85,.2,.1,1900); nappe([26,38,45,50,57,62],gen,T,1.,.01,1.6,2400)
# pulsation
q=tq(.42); pu=np.sin(2*np.pi*(44*q+6*(1-np.exp(-q*34))))*np.exp(-q*12)
def puls(a,b,p,g):
    x=a
    while x<b: place(fx,pu,x,g); place(fx,pu,x+.24,g*.5); x+=p
puls(V["o1"][0],g0+.9,.94,.34); puls(V["o5"][0]+.4,V["o7"][0],.94,.32); puls(V["o7"][0],gen,.60,.40)
# tic d'horloge discret sur les documents
q=tq(.03); ti=filt(rng.normal(0,1,len(q)),2500,7000)*np.exp(-q*260)
for a,b in ((V["o1"][0],V["o2"][0]-.3),(e0,V["o7"][0]-.3)):
    x=a
    while x<b: place(fx,ti,x,.10,.4 if int((x-a)/.47)%2 else -.4); x+=.47
# impacts sur les coupes importantes
def imp(d=2.6,f=36): q=tq(d); return np.sin(2*np.pi*(f*q+20*(1-np.exp(-q*10))))*np.exp(-q*2.2)+.5*filt(rng.normal(0,1,len(q)),900)*np.exp(-q*12)
def cuivre(notes,d=2.4): q=tq(d); return filt(sum(sum(np.sin(2*np.pi*hz(m)*h*q+h)/h**.8 for h in range(1,11)) for m in notes),1500)*np.clip(q/.03,0,1)*np.exp(-q*1.7)/len(notes)
place(fx,imp(),0,.75); place(fx,cuivre([26,38,39]),0,.30); place(fx,imp(),C["jour2"][0],.45); place(fx,imp(),C["rue"][0],.75); place(fx,cuivre([26,38,45,51]),C["rue"][0],.34)
place(fx,imp(1.6,42),C["haut"][0],.42); place(fx,imp(1.6,42),C["visage"][0],.42); place(fx,imp(),C["etoiles"][0],.45); place(fx,imp(3.2,32),e0,.95); place(fx,cuivre([24,36,43]),e0,.38); place(fx,imp(1.8,40),C["etude1"][0]+.4,.55); place(fx,imp(1.8,40),C["rue2"][0],.45); place(fx,imp(),C["etude3"][1]-1.1,.6); place(fx,imp(1.6),C["jour4"][0],.4); place(fx,imp(3.4,30),gen,1.05); place(fx,cuivre([26,38,45,50,57],3.6),gen,.42)
# souffle à chaque coupe, surligneur, chuchotement de papier
for n,a,b in CUT[1:]: q=tq(.30); place(fx,filt(rng.normal(0,1,len(q)),500,4200)*np.hanning(len(q))**2,a-.15,.13,rng.uniform(-.5,.5))
def feutre(d): q=tq(d); return filt(rng.normal(0,1,len(q)),1800,5200)*np.clip(q/.04,0,1)*np.clip((d-q)/.05,0,1)*(.75+.25*np.sin(2*np.pi*31*q))
for n,a,d in (("jour",.30,.5),("jour2",.25,.6),("jour3",.35,.65),("encart2",.15,.65),("etude0",1.7,.65),("etude1",.45,.45),("etude2",.15,.75),("etude2",.9,.4)): place(fx,feutre(d),C[n][0]+a,.10)
place(fx,feutre(.85),C["etude3"][1]-1.75,.12)
# faisceau : bourdonnement électrique ; extinction ; silence
for n in ("froid","rue","haut","visage","vol","haut2","rue2"):
    a,b=C[n]; q=tq(b-a); h=(np.sin(2*np.pi*100*q)+.6*np.sin(2*np.pi*200*q)+.5*np.sin(2*np.pi*403*q))*(1+.4*np.sin(2*np.pi*7*q))+filt(rng.normal(0,1,len(q)),2200,5200)*.7; place(fx,h*np.clip(q/.05,0,1)*np.clip((b-a-q)/.05,0,1),a,.035)
q=tq(1.5); place(fx,np.sin(2*np.pi*np.cumsum(190*np.exp(-q*2.6)+24)/SR)*np.exp(-q*1.5),g0+1.0,.42); q=tq(.12); place(fx,filt(rng.normal(0,1,len(q)),800,6000)*np.exp(-q*45),g0+1.0,.35)
def montee(d): q=tq(d); return filt(rng.normal(0,1,len(q)),350,2400)*(q/d)**3+np.sin(2*np.pi*np.cumsum(70+260*(q/d)**3)/SR)*(q/d)**3*.5
place(fx,montee(1.6),C["rue"][0]-1.6,.22); place(fx,montee(2.6),gen-2.6,.34)
r=int(2.8*SR); ir=np.stack([filt(rng.normal(0,1,r),2800)*np.exp(-np.arange(r)/SR*2.1) for _ in (0,1)]); ir/=np.sqrt((ir**2).sum(1,keepdims=True)); w=np.stack([fftconvolve((mus*.25+fx*.5)[c],ir[c])[:N] for c in (0,1)])
lit=mus*.5+fx+w*.6; t=np.arange(N)/SR; lit*=1-.96*np.clip((t-(n0-.55))/.35,0,1)*(t<e0-.02)
v=np.zeros(N)
for n,(a,b) in V.items(): x,sr=sf.read(f"{D}/voix/{n}.wav"); x=np.interp(np.arange(int(len(x)*SR/sr))*sr/SR,np.arange(len(x)),x); i=int(a*SR); v[i:i+len(x)]+=x[:N-i]
v=filt(v,75,k="high"); v=v+.3*filt(v,90,240)+.16*filt(v,3200,7500); v=desser(v); e=np.sqrt(np.maximum(filt(v*v,14),1e-9)); ref=np.sqrt((v[np.abs(v)>.02]**2).mean()); v*=np.minimum(1,(ref/np.maximum(e,ref*.2))**.4); v/=np.sqrt((v[np.abs(v)>.02]**2).mean())
en=np.repeat(np.convolve(np.abs(v)[::480],np.ones(20)/20,"same"),480)[:N]; en=np.pad(en,(0,N-len(en))); pa=np.clip(filt((en>.12)*1.,2.2),0,1); lit/=np.sqrt((lit**2).mean()); GA=dict(o1=0,o2=2.2,o3=-1,o4=-3,o5=-4.5,o6=0,o7=-2.5); xs=[];ys=[]
for n_,(a_,b_) in V.items(): xs+=[a_,b_]; ys+=[GA[n_],GA[n_]+(3.5 if n_=="o5" else 2 if n_=="o6" else 0)]
rel=10**(np.interp(t,xs,ys)/20); mix=v*.13*rel+lit*(rel**.5)*10**(-13.5*pa/20)*.185; mix*=np.clip((T-t)/.5,0,1); mix=np.tanh(mix*1.05)/1.05; sf.write(D+"/mix.wav",mix.T,SR)
on=pa>.8; print("voix/lit dB",round(20*np.log10(np.sqrt(((v*.13)[on]**2).mean())/np.sqrt(((lit*10**(-13.5*pa/20)*.175)[:,on]**2).mean())),1))
