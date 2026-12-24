"""Note filter: keep a note only if the stem owns enough of the mix's energy at that pitch and it is loud enough within the stem."""
import sys,json,os,logging,itertools; sys.path[:0]=["app","tools"]
import numpy as np, soundfile as sf, librosa
from concurrent.futures import ProcessPoolExecutor
logging.disable(logging.WARNING)
import notes_worker as nw
def feats(a):
    d,i,k=a; stem=f"out/{d}/{i}_{k}.wav"; j=f"out/{d}/bp_{i}_{k}.json"
    if not os.path.exists(j): nw.detect({"wav":stem,"json":j,"pluck":False})
    N=json.load(open(j))["all"]; S,M=[np.abs(librosa.stft(librosa.load(p,sr=22050)[0],n_fft=4096,hop_length=512))**2 for p in (stem,f"out/{d}/{i}_mix.wav")]
    y=librosa.load(stem,sr=22050)[0]; att=[float(x) for x in librosa.onset.onset_detect(y=y,sr=22050,units="time")]
    fr=22050/512; bw=22050/4096; out=[]
    def e(X,s,t,n,h):
        f=440*2**((n-69)/12)*h; b=int(round(f/bw)); w=max(1,int(f*.03/bw)); return X[max(0,b-w):b+w+1,int(s*fr):max(int(s*fr)+1,int(t*fr))].sum()/max(1,int(t*fr)-int(s*fr))
    for s,t,n,v in N:
        hs=[(e(S,s,t,n,h),e(M,s,t,n,h)) for h in (1,2,3)]; out.append([s,t,n,v,hs[0][0]/(hs[0][1]+1e-9),sum(a for a,_ in hs)/(sum(b for _,b in hs)+1e-9),10*np.log10(sum(a for a,_ in hs)+1e-9)])
    top=np.percentile([o[6] for o in out],90) if out else 0
    for o in out: o[6]-=top
    return (d,i,k),out,att
if __name__=="__main__":
    J=[("tune",i,"mega") for i in range(12)]+[("bench",i,k) for i in range(6) for k in ("mega","deformer")]
    with ProcessPoolExecutor(6) as p: R=list(p.map(feats,J))
    json.dump([[list(a),b,c] for a,b,c in R],open("out/filter.json","w")); print(len(R))
