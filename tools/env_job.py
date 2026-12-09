import json,os,urllib.request,subprocess,sys
subprocess.run([sys.executable,"-m","pip","install","-q","demucs","soundfile"],check=True)
P=["encore", "thin-ice", "louder-than-you", "second-chair", "unwritten", "golden-boy", "fiesta-heart", "sleepyhead", "spotlight", "sweet-like-sugar", "born-for-the-crown", "copycat", "the-song-i-cant-play", "cant-tell-a-lie", "sanctuary", "spirit-night-out", "dissonance", "sing-for-me", "be-still", "the-hush"]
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
    print("ENV",sid,"".join(chr(48+int(v*9.99)) for v in db),flush=True)
print("ALLDONE",flush=True)
