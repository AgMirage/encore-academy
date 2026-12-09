import json,os,urllib.request,subprocess,sys
subprocess.run([sys.executable,"-m","pip","install","-q","demucs","soundfile"],check=True)
P=["encore"]
os.makedirs("/tmp/a",exist_ok=True)
for sid in P: urllib.request.urlretrieve("https://raw.githubusercontent.com/AgMirage/encore-academy/main/audio/"+sid+".mp3","/tmp/a/"+sid+".mp3")
r=subprocess.run([sys.executable,"-m","demucs","--two-stems=vocals","-n","htdemucs","-d","cuda","-o","/tmp/sep"]+["/tmp/a/"+s+".mp3" for s in P],capture_output=True,text=True)
print("demucs rc",r.returncode,flush=True)
import numpy as np, soundfile as sf
for sid in P:
    f="/tmp/sep/htdemucs/"+sid+"/vocals.wav"
    if not os.path.exists(f): print("NOV",sid,flush=True); continue
    x,sr=sf.read(f)
    if x.ndim>1: x=x.mean(axis=1)
    hop=int(sr*0.04); n=len(x)//hop
    r=np.sqrt(np.mean(x[:n*hop].reshape(n,hop)**2,axis=1)+1e-12)
    db=np.clip((20*np.log10(r)+60)/60,0,1)
    e="".join(chr(48+int(v*9.99)) for v in db)
    E=[ord(c)-48 for c in e]
    on=[i for i in range(3,len(E)) if E[i]>=4 and E[i-1]<4 and E[i-2]<4 and E[i-3]<4]
    print("NFRAMES",len(E),flush=True)
    print("ONSETS",sid," ".join(map(str,on)),flush=True)
    print("CHECK",sum(on),len(on),flush=True)
print("ALLDONE",flush=True)
