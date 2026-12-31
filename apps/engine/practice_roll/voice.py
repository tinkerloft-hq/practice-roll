"""Reads a part that sounds one note at a time, such as singing or bass: follow its pitch, then fit steady notes to it."""
from dataclasses import replace
from functools import cache

import librosa
import numpy as np
from swift_f0 import SwiftF0, segment_notes

RATE = 16000
SHORTEST = .05
LOW = 50            # Hz. The tracker hears nothing under 47, and a bass goes down to 31


@cache
def _tracker():
    return SwiftF0(threads=1)


def _curve(y, low):
    curve = _tracker().detect(y, RATE)
    if not low:
        return curve
    octave_up = _tracker().detect(y, 2 * RATE)
    at = np.minimum(np.arange(len(curve.pitch_hz)) // 2, len(octave_up.pitch_hz) - 1)
    pitch, sure = octave_up.pitch_hz[at] / 2, octave_up.confidence[at]
    use = (pitch < LOW) & (sure > .5)
    return replace(curve, pitch_hz=np.where(use, pitch, curve.pitch_hz), confidence=np.where(use, sure, curve.confidence))


def read(audio, rate, low=False, sharp=0):
    """Same shape as notes.read. `low` also listens under the tracker's range; `sharp` is how many cents the recording sits above A 440."""
    y = librosa.resample(np.asarray(audio, np.float32).mean(0), orig_sr=rate, target_sr=RATE)
    if not len(y) or np.abs(y).max() < 1e-4:
        return {"all": [], "line": []}
    curve = _curve(y, low)
    out = []
    for n in segment_notes(curve):
        if n.end - n.start < SHORTEST:
            continue
        sure = curve.confidence[(curve.timestamps >= n.start) & (curve.timestamps <= n.end)]
        midi = round(69 + 12 * np.log2(n.pitch_hz / 440) - sharp / 100)
        out.append([round(n.start, 3), round(n.end, 3), midi, round(float(sure.mean()) if len(sure) else .5, 2), 0])
    return {"all": out, "line": [[round(s, 2), round(e, 2), m] for s, e, m, *_ in out]}
