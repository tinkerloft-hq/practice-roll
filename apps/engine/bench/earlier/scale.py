"""Best five-note set per song from note events, with no kiñit templates assumed. scale.py <name>:<t0>-<t1>..."""
import sys, json, itertools, collections
N="C C# D Eb E F F# G Ab A Bb B".split()
SH={(0,2,4,7,9):"Tizita major",(0,2,3,7,8):"Tizita minor",(0,4,5,7,11):"Bati major",(0,3,5,7,10):"Bati minor",(0,1,5,7,8):"Ambassel",(0,1,5,6,9):"Anchihoye"}
def hist(f,a,b,lo=0,hi=128):
    h=[0]*12
    for s,e,n,v in json.load(open(f)):
        if a<=s<b and lo<=n<hi: h[n%12]+=(e-s)*v
    t=sum(h) or 1; return [x/t for x in h]
def names(p): return [f"{N[r]} {SH[k]}" for r in range(12) for k in [tuple(sorted((x-r)%12 for x in p))] if k in SH]
for a in sys.argv[1:]:
    name,_,rng=a.partition(":"); a0,b0=(map(float,rng.split("-")) if rng else (0,9e9))
    print(f"\n== {name} {rng}"); tot=[0]*12
    for st in ("bass","other","guitar","piano","vocals"):
        h=hist(f"out/{name}/demucs_full/{st}.json",a0,b0,0,57 if st=="bass" else 128); tot=[x+y for x,y in zip(tot,h)]
        print(f"{st:7}"," ".join(f"{N[i]} {100*h[i]:.0f}" for i in sorted(range(12),key=lambda i:-h[i])[:8]))
    t=sum(tot)
    for p in sorted(itertools.combinations(range(12),5),key=lambda p:-sum(tot[i] for i in p))[:3]:
        print(f"  {100*sum(tot[i] for i in p)/t:.0f}% in", " ".join(N[i] for i in p), "->", ", ".join(names(p)) or "no kiñit shape")
