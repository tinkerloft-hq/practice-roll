"""Scores the close split on the test mixes: `uv run python bench/score.py 0 3` runs mixes 0 and 3. About 2 minutes each on a Mac."""
import json
import sys
import time
from pathlib import Path

import mir_eval.transcription as mir
import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from practice_roll import audio, notes, split  # noqa: E402

DATA = ROOT / ".data" / "bench"


def sdr(true, guess):
    return 10 * np.log10((true**2).sum() / ((true - guess)**2).sum())


def f1(true, guess):
    if not guess:
        return 0.
    def arrays(ns):
        a = np.array([n[:3] for n in ns], float)
        return a[:, :2], 440 * 2 ** ((a[:, 2] - 69) / 12)
    return mir.precision_recall_f1_overlap(*arrays(true), *arrays(guess), offset_ratio=None)[2]


for i in map(int, sys.argv[1:] or range(6)):
    mix, _ = sf.read(DATA / f"{i}_mix.wav", dtype="float32")
    horns, _ = sf.read(DATA / f"{i}_horns.wav")
    truth = json.loads((DATA / f"{i}_truth.json").read_text())
    began = time.time()
    wind = split.close(mix.T)["wind"]
    took = time.time() - began
    heard = notes.read(wind, audio.RATE, doubt=True)
    row = {"mix": i, "horns": "solo" if i % 2 == 0 else "section", "sdr": sdr(horns.T, wind[:, :len(horns)]),
           "f1 all": f1(truth, heard["all"]), "f1 without faint": f1(truth, [n for n in heard["all"] if not n[4]]),
           "f1 line": f1(truth, heard["line"]), "seconds": took}
    print("  ".join(f"{k} {v:.2f}" if isinstance(v, float) else f"{k} {v}" for k, v in row.items()), flush=True)
