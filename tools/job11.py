import json,os,urllib.request,subprocess,sys
IDS=os.environ.get("IDS","").split(",")
PITCH=os.environ.get("PITCH","")=="1"
subprocess.run([sys.executable,"-m","pip","install","-q","faster-whisper","demucs","soundfile"]+(["librosa"] if PITCH else []),check=True)
site=json.loads(urllib.request.urlopen("https://raw.githubusercontent.com/AgMirage/encore-academy/main/data/site.json").read())
try: site["songs"]+=json.loads(urllib.request.urlopen("https://raw.githubusercontent.com/AgMirage/encore-academy/main/data/spares.json").read())["songs"]
except Exception as e: print("no spares",e)
os.makedirs("/tmp/a",exist_ok=True)
P={}
for s in site["songs"]:
    if s["id"] in IDS:
        P[s["id"]]=" ".join(l["l"] for l in s["lines"] if "l" in l)[:800]
        urllib.request.urlretrieve("https://raw.githubusercontent.com/AgMirage/encore-academy/main/audio/"+s["id"]+".mp3","/tmp/a/"+s["id"]+".mp3")
r=subprocess.run([sys.executable,"-m","demucs","--two-stems=vocals","-n","htdemucs","-d","cuda","-o","/tmp/sep"]+["/tmp/a/"+s+".mp3" for s in P],capture_output=True,text=True)
print("demucs rc",r.returncode,flush=True)
import numpy as np, soundfile as sf
from faster_whisper import WhisperModel
m=WhisperModel("large-v3",device="cuda",compute_type="float16")
for sid,pr in P.items():
    f="/tmp/sep/htdemucs/"+sid+"/vocals.wav"
    x,sr=sf.read(f)
    if x.ndim>1: x=x.mean(axis=1)
    hop=int(sr*0.04); n=len(x)//hop
    rms=np.sqrt(np.mean(x[:n*hop].reshape(n,hop)**2,axis=1)+1e-12)
    E=[int(v*9.99) for v in np.clip((20*np.log10(rms)+60)/60,0,1)]
    on=[i for i in range(3,len(E)) if E[i]>=4 and E[i-1]<4 and E[i-2]<4 and E[i-3]<4]
    print("ONSETS",sid," ".join(map(str,on)),flush=True)
    segs,_=m.transcribe(f,word_timestamps=True,initial_prompt=pr,language="en",vad_filter=False,condition_on_previous_text=False,beam_size=5)
    W=[[round(w.start,2),round(w.end,2),w.word.strip()] for s in segs for w in (s.words or [])]
    if PITCH:
        import librosa
        y=librosa.resample(x.astype(np.float32),orig_sr=sr,target_sr=16000)
        f0,vf,_=librosa.pyin(y,fmin=80,fmax=1100,sr=16000,hop_length=320)
        t=np.arange(len(f0))*0.02
        for w in W:
            sel=(t>=w[0])&(t<=w[1])&vf
            w.append(int(np.nanmedian(f0[sel])) if sel.sum()>2 else 0)
        # also raw pitch track (voiced, 0.1s steps) for the bridge region
        tr=[]
        for a in np.arange(110,135,0.1):
            sel=(t>=a)&(t<a+0.1)&vf
            tr.append(int(np.nanmedian(f0[sel])) if sel.sum()>0 else 0)
        print("TRACK",sid," ".join(map(str,tr)),flush=True)
    print("RESULT",sid,json.dumps(W,separators=(",",":")),flush=True)
print("ALLDONE",flush=True)
