import json,sys
from concurrent.futures import ThreadPoolExecutor
from remotezip import RemoteZip
u="https://zenodo.org/api/records/20849469/files/01_AudioAndAnnotations.zip/content"
L=[a for a,_ in json.load(open('out/cb_list.json'))]; P=sorted({a.split('/')[1] for a in L if a.count('/')>1})[:6]
want=[a for a in L if a.split('/')[1] in P and any(a.endswith(f"/{d}{k}{e}") for k in ("01_tp","02_as","03_bar") for d,e in (("tracks/",".wav"),("annotations/","_notes.csv")))]
def get(p):
    with RemoteZip(u) as z:
        for a in want:
            if a.split('/')[1]==p:
                k=a.split('/')[-1]; open(f"out/cb/{P.index(p)}_{k}","wb").write(z.read(a))
list(ThreadPoolExecutor(3).map(get,P)); print(P)
