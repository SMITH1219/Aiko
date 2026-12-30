import os,soundfile as sf
from kokoro_onnx import Kokoro
c=os.path.expanduser("~/.cache/kokoro/"); k=Kokoro(c+"kokoro-v1.0.int8.onnx",c+"voices-v1.0.bin")
MOT={"1994":"nineteen ninety-four","14,":"fourteenth,","1996":"nineteen ninety-six","1992":"nineteen ninety-two","2009":"two thousand nine","2015":"twenty fifteen","2016":"twenty sixteen","2017":"twenty seventeen"}
PH={"kˈæzɑːm":"kəzˈɑːm","ʃˈækwɪl":"ʃəkˈiːl","ɹˈoʊdɪdʒɚ":"ɹˈoʊdɪɡɚ"}
for l in open("texte.txt"):
    n,p,i,t=l.strip().split("|"); o=f"voix/{n}.wav"; h=o+".t"
    if os.path.exists(o) and open(h).read()==t: continue
    s=t
    for a,b in MOT.items(): s=s.replace(a,b)
    f=k.tokenizer.phonemize(s,"en-us")
    for a,b in PH.items(): f=f.replace(a,b)
    x,sr=k.create(f,voice="am_michael",speed=1.10,lang="en-us",is_phonemes=True); sf.write(o,x,sr); open(h,"w").write(t)
print("ok")
