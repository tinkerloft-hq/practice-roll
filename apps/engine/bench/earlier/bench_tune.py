import json,glob,os,sys,numpy as np; sys.path.insert(0,"tools"); from bench_score import f1,truth
def fuse(r,thr,shift=0.,strict=True):
    votes=[tuple(v) for v in r["votes"]]; live=r["live"]; win=r["win"]; G=[]
    for v in sorted(votes,key=lambda v:(v[2],v[0])):
        if G and G[-1][-1][2]==v[2] and v[0]-np.median([u[0] for u in G[-1]])<.07: G[-1].append(v)
        else: G.append([v])
    o=[]; st=dict((i,s) for s,i in live)
    for g in G:
        on=np.median([v[0] for v in g]); can=sum(s+.06<on<s+win-.03 for s in st.values()); hit=len({v[3] for v in g if st[v[3]]+.06<v[0]<st[v[3]]+win-.03})
        if can and hit/can>=thr: e=[v[1] for v in g if not v[4]] or [max(v[1] for v in g)]; o.append([on+shift,max(np.median(e),on+.05)+shift,g[0][2]])
    return [x for x in o if x[0]>=0]
if __name__=="__main__":
    R={k:{int(os.path.basename(w)[0]):r for f in glob.glob(f"out/bench/v_{k}_?.raw.json") for w,r in json.load(open(f)).items()} for k in ("horns","mega","deformer")}
    for k,D in R.items():
        if not D: continue
        for i,r in sorted(D.items()): 
            p=fuse(r,.4); d=[min((q[0]-a for q in p if q[2]==n),key=abs) for a,b,n in truth[i] if any(q[2]==n for q in p)]; d=[x for x in d if abs(x)<.15]; print(k,i,"bias ms",round(1000*np.median(d)) if d else None,"found",len(d),"of",len(truth[i]))
        for thr in (.2,.3,.4,.5,.6):
            print(k,thr,{s:[round(np.mean([f1(truth[i],fuse(D[i],thr,s),.05)[2] for i in ids if i in D]),2) for ids in ((0,2,4),(1,3,5))] for s in (0.,.02,.035)})
