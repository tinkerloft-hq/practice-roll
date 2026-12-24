"""Spotify's Basic Pitch 0.4 on onnxruntime alone (model and note decoding are theirs, Apache-2.0, see basic_pitch.LICENSE).

The published package pulls in TensorFlow or Core ML and an old numpy, which can't share an environment with the splitters.
"""
from functools import cache
from pathlib import Path

import numpy as np
from scipy.signal import argrelmax

RATE, HOP, FPS = 22050, 256, 86
WINDOW = 2 * RATE - HOP
OVERLAP = 30
LOWEST = 21
PATIENCE = 11       # frames a note may dip below the threshold before it ends


@cache
def _session():
    import onnxruntime
    opts = onnxruntime.SessionOptions()
    opts.log_severity_level = 3
    return onnxruntime.InferenceSession(str(Path(__file__).with_suffix(".onnx")), opts, providers=["CPUExecutionProvider"])


def activations(y):
    """Mono audio at 22050 Hz -> (frames, onsets), both [time, 88 keys]."""
    pad = OVERLAP * HOP
    x = np.concatenate([np.zeros(pad // 2, np.float32), y.astype(np.float32)])
    parts = []
    for i in range(0, len(x), WINDOW - pad):
        w = x[i:i + WINDOW]
        w = np.pad(w, (0, WINDOW - len(w)))[None, :, None]
        parts.append(_session().run(["StatefulPartitionedCall:1", "StatefulPartitionedCall:2"], {"serving_default_input_2:0": w}))
    n, cut = int(len(y) * (FPS / RATE)), OVERLAP // 2
    return tuple(np.concatenate([p[k][:, cut:-cut] for p in parts]).reshape(-1, 88)[:n] for k in (0, 1))


def _times(n):
    drift = HOP / RATE * (2 * FPS - WINDOW / HOP) + .0018
    return np.arange(n) * HOP / RATE - drift * np.floor(np.arange(n) / (2 * FPS))


def _with_jumps(onsets, frames):
    """A sharp rise in a key's level counts as an onset too."""
    rise = np.min([frames - np.vstack([np.zeros((n, 88)), frames[:-n]]) for n in (1, 2)], axis=0)
    rise[rise < 0] = 0
    rise[:2] = 0
    return np.maximum(onsets, onsets.max() * rise / max(rise.max(), 1e-12))


def _wipe(left, t, key):
    left[t, max(0, key - 1):key + 2] = 0


def _follow(left, t, key, floor, step, wipe):
    """Walk from t until the key stays below the floor; returns where it last sounded."""
    quiet, last = 0, len(left) - 1
    while (t < last if step > 0 else t > 0) and quiet < PATIENCE:
        quiet = quiet + 1 if left[t, key] < floor else 0
        if wipe:
            _wipe(left, t, key)
        t += step
    return t - step * quiet


def predict(y, onset=.5, frame=.3, shortest_ms=80, lowest_hz=None):
    """[(start, end, midi, strength)] in seconds."""
    frames, onsets = activations(y)
    if len(frames) < 4:
        return []
    if lowest_hz:
        cut = round(69 + 12 * np.log2(lowest_hz / 440)) - LOWEST
        frames[:, :cut] = onsets[:, :cut] = 0
    onsets = _with_jumps(onsets, frames)
    shortest = round(shortest_ms / 1000 * (RATE / HOP))
    left, found = frames.astype(float), []
    for t, key in zip(*(a[::-1] for a in _peaks(onsets, onset))):
        if t >= len(frames) - 1:
            continue
        end = _follow(left, t + 1, key, frame, 1, False)
        if end - t > shortest:
            _wipe(left, slice(t, end), key)
            found.append((t, end, key))
    while left.max() > frame:                       # held notes whose onset was missed
        t, key = np.unravel_index(left.argmax(), left.shape)
        left[t, key] = 0
        end = _follow(left, t + 1, key, frame, 1, True) - 1
        start = _follow(left, t - 1, key, frame, -1, True) + 1
        if end - start > shortest:
            found.append((start, end, key))
    at = _times(len(frames))
    return [(float(at[a]), float(at[b]), int(key) + LOWEST, float(frames[a:b, key].mean())) for a, b, key in found]


def _peaks(onsets, floor):
    top = np.zeros_like(onsets)
    where = argrelmax(onsets, axis=0)
    top[where] = onsets[where]
    return np.where(top >= floor)
