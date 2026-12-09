import json,os,urllib.request,subprocess
subprocess.run(["pip","install","-q","faster-whisper"],check=True)
from faster_whisper import WhisperModel
P=json.loads("{\"sweet-like-sugar\": \"Hi, I'm new, I love your shoes I saved a seat right next to you I'll fix your hair, I'll hold your books I'll never mind the way you look Everybody says I'm such a dream Softest voice you've ever seen And when I play my little tune You'll do anything I want you to Climb, climb, one step at a time Your seat, your name, it's mine,\", \"fiesta-heart\": \"Lanterns on the water, music in the sand Everybody's dancing, come and take my hand I brought the guitar and I brought the wine Tonight nobody's ranking, everybody's fine They call me the party, they call me the sun The girl who makes the whole night fun But when the last song plays and the people go There's just one face I want\"}")
m=WhisperModel("large-v3",device="cuda",compute_type="float16")
for sid,pr in P.items():
    f="/tmp/"+sid+".mp3"
    urllib.request.urlretrieve("https://raw.githubusercontent.com/AgMirage/encore-academy/main/audio/"+sid+".mp3",f)
    segs,_=m.transcribe(f,word_timestamps=True,initial_prompt=pr,language="en",vad_filter=False,condition_on_previous_text=False,beam_size=5)
    W=[[round(w.start,2),round(w.end,2),w.word.strip()] for s in segs for w in (s.words or [])]
    print("RESULT",sid,json.dumps(W,separators=(",",":")),flush=True)
print("ALLDONE",flush=True)
