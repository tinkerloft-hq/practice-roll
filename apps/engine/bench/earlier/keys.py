"""Tuning offset, pitch-class profile and kiñit template match. keys.py <wav>..."""
import sys, numpy as np, librosa
N = "C C# D Eb E F F# G Ab A Bb B".split()
# Interval sets as published in the Kignit app; Bati minor there equals Tizita minor.
K = {"Tizita major":[0,2,4,7,9], "Tizita minor / Bati minor":[0,3,5,7,10], "Bati major":[0,4,5,7,11], "Ambassel":[0,1,5,7,8], "Anchihoye":[0,1,5,6,9]}
for f in sys.argv[1:]:
    y, sr = librosa.load(f, sr=22050)
    tune = librosa.estimate_tuning(y=y, sr=sr, bins_per_octave=12)
    c = librosa.feature.chroma_cqt(y=librosa.effects.harmonic(y), sr=sr, tuning=tune).mean(1); c /= c.sum()
    print(f"\n{f}  tuning {tune*100:+.0f} cents\n  " + "  ".join(f"{N[i]} {100*c[i]:.0f}%" for i in np.argsort(-c)))
    r = []
    for k, iv in K.items():
        for t in range(12):
            v = np.zeros(12); v[[(t+i) % 12 for i in iv]] = 1
            r.append((np.corrcoef(v, c)[0,1], f"{N[t]} {k}"))
    print("  best scales:", "; ".join(f"{n} {s:.2f}" for s, n in sorted(r, reverse=True)[:5]))
