import json,sys,numpy as np,soundfile as sf
from scipy.signal import butter,sosfilt,sosfiltfilt,fftconvolve
D=sys.argv[1]; SR=48000; J=json.load(open(D+"/temps.json")); T=J["total"]; N=int(T*SR); rng=np.random.default_rng(31); t=np.arange(N)/SR; P={p["n"]:p for p in J["lignes"]}
def desser(v):
    """adoucit les « s » trop forts : au-dessus de 4,2 kHz, compression 5:1 au-delà du seuil"""
    h=sosfiltfilt(butter(2,4200,"high",fs=SR,output="sos"),v); e=np.sqrt(np.maximum(sosfilt(butter(1,45,fs=SR,output="sos"),h*h),1e-12)); s=np.sqrt((v[np.abs(v)>.02]**2).mean())*.42; g=np.minimum(1,(s/np.maximum(e,s))**.8); return (v-h*(1-g)).astype(v.dtype)
def filt(x,a,b=None,k="low"): return sosfilt(butter(2,[a,b] if b else a,"band" if b else k,fs=SR,output="sos"),x)
def place(L,x,at,g=1.,pan=0.):
    i=int(at*SR)
    if i<0: x=x[-i:]; i=0
    n=min(len(x),N-i)
    if n>0: L[0,i:i+n]+=x[:n]*g*np.cos((pan+1)*np.pi/4)*1.2; L[1,i:i+n]+=x[:n]*g*np.sin((pan+1)*np.pi/4)*1.2
r=int(2.6*SR); ir=np.stack([filt(rng.normal(0,1,r),2800)*np.exp(-np.arange(r)/SR*2.3) for _ in (0,1)]); ir/=np.sqrt((ir**2).sum(1,keepdims=True)); hz=lambda m:440*2**((m-69)/12)
mus=np.zeros((2,N)); dry=np.zeros((2,N))
AC,da,mot=(([[38,45,50,53],[34,41,50,53],[36,43,48,51]],5.2,[69,65,62,64]) if D=="A" else ([[35,42,50,54],[31,43,50,55],[33,40,49,52]],5.0,[66,62,59,61]))
x=0;i=0
while x<T:
    d=da+2.4; m=int(d*SR); q=np.arange(m)/SR; e=np.clip(q/1.4,0,1)*np.clip((d-q)/2.4,0,1)
    for k,nn in enumerate(AC[i%3]):
        for c in (0,1): f=hz(nn)*(1+(.0009 if c else -.0009)); o=sum(np.sin(2*np.pi*f*h*q+k*h+c)/h**1.6 for h in (1,2,3,4))*e*(.055 if k else .09); j=int(x*SR); n=min(m,N-j); mus[c,j:j+n]+=o[:n]
    for k in (0,1): q=np.arange(4*SR)/SR; f=hz(mot[(2*i+k)%4]); place(dry,sum(np.sin(2*np.pi*f*h*q)*np.exp(-q*(.9+.5*h))/h**1.2 for h in range(1,7))*np.clip(q/.004,0,1),x+.3+k*da*.5,.06,.3*(-1)**k)
    x+=da;i+=1
q=np.arange(int(.5*SR))/SR; pu=np.sin(2*np.pi*(46*q+5*(1-np.exp(-q*30))))*np.exp(-q*11); x=0.
while x<J["lignes"][-1]["deb"]: place(dry,pu,x,.20); place(dry,pu,x+.27,.11); x+=1.05 if D=="A" else 1.18
q=np.arange(int(2.4*SR))/SR; im=np.sin(2*np.pi*(38*q+18*(1-np.exp(-q*9))))*np.exp(-q*2.3)+.25*filt(rng.normal(0,1,len(q)),500)*np.exp(-q*9)
def montee(d): q=np.arange(int(d*SR))/SR; return filt(rng.normal(0,1,len(q)),300,1600)*(q/d)**3
fr=("a","c","f","h","j") if D=="A" else ("a","c","e","f","i","k")
for n in fr: place(dry,im,P[n]["deb"],.26)
for n in fr[1:]: place(dry,montee(.9),P[n]["deb"]-.9,.13)
for p in J["plans"][1:]: m=int(.36*SR); place(dry,filt(rng.normal(0,1,m),500,3500)*np.hanning(m)**2,p["deb"]-.18,.05,rng.uniform(-.5,.5))
if D=="A":
    q=np.arange(int(.006*SR))/SR; p=P["j"]
    for u in np.sort(rng.uniform(0,1,70)): place(dry,np.exp(-q*900)*np.sin(2*np.pi*2600*q),p["deb"]+.6+u**.8*4,rng.uniform(.05,.12),.3)
