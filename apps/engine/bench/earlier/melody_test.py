"""Reduce note events to one line and check it against an independent single-pitch tracker (pYIN)."""
import json, numpy as np, librosa, sys
HOP=.01
def melody(ev, dur, jump=.06, rest=.12):
    """Viterbi over pitch: one note at a time, preferring strong notes, octave support and small steps."""
    n=int(dur/HOP); S=np.zeros((n,128))
    for a,b,p,v in ev: S[int(a/HOP):int(b/HOP),p]=np.maximum(S[int(a/HOP):int(b/HOP),p],v)
    act=np.where(S.any(0))[0]; lo,hi=act.min(),act.max(); X=S[:,lo:hi+1]
    sup=X.copy(); sup[:,:-12]+=.35*X[:,12:]; sup[:,12:]+=.35*X[:,:-12]; sup[X==0]=0
    med=np.average(np.arange(lo,hi+1),weights=X.sum(0)); reg=-.012*np.abs(np.arange(lo,hi+1)-med)
    E=np.where(X>0,sup+reg,-1.5); E=np.hstack([np.full((n,1),rest),E]); K=E.shape[1]   # state 0 = silence
    pit=np.arange(lo,hi+1); D=np.full((K,K),.25); D[1:,1:]=np.minimum(.9,.25+jump*np.abs(pit[:,None]-pit[None])); np.fill_diagonal(D,0)
    C=E[0].copy(); back=np.zeros((n,K),int)
    for t in range(1,n): M=C[:,None]-D; back[t]=M.argmax(0); C=M.max(0)+E[t]
    s=int(C.argmax()); path=np.zeros(n,int)
    for t in range(n-1,-1,-1): path[t]=s; s=back[t,s]
    return np.where(path>0,path-1+lo,0)
if __name__=="__main__":
    for tag,d,sfx in (("Wongel horns","out/wongel/10s/deformer_m/wind",".json"),("Lemelkam horns","out/lemelkam/70s/deformer_m/wind",".json"),("Lemelkam krar","out/lemelkam/0s/deformer_m/krar",".pluck.json")):
        y,sr=librosa.load(d+".wav",sr=22050); ev=[x for x in json.load(open(d+sfx)) if x[3]>=.3]
        m=melody(ev,10); f,vo,pr=librosa.pyin(y,fmin=80,fmax=1200,sr=sr,hop_length=220); t=np.arange(len(f))*220/sr
        p=np.where(vo&(pr>.3),np.round(librosa.hz_to_midi(np.nan_to_num(f,nan=100))),0).astype(int); mm=m[np.minimum((t/HOP).astype(int),len(m)-1)]
        k=(p>0)&(mm>0); print(tag,"| both sounding",f"{k.mean():.0%}","| same note name",f"{(p[k]%12==mm[k]%12).mean():.0%}","| same octave too",f"{(p[k]==mm[k]).mean():.0%}")
