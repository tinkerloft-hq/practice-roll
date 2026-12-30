"""Reads the notes in one part: every detected note, and one note at a time."""
import librosa
import numpy as np

from . import basic_pitch

HOP = .02
PLUCKED = dict(onset=.35, frame=.2, shortest_ms=45, lowest_hz=70)
HELD = dict(shortest_ms=80)
AGREE, OFF = .8, 10     # how alike the pieces of a song must be tuned, and the least cents worth correcting


def tuning(audio, rate, seconds=10, pieces=12):
    """How many cents the whole recording sits above A 440, from -50 to 50, or 0 when its pieces don't agree.

    Old tapes and records often run fast or slow, and notes between two keys get misread.
    """
    size = min(seconds * rate, audio.shape[1])
    found = []
    for a in np.unique(np.linspace(0, audio.shape[1] - size, pieces).astype(int)):
        y = librosa.resample(np.asarray(audio[:, a:a + size], np.float32).mean(0), orig_sr=rate, target_sr=basic_pitch.RATE)
        if np.abs(y).max() > 1e-3:
            found.append(100 * librosa.estimate_tuning(y=y, sr=basic_pitch.RATE, n_fft=8192))
    if not found:
        return 0
    mean = np.exp(2j * np.pi * np.array(found) / 100).mean()           # a circle: 50 cents sharp and 50 flat are the same place
    if abs(mean) < AGREE:
        return 0
    middle = np.angle(mean) / (2 * np.pi) * 100
    cents = middle + np.median((np.array(found) - middle + 50) % 100 - 50)
    cents = round(float((cents + 50) % 100 - 50))
    return cents if abs(cents) >= OFF else 0


def loudness(y, notes):
    """dB of each note's first three harmonics, relative to the loud notes of the part."""
    if not notes:
        return []
    sr, fft, hop = basic_pitch.RATE, 4096, 512
    power = np.abs(librosa.stft(y, n_fft=fft, hop_length=hop)) ** 2
    out = []
    for s, e, n, _ in notes:
        a = int(s * sr / hop)
        b = max(a + 1, int(e * sr / hop))
        total = 0.
        for h in (1, 2, 3):
            f = 440 * 2 ** ((n - 69) / 12) * h * fft / sr
            c, w = round(f), max(1, int(f * .03))
            total += power[max(0, c - w):c + w + 1, a:b].sum() / (b - a)
        out.append(10 * np.log10(total + 1e-9))
    return np.array(out) - np.percentile(out, 90)


def faint(y, notes):
    """Bleed from other instruments shows up as weak or quiet notes, but so do some real ones: mark them, don't drop them.

    Limits were tuned on horns only (bench/README.md).
    """
    return [bool(n[3] < .5 or db < -12) for n, db in zip(notes, loudness(y, notes))]


