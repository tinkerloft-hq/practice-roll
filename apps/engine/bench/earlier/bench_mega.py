import sys,time,json,numpy as np,soundfile as sf,torch
sys.argv=["x"]; sys.path.insert(0,"tools"); import mega53 as M
torch.mps.set_per_process_memory_fraction(9*2**30/torch.mps.recommended_max_memory())
model,names=M.load("mps"); n,hop=441000,220500; win=np.hanning(n+2)[1:-1].astype("float32"); ids=[names.index(k) for k in ("wind","brass")]
def sep(x):
    pad=np.pad(x,((n,n),(0,0))).astype("float32"); L=len(x); acc=np.zeros((2,2,L)); ws=np.zeros(L)
    for s in range(-hop,L,hop):
        with torch.inference_mode(): y=model(torch.from_numpy(pad[s+n:s+2*n].T.copy())[None].to("mps"),active_stem_ids=ids)[0].cpu().numpy()
        lo,hi=max(s,0),min(s+n,L); acc[:,:,lo:hi]+=y[:,:,lo-s:hi-s]*win[lo-s:hi-s]; ws[lo:hi]+=win[lo-s:hi-s]
    return acc/ws
sdr=lambda r,e:10*np.log10((r**2).sum()/((r-e)**2).sum())
t=time.time()
for i in range(6):
    m,sr=sf.read(f"out/bench/{i}_mix.wav"); h=sf.read(f"out/bench/{i}_horns.wav")[0]; y=sep(m)
    b=sf.read(f"out/bench/{i}_backing.wav")[0]; yb=sep(b)[0].T if i in (0,3,5) else None
    sf.write(f"out/bench/{i}_mega.wav",y[0].T,sr); print(i,"wind SDR",round(sdr(h,y[0].T),2),"brass SDR",round(sdr(h,y[1].T),2),"mix itself",round(sdr(h,m),2),"horns heard in backing alone dB",None if yb is None else round(10*np.log10((yb**2).mean()/(b**2).mean()),1),flush=True)
print("seconds",round(time.time()-t))
