import sys,os,soundfile as sf
from kokoro_onnx import Kokoro
c=os.path.expanduser("~/.cache/kokoro/"); L=os.listdir(c); 0
k=Kokoro(c+"kokoro-v1.0.int8.onnx",c+"voices-v1.0.bin")
FIX={"Solotki":"So-lot-key","Campagna":"Campanya","factitial":"factishal","1974":"nineteen seventy-four","1967":"nineteen sixty-seven","1968":"nineteen sixty-eight"}
for l in open("texte.txt"):
    n,p,i,t=l.strip().split("|"); o=f"voix/{n}.wav"; h=o+".t"
    if os.path.exists(o) and open(h).read()==t: continue
    s=t
    for a,b in FIX.items(): s=s.replace(a,b)
    x,sr=k.create(s,voice="am_michael",speed=.94,lang="en-us"); sf.write(o,x,sr); open(h,"w").write(t)
print("ok")
