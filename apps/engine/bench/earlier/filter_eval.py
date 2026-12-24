import sys,json,itertools,numpy as np; sys.path[:0]=["tools","app"]; import mir_eval.transcription as T, soundfile as sf
h=lambda x:440*2**((np.array([q[2] for q in x],float)-69)/12); iv=lambda x:np.array([q[:2] for q in x],float)
def f1(t,p): return T.precision_recall_f1_overlap(iv(t),h(t),iv(p),h(p),offset_ratio=None)[:3] if p else (0,0,0)
from notes_worker import melody
R=[(tuple(a),b,c) for a,b,c in json.load(open("out/filter.json"))]; tr={a[:2]:json.load(open(f"out/{a[0]}/{a[1]}_truth.json")) for a,_,_ in R}
def solo(a): return a[1]%2==0 if a[0]=="bench" else a[1]%4<2
keep=lambda N,v,r,l:[n for n in N if n[3]>=v and n[5]>=r and n[6]>=l]
res=[]
for v,r,l in itertools.product((.3,.4,.5,.6),(0,.2,.3,.4,.5,.6),(-99,-25,-20,-15,-12)):
    res.append((np.mean([f1(tr[a[:2]],keep(b,v,r,l))[2] for a,b,_ in R if a[0]=="tune"]),v,r,l))
res.sort(reverse=True); print("best on tuning mixes",[tuple(round(float(q),2) for q in x) for x in res[:5]]); base=[x for x in res if x[1:]==(.3,0,-99)][0]; print("no filter",round(float(base[0]),2)); _,v,r,l=res[0]
for k in ("mega","deformer"):
    for lab,want in (("solo",True),("section",False)):
        Q=[(a,b,c) for a,b,c in R if a[0]=="bench" and a[2]==k and solo(a)==want]
        m=lambda F:" ".join(f"{x:.2f}" for x in np.mean([f1(tr[a[:2]],F(b,c)) for a,b,c in Q],0))
        L=lambda N,c:melody([[n[0],n[1],n[2],n[3]] for n in N],np.array(c))
        print(f"TEST {k:9}{lab:8} all: before {m(lambda b,c:b)} | after {m(lambda b,c:keep(b,v,r,l))}"+(f"  || line: before {m(lambda b,c:L(b,c))} | after {m(lambda b,c:L(keep(b,v,r,l),c))}" if want else ""))
sdr=lambda r,e:10*np.log10((r**2).sum()/((r-e)**2).sum())
for i in range(6):
    H,A,B=[sf.read(f"out/bench/{i}_{k}.wav")[0] for k in ("horns","mega","deformer")]; print(i,"mega",round(sdr(H,A),1),"deformer",round(sdr(H,B[:len(H)]),1),"average",round(sdr(H,(A+B[:len(H)])/2),1))