def read(audio, rate, plucked=False, doubt=False, sharp=0):
    """audio [channels, samples] -> {"all": [[start, end, midi, strength, faint]], "line": [[start, end, midi]]}.

    `sharp` is how many cents the recording sits above A 440. It is read that much slower, so its notes land on the keys.
    """
    slower = 2 ** (sharp / 1200)
    y = librosa.resample(np.asarray(audio, np.float32).mean(0), orig_sr=rate, target_sr=basic_pitch.RATE * slower)
    floor = np.sqrt(np.mean(y**2)) * 10 ** (-30 / 20)                  # drops notes imagined during silence
    attacks = librosa.onset.onset_detect(y=y, sr=basic_pitch.RATE, units="time")
    notes = []
    for s, e, n, v in sorted(basic_pitch.predict(y, **(PLUCKED if plucked else HELD)), key=lambda x: x[0]):
        seg = y[max(0, int(s * basic_pitch.RATE)):][:basic_pitch.RATE // 10]
        if v >= .3 and len(seg) and np.sqrt(np.mean(seg**2)) > floor:
            notes.append([s, e, n, v])
    notes = join(notes, attacks)
    marks = faint(y, notes) if doubt else [False] * len(notes)
    return {"all": [[round(s / slower, 3), round(e / slower, 3), n, round(v, 2), int(f)] for (s, e, n, v), f in zip(notes, marks)],
            "line": [[round(s / slower, 2), round(e / slower, 2), n] for s, e, n in melody(notes, attacks)]}


def join(notes, attacks, gap=.06, near=.05):
    """The detector often chops a held note in two. Keep the cut only where the audio has a fresh attack."""
    out, last = [], {}
    for s, e, n, v in notes:
        p = last.get(n)
        if p is not None and s - p[1] < gap and not (len(attacks) and np.abs(attacks - s).min() < near):
            p[1], p[3] = max(p[1], e), max(p[3], v)
        else:
            p = [s, e, n, v]
            out.append(p)
            last[n] = p
    return out


def melody(notes, attacks):
    """One note at a time. Viterbi over pitch: strong notes win, octave doubles back each other up, leaps cost more than steps."""
    if not notes:
        return []
    T = int(max(e for _, e, _, _ in notes) / HOP) + 2
    lo, hi = min(n for *_, n, _ in notes), max(n for *_, n, _ in notes)
    X = np.zeros((T, hi - lo + 1))
    for s, e, n, v in notes:
        a, b = int(s / HOP), max(int(s / HOP) + 1, int(e / HOP))
        X[a:b, n - lo] = np.maximum(X[a:b, n - lo], v)
    pitch = np.arange(lo, hi + 1)
    score = X.copy()
    if hi - lo >= 12:
        score[:, :-12] += .35 * X[:, 12:]
        score[:, 12:] += .35 * X[:, :-12]
    centre = np.average(pitch, weights=X.sum(0))
    score = np.where(X > 0, score - .012 * np.abs(pitch - centre), -1.5)
    score = np.hstack([np.full((T, 1), .12), score])                    # state 0 is a rest
    move = np.full((len(pitch) + 1,) * 2, .25)
    move[1:, 1:] = np.minimum(.9, .25 + .06 * np.abs(pitch[:, None] - pitch[None]))
    np.fill_diagonal(move, 0)
    best, back = score[0].copy(), np.zeros((T, len(pitch) + 1), np.int16)
    for t in range(1, T):
        m = best[:, None] - move
        back[t] = m.argmax(0)
        best = m.max(0) + score[t]
    path = np.zeros(T, int)
    k = int(best.argmax())
    for t in range(T - 1, -1, -1):
        path[t], k = k, back[t, k]
    starts = {(n, int(s / HOP)) for s, _, n, _ in notes}
    out = []
    for t in range(T):
        if not path[t]:
            continue
        n = int(pitch[path[t] - 1])
        fresh = (n, t) in starts and len(attacks) and np.abs(attacks - t * HOP).min() < .05
        if out and out[-1][2] == n and abs(out[-1][1] - t * HOP) < 1e-6 and not fresh:
            out[-1][1] = (t + 1) * HOP
        else:
            out.append([t * HOP, (t + 1) * HOP, n])
    return one_register([x for x in out if x[1] - x[0] >= .06], notes, attacks)


def one_register(line, notes, attacks):
    """Where the same note sounds in several octaves, stay with one of them: pick the octaves that give the smallest leaps."""
    if not line:
        return []
    choices = []
    for s, e, n in line:
        near = {q for a, b, q, _ in notes if (q - n) % 12 == 0 and min(b, e) - max(a, s) > -.05}
        choices.append({q: 0 for q in near | {n}})
    if sum(len(c) > 1 for c in choices) > .4 * len(line):              # doubled part: the detector misses one of the two now and then
        for c in choices:
            for q in list(c):
                for r in (q - 12, q + 12):
                    c.setdefault(r, 4)
    toll = [[c[q] for q in sorted(c)] for c in choices]
    choices = [sorted(c) for c in choices]
    cost, trail = [float(x) for x in toll[0]], []
    for i in range(1, len(line)):
        rest = line[i][0] - line[i - 1][1]
        ease = 1 if rest < 1 else .3                                   # a new phrase may start elsewhere
        step = [[c + ease * abs(q - r) for c, r in zip(cost, choices[i - 1])] for q in choices[i]]
        trail.append([min(range(len(x)), key=x.__getitem__) for x in step])
        cost = [min(x) + p for x, p in zip(step, toll[i])]
    k = min(range(len(cost)), key=cost.__getitem__)
    for i in range(len(line) - 1, -1, -1):
        line[i][2] = choices[i][k]
        if i:
            k = trail[i - 1][k]
    out = []
    for s, e, n in line:
        cut = len(attacks) and np.abs(attacks - s).min() < .05
        if out and out[-1][2] == n and s - out[-1][1] < .06 and not cut:
            out[-1][1] = e
        else:
            out.append([s, e, n])
    return [[round(s, 2), round(e, 2), n] for s, e, n in out]
