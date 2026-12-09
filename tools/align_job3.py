import json,os,urllib.request,subprocess,sys
subprocess.run([sys.executable,"-m","pip","install","-q","faster-whisper","demucs","soundfile"],check=True)
P=json.loads("{\"encore\": \"Woke up with a song in my hands Something that was never there before A voice in the strings said \\\"finally, We've been waiting forty years or more\\\" Silver queens and crimson rivals Everybody fighting for the stage Let them grade me low and laugh They haven't read the final page When the silence comes to swallow the light We play\"}")
os.makedirs("/tmp/a",exist_ok=True)
for sid in P:
    urllib.request.urlretrieve("https://raw.githubusercontent.com/AgMirage/encore-academy/main/audio/"+sid+".mp3","/tmp/a/"+sid+".mp3")
print("downloaded",flush=True)
r=subprocess.run([sys.executable,"-m","demucs","--two-stems=vocals","-n","htdemucs","-d","cuda","-o","/tmp/sep","--mp3"]+["/tmp/a/"+s+".mp3" for s in P],capture_output=True,text=True)
print("demucs rc",r.returncode,r.stderr[-1500:],flush=True)
from faster_whisper import WhisperModel
m=WhisperModel("large-v3",device="cuda",compute_type="float16")
for sid,pr in P.items():
    f="/tmp/sep/htdemucs/"+sid+"/vocals.mp3"
    if not os.path.exists(f): print("NOVOCALS",sid,flush=True); f="/tmp/a/"+sid+".mp3"
    segs,_=m.transcribe(f,word_timestamps=True,initial_prompt=pr,language="en",vad_filter=False,condition_on_previous_text=False,beam_size=5)
    W=[[round(w.start,2),round(w.end,2),w.word.strip()] for s in segs for w in (s.words or [])]
    print("RESULT",sid,json.dumps(W,separators=(",",":")),flush=True)
print("ALLDONE",flush=True)
