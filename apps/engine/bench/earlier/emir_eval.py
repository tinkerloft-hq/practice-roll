import csv,json,sys,collections,numpy as np
from pathlib import Path
from itertools import combinations
sys.path.insert(0,"app"); import theory
K=["Tizita","Bati","Ambassel","Anchihoye"]; rows=[]
for k,f,sp in csv.reader(open("out/emir.csv")):
    j=Path("out/emir_json")/(f[:-4]+".json")
    if not j.exists(): continue
    d=json.loads(j.read_text())
    if len(d["all"])<20: continue
    dur=max(x[1] for x in d["all"]); ln=d["line"]; ends=[(n,min(e-s,1.5)) for (s,e,n),nx in zip(ln,ln[1:]+[[dur+5,0,0]]) if nx[0]-e>.25]
    cues=[theory.share(ends) if ends else [1/12]*12, theory.share((x[2],(x[1]-x[0])*x[3]) for x in d["all"] if x[1]-x[0]>.6) , theory.share((x[2],1) for x in d["all"] if x[2]<np.percentile([y[2] for y in d["all"]],20)+1)]
    rows.append((k,sp,np.array(theory.profile(d["all"])),np.mean([c for c in cues if sum(c)],0),f))
print("usable",collections.Counter((r[0],r[1]) for r in rows))
z=lambda v:(v-v.mean())/(v.std()+1e-9); rot=lambda v,h:np.roll(v,-h)
def rule(p,c):
    five=max(combinations(range(12),5),key=lambda q:sum(p[i] for i in q)); n=theory.names(five)
    return max(n,key=lambda x:c[x["home"]])["name"].split()[0] if n else None
def shape_score(p,c,lam,shapes): # best kiñit by template fit plus home evidence
    best=max(((np.dot(z(p),z(np.isin(np.arange(12),[(h+i)%12 for i in s]).astype(float)))/12+lam*c[h],nm.split()[0]) for s,nm in shapes.items() for h in range(12))); return best[1]
def learn(tr,lam,it=15,seed=0):
    T={}
    init={"Tizita":[(0,2,4,7,9),(0,2,3,7,8)],"Bati":[(0,4,5,7,11),(0,3,5,7,10)],"Ambassel":[(0,1,5,7,8)],"Anchihoye":[(0,1,5,6,9)]}
    for k in K:
        ts=[np.isin(np.arange(12),s).astype(float)/5 for s in init[k]]
        for _ in range(it):
            g=[[] for _ in ts]
            for r in tr:
                if r[0]!=k: continue
                s,h,m=max((np.dot(z(rot(r[2],h)),z(t))/12+lam*r[3][h],h,m) for h in range(12) for m,t in enumerate(ts)); g[m].append(rot(r[2],h))
            ts=[(np.sum(x,0)+2*t)/(len(x)+2) if x else t for x,t in zip(g,ts)]
        T[k]=ts
    return T
def pred(T,r,lam): return max((np.dot(z(rot(r[2],h)),z(t))/12+lam*r[3][h],k) for k in K for t in T[k] for h in range(12))[1]
tr=[r for r in rows if r[1]=="tune"]; te=[r for r in rows if r[1]=="held"]; acc=lambda f,S:np.mean([f(r)==r[0] for r in S])
print("strict rule: tune %.0f%% held %.0f%% | no kiñit named on %.0f%%"%(100*acc(lambda r:rule(r[2],r[3]),tr),100*acc(lambda r:rule(r[2],r[3]),te),100*np.mean([rule(r[2],r[3]) is None for r in rows])))
def cv(lam):
    ok=[]
    for i in range(5):
        a=[r for n,r in enumerate(tr) if n%5!=i]; b=[r for n,r in enumerate(tr) if n%5==i]; T=learn(a,lam); ok+=[pred(T,r,lam)==r[0] for r in b]
    return np.mean(ok)
L=[0,.5,1,2,4]; c1={l:acc(lambda r:shape_score(r[2],r[3],l,theory.SHAPES),tr) for l in L}; c2={l:cv(l) for l in L}; b1=max(L,key=c1.get); b2=max(L,key=c2.get)
print("best-fit shapes, tune:",{k:round(float(v),2) for k,v in c1.items()},"-> held %.0f%%"%(100*acc(lambda r:shape_score(r[2],r[3],b1,theory.SHAPES),te)))
T=learn(tr,b2); print("learned, tune CV:",{k:round(float(v),2) for k,v in c2.items()},"-> held %.0f%%"%(100*acc(lambda r:pred(T,r,b2),te)))
for nm,fn in (("best-fit shapes",lambda r:shape_score(r[2],r[3],b1,theory.SHAPES)),("learned",lambda r:pred(T,r,b2))):
    print(nm,"held confusion:"); [print("  ",k,dict(collections.Counter(fn(r) for r in te if r[0]==k))) for k in K]
for k in K: print(k,[" ".join(f"{100*x/t.sum():.0f}" for x in t) for t in T[k]])
semi=lambda p:sum(p[i]*p[(i+1)%12] for i in range(12)); print("semitone content by class:",{k:round(float(np.mean([semi(r[2]) for r in rows if r[0]==k])),3) for k in K})
anh=[tuple(x) for x in [[(h+i)%12 for i in (0,2,4,7,9)] for h in range(12)]]; print("five notes without semitones, by label:",collections.Counter(r[0] for r in rows if any(set(max(combinations(range(12),5),key=lambda q:sum(r[2][i] for i in q)))==set(a) for a in anh)))