else:
    r2=np.random.default_rng(4); z=filt(r2.normal(0,1,int(9*SR)),900,6500)
    for p in J["plans"]:
        if p["img"] in ("v_mur","v_tvneige"): m=int((p["fin"]-p["deb"])*SR); place(dry,z[:m]*np.clip(np.minimum(np.arange(m),m-np.arange(m))/SR/.05,0,1),p["deb"],.045 if p["img"]=="v_mur" else .11)
        if p["img"]=="v_mag":
            q=np.arange(int(.09*SR))/SR; clac=filt(r2.normal(0,1,len(q)),300,2600)*np.exp(-q*70)
            for d_,g_ in ((.25,.5),(1.1,.35),(1.6,.8),(1.75,.6)): place(dry,clac,p["deb"]+d_,g_*.6)
for p in J["plans"]:
    if p["img"]=="ombre":
        for n in range(1,5): m=int(.10*SR); place(dry,filt(rng.normal(0,1,m),400,7000)*np.linspace(1,.2,m),p["deb"]+n*(p["fin"]-p["deb"])/5,.16); place(dry,im[:int(.8*SR)],p["deb"]+n*(p["fin"]-p["deb"])/5,.08+.04*n)
w=np.stack([fftconvolve((mus*.25+dry*.6)[c],ir[c])[:N] for c in (0,1)]); lit=np.stack([filt(mus[c],1700) for c in (0,1)])+dry*.8+w*.5
v=np.zeros(N)
for p in J["lignes"]:
    a,sr=sf.read(f"{D}/voix/{p['n']}.wav"); a=np.interp(np.arange(int(len(a)*SR/sr))*sr/SR,np.arange(len(a)),a); i=int(p["voix"]*SR); n=min(len(a),N-i); v[i:i+n]+=a[:n]
v=filt(v,75,k="high"); v=v+.3*filt(v,90,240)+.14*filt(v,3200,7500); v=desser(v); e=np.sqrt(np.maximum(filt(v*v,14),1e-9)); ref=np.sqrt((v[np.abs(v)>.02]**2).mean()); v*=np.minimum(1,(ref/np.maximum(e,ref*.2))**.4); v/=np.sqrt((v[np.abs(v)>.02]**2).mean())
en=np.repeat(np.convolve(np.abs(v)[::480],np.ones(20)/20,"same"),480)[:N]; en=np.pad(en,(0,N-len(en))); pa=np.clip(filt((en>.12)*1.,1.8),0,1); lit/=np.sqrt((lit**2).mean()); GA=dict(a=1.5,b=-1,c=0,d=-1.5,e=1.5,f=-3,g=0,h=-3,i=1.5,j=-1,k=1.5,l=-2); xs=[];ys=[]
for p in J["lignes"]: xs+=[p["deb"]+.1,p["fin"]-.1]; ys+=[1.2*GA[p["n"]]]*2
rel=10**(np.interp(t,xs,ys)/20); mix=v*.14*rel+lit*rel**.5*10**(-12.5*pa/20)*.14; pj=P["j"]; v0=pj["voix"]+1.05; v1=P["k"]["voix"]-.12; coupe=1-np.clip((t-v0)/.02,0,1)*np.clip((v1-t)/.02,0,1); mix=v*.14*rel+(mix-v*.14*rel)*coupe; mix*=np.clip((T-t)/.05,0,1); sf.write(D+"/mix.wav",np.tanh(mix).T,SR)
