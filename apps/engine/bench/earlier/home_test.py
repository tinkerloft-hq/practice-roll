"""Independent home-note cues for the three songs, on the notes the app already has."""
import json, glob, numpy as np, sys
sys.path.insert(0,"app"); import theory
N="C C# D Eb E F F# G Ab A Bb B".split()
def top(h,k=4): return " ".join(f"{N[i]} {100*h[i]:.0f}" for i in np.argsort(-np.array(h))[:k])
norm=lambda h: np.array(h)/max(sum(h),1e-9)
for f in glob.glob("app/data/*/song.json"):
    s=json.load(open(f)); d=f[:-9]+"stems/"; st={x["id"]:json.load(open(d+x["id"]+".json")) for x in s["stems"] if x["notes"]}; dur=s["duration"]
    v=[x for x in st["vocals"] if x[1]-x[0]>.12]; ends=[(a,b[0]-a[1]) for a,b in zip(v,v[1:]+[[dur+5,0,0,0]])]
    print("\n"+s["title"], s["scale"]["notes"])
    for gap in (.4,1,2): print(f"  phrase ends, gap>{gap}s:",sum(g>gap for _,g in ends),top(norm(np.bincount([a[2]%12 for a,g in ends if g>gap],[min(a[1]-a[0],1.5) for a,g in ends if g>gap],12))))
    b=st.get("bass"); 
    if b: 
        at=[max((x for x in b if x[0]<=a[1]+.1 and x[1]>=a[1]-.4),key=lambda x:x[3],default=None) for a,g in ends if g>1]
        print("  bass under phrase ends:",top(norm(np.bincount([x[2]%12 for x in at if x],None,12))))
        lowest=[x for x in b if x[2]<45]; print("  bass overall:",top(theory.profile(lowest)))
    inst=[x for k in ("other","guitar","piano","bass") for x in st.get(k,[])]
    print("  last 12 s of the band:",top(theory.profile([x for x in inst if x[0]>dur-14])),"| longest notes:",top(theory.profile([x for x in inst+v if x[1]-x[0]>.8])))
