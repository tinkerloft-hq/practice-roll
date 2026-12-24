"""Decoding uploads and encoding parts for the browser. ffmpeg does both, so every file starts at the same instant."""
import subprocess

import numpy as np

RATE = 44100
LONGEST = 12 * 60      # seconds


class Unreadable(ValueError):
    pass


def _ffmpeg(args, data=None):
    return subprocess.run(["ffmpeg", "-nostdin" if data is None else "-hide_banner", "-v", "error", "-y", *map(str, args)],
                          input=data, capture_output=True, check=True, timeout=120).stdout


def decode(path, start=0, seconds=None, longest=LONGEST):
    """Any audio file -> float32 [2, samples] at 44.1 kHz. Cuts after decoding, so a section lines up with the whole song.

    Stops just past `longest`: a small file can hold hours of audio. Only local files, since a playlist can name addresses.
    """
    try:
        raw = _ffmpeg(["-protocol_whitelist", "file", "-i", f"file:{path}", "-map", "0:a:0", "-t", longest + 1,
                       "-f", "f32le", "-ar", RATE, "-ac", 2, "-protocol_whitelist", "pipe", "pipe:1"])
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as e:
        raise Unreadable from e
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).T
    if not x.size:
        raise Unreadable
    return x[:, start * RATE:None if seconds is None else (start + seconds) * RATE]


def encode(x, path, kbps=160):
    """[2, samples] -> m4a. Quiet parts keep their level; anything over full scale is clipped, as on any player."""
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2").T.tobytes()
    _ffmpeg(["-f", "s16le", "-ar", RATE, "-ac", 2, "-i", "-", "-c:a", "aac", "-b:a", f"{kbps}k", "-movflags", "+faststart", path], pcm)
    return path


def level(x, ref):
    return 10 * np.log10(float((x**2).mean()) / (float((ref**2).mean()) + 1e-12) + 1e-12)


def shape(x, points=400):
    """How loud the song is along its length, 0 to 1, for drawing."""
    edges = np.linspace(0, x.shape[1], points + 1).astype(int)
    loud = np.array([np.sqrt((x[:, a:max(b, a + 1)] ** 2).mean()) for a, b in zip(edges, edges[1:])])
    return [round(float(v), 2) for v in loud / (loud.max() or 1)]
