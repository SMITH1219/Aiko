import sys,numpy as np,subprocess,soundfile as sf,re
f=sys.argv[1]; subprocess.run(["ffmpeg","-v","error","-y","-i",f,"-ac","2","-ar","48000","/tmp/m.wav"]); x,sr=sf.read("/tmp/m.wav",dtype="float32"); m=x.mean(1)
e=subprocess.run(["ffmpeg","-hide_banner","-nostats","-i","/tmp/m.wav","-af","ebur128=peak=true","-f","null","-"],capture_output=True,text=True).stderr
s=np.array([float(v) for v in re.findall(r"S:\s*(-?[\d.]+)",e)]); I=re.findall(r"I:\s*(-?[\d.]+) LUFS",e)[-1]; R=re.findall(r"LRA:\s*([\d.]+) LU",e)[-1]; P=re.findall(r"Peak:\s*(-?[\d.]+)",e)[-1]
W=sr; C=[];B=[]
for i in range(0,len(m)-W,W):
    a=np.abs(np.fft.rfft(m[i:i+W]*np.hanning(W)))**2; fr=np.fft.rfftfreq(W,1/sr); k=a.sum()
    if k>1e-3: C.append((np.sqrt(a)*fr)[fr<8000].sum()/np.sqrt(a)[fr<8000].sum()); B.append(a[fr<150].sum()/k)
d=np.abs(np.diff(m)); print(f"I {I} LRA {R} crete {P} | centre {np.median(C):.0f} Hz | graves {np.median(B):.2f} | clics {int((d>.55).sum())} | sature {int((np.abs(x)>.985).sum())} | stereo {np.corrcoef(x[:,0],x[:,1])[0,1]:.2f} | court terme p10/p90 {np.percentile(s[s>-60],10):.1f}/{np.percentile(s[s>-60],90):.1f}")
