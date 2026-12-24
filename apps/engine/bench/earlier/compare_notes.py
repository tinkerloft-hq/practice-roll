"""Score note lists against an independent pitch tracker. usage: compare_notes.py <ymt3.json>   (run in .venv-notes)"""
import json, sys, os
from concurrent.futures import ProcessPoolExecutor
import numpy as np, librosa, logging
sys.path.insert(0, "app"); from notes_worker import detect, melody
logging.disable(logging.WARNING)

def stats(notes, y, sr, track):
    T = int(len(y) / sr / .01); act = np.zeros(T, int); names = [set() for _ in range(T)]
    for s, e, n, *_ in notes:
        for t in range(int(s / .01), min(T, int(e / .01))): act[t] += 1; names[t].add(n)
    hit = [any(abs(p - n) % 12 in (0,) for n in names[t]) for t, p in track if t < T and names[t]]
    miss = [not names[t] for t, p in track if t < T]
    diff = np.mean([len({n % 12 for n in s}) > 1 for s in names if s]) if any(names) else 0
    return dict(n=len(notes), one=round(float((act[act > 0] == 1).mean()), 2) if act.any() else 0, different=round(float(diff), 2), agree=round(float(np.mean(hit)), 2) if hit else None, missed=round(float(np.mean(miss)), 2), frames=len(track))

def run(a):
    w, ym = a
    y, sr = librosa.load(w, sr=22050)
    f, vo, pr = librosa.pyin(y, fmin=65, fmax=1400, sr=sr, hop_length=220)
    track = [(int(i * 220 / sr / .01), round(float(librosa.hz_to_midi(q)))) for i, (q, v, p) in enumerate(zip(f, vo, pr)) if v and p > .3]
    tmp = f"out/cmp_{abs(hash(w))}.json"; detect({"wav": w, "json": tmp, "pluck": "krar" in w}); bp = json.load(open(tmp)); os.unlink(tmp)
    att = librosa.onset.onset_detect(y=y, sr=sr, units="time")
    ln = melody([[s, e, n, .6] for s, e, n, *_ in ym], att)
    return w, dict(basic_all=stats(bp["all"], y, sr, track), ymt3_all=stats(ym, y, sr, track), basic_line=stats(bp["line"], y, sr, track), ymt3_line=stats(ln, y, sr, track)), dict(bp_all=bp["all"], bp_line=bp["line"], y_all=ym, y_line=ln)

if __name__ == "__main__":
    d = json.load(open(sys.argv[1])); keep = {}
    with ProcessPoolExecutor(5) as pool:
        for w, r, k in pool.map(run, d.items()):
            keep[w] = k; print("\n" + w.split("/out/")[1])
            for a, b in r.items(): print(f"  {a:11}", b)
    json.dump(keep, open(sys.argv[1].replace(".json", "_cmp.json"), "w"))
