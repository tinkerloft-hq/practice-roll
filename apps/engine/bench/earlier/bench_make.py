import csv,json,numpy as np,soundfile as sf
back,sr=sf.read("songs/telala.wav",always_2d=True); S=10
for i in range(6):
    b=back[(80+4*i)*sr:(90+4*i)*sr]; parts=["01_tp"] if i%2==0 else ["01_tp","02_as","03_bar"]; h=np.zeros(S*sr); truth=[]
    for p in parts:
        x,r=sf.read(f"out/cb/{i}_{p}.wav"); assert r==sr,(r,sr); x=x if x.ndim==1 else x.mean(1); a=int(2*sr); h+=x[a:a+S*sr]
        for q in csv.DictReader(open(f"out/cb/{i}_{p}_notes.csv"),delimiter=";"):
            s,e=float(q["start_sec"])-2,float(q["end_sec"])-2
            if s>=.05 and s<S-.15: truth.append([s,min(e,S),int(float(q["pitch"]))])
    h*=10**(-8/20)*np.sqrt((b**2).mean())/np.sqrt((h**2).mean()); h=np.stack([h,h],1); m=b+h; k=.95/max(.95,abs(m).max())
    for n,x in (("mix",m*k),("horns",h*k),("backing",b*k)): sf.write(f"out/bench/{i}_{n}.wav",x,sr,subtype="FLOAT")
    json.dump(sorted(truth),open(f"out/bench/{i}_truth.json","w")); print(i,parts,len(truth),"notes")
