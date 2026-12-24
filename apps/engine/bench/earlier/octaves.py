"""Are stacked octaves real? Compares pan and strength of odd (lower note only) vs even (shared) harmonics."""
import json, numpy as np, soundfile as sf, collections
N="C C# D Eb E F F# G Ab A Bb B".split(); nm=lambda n:N[n%12]+str(n//12-1)
for tag,d in (("Wongel horns","out/wongel/10s/deformer_m/wind"),("Lemelkam horns","out/lemelkam/70s/deformer_m/wind"),("Lemelkam krar","out/lemelkam/0s/deformer_m/krar"),("Telala keys","out/telala/80s/deformer_m/keys")):
    y,sr=sf.read(d+".wav"); ev=[x for x in json.load(open(d+".json" if not d.endswith("krar") else d+".pluck.json")) if x[3]>=.3]
    grid=np.arange(0,10,.02); poly=[[n for a,b,n,v in ev if a<=t<b] for t in grid]; on=[p for p in poly if p]
    st=collections.Counter("one note" if len(p)==1 else "octaves only" if len({n%12 for n in p})==1 else "different notes" for p in on)
    print(f"\n{tag}: {len(ev)} notes;", {k:f"{100*v/len(on):.0f}%" for k,v in st.items()})
    rows=[]
    for a,b,n,v in ev:
        up=[x for x in ev if x[2]==n+12 and min(b,x[1])-max(a,x[0])>.08]
        if not up: continue
        s,e=max(a,up[0][0]),min(b,up[0][1]); seg=y[int(s*sr):int(e*sr)]
        if len(seg)<3000: continue
        w=np.hanning(len(seg))[:,None]; F=np.abs(np.fft.rfft(seg*w,65536,axis=0)); f0=440*2**((n-69)/12); hz=sr/65536
        def amp(k): c=int(f0*k/hz); r=max(3,int(c*.02)); return F[c-r:c+r+1].max(0)
        H=np.array([amp(k) for k in range(1,9)]); m=20*np.log10(H.mean(1)+1e-9); pan=(H[:,1]-H[:,0])/(H.sum(1)+1e-9)
        even_over=np.mean([m[k]-(m[k-1]+m[k+1])/2 for k in (1,3,5)])   # 2nd,4th,6th vs their odd neighbours
        floor=20*np.log10(np.median(F.mean(1)[int(100/hz):int(3000/hz)])+1e-9)
        rows.append((m[0]-floor,m[2]-floor,even_over,pan[[0,2,4]].mean(),pan[[1,3,5]].mean()))
    if rows:
        r=np.array(rows); print(f"  {len(r)} octave pairs | lower note: fundamental {np.median(r[:,0]):.0f} dB and 3rd harmonic {np.median(r[:,1]):.0f} dB above noise | even harmonics stand {np.median(r[:,2]):+.1f} dB above odd neighbours ({100*(r[:,2]>3).mean():.0f}% of pairs >3 dB) | pan odd {np.median(r[:,3]):+.2f} even {np.median(r[:,4]):+.2f}")
