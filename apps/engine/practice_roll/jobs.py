"""What the app asks for: a whole song, or a close split of one section. Both return JSON plus the audio files it names."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

from . import audio, notes, theory

SONG_PARTS = ("vocals", "bass", "other", "guitar", "piano", "drums")
SECTION_PARTS = ("wind", "plucked", "strings", "keys", "piano", "e_guitar", "vocals", "bass", "drums")
UNPITCHED = {"drums", "rest"}
PLUCKED = {"guitar", "plucked", "e_guitar"}


def _parts(stems, mix, order, quietest, folder, sharp, doubt=(), rest=False):
    levels = {k: audio.level(stems[k], mix) for k in order if k in stems}
    heard = [k for k in order if levels.get(k, -99) > quietest]
    if rest:
        # What no part claimed, so the parts always add up to the song.
        stems = stems | {"rest": mix - sum((stems[k] for k in heard), np.zeros_like(mix))}
        levels["rest"] = audio.level(stems["rest"], mix)
        heard.append("rest")

    def one(k):
        audio.encode(stems[k], folder / f"{k}.m4a")
        return None if k in UNPITCHED else notes.read(stems[k], audio.RATE, k in PLUCKED, k in doubt, sharp)

    with ThreadPoolExecutor(3) as pool:
        found = list(pool.map(one, heard))
    return [{"id": k, "level": round(float(levels[k]), 1), "notes": n} for k, n in zip(heard, found)]


def song(path, folder, splitter):
    mix = audio.decode(path)
    seconds = mix.shape[1] / audio.RATE
    if seconds > audio.LONGEST:
        raise ValueError("too_long")
    folder = Path(folder)
    parts = _parts(splitter(mix), mix, SONG_PARTS, -28, folder, notes.tuning(mix, audio.RATE))
    audio.encode(mix, folder / "mix.m4a", 192)
    read = {p["id"]: p["notes"] for p in parts if p["notes"]}
    scale = theory.analyse({k: n["all"] for k, n in read.items()}, {k: n["line"] for k, n in read.items()}, "bass" in read, seconds)
    return {"duration": round(seconds, 2), "shape": audio.shape(mix), "scale": scale, "parts": parts}


def section(path, start, seconds, folder, splitter):
    mix = audio.decode(path, start, seconds)
    if mix.shape[1] < audio.RATE:
        raise ValueError("too_short")
    sharp = notes.tuning(audio.decode(path), audio.RATE)               # from the whole song, so every section gets the same answer
    return {"start": start, "seconds": round(mix.shape[1] / audio.RATE, 2),
            "parts": _parts(splitter(mix), mix, SECTION_PARTS, -25, Path(folder), sharp, doubt=("wind",), rest=True)}
