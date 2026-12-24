"""Five-note sets, home note and kiñit names from note events."""
from itertools import combinations

# Published definitions disagree, mostly on Tizita minor and Anchihoye; edit here if a teacher says otherwise.
SHAPES = {
    (0, 2, 4, 7, 9): "Tizita major",
    (0, 2, 3, 7, 8): "Tizita minor",
    (0, 4, 5, 7, 11): "Bati major",
    (0, 3, 5, 7, 10): "Bati minor",
    (0, 1, 5, 7, 8): "Ambassel",
    (0, 1, 5, 6, 9): "Anchihoye",
}


def profile(notes):
    h = [0.0] * 12
    for s, e, n, v, *_ in notes:
        h[n % 12] += (e - s) * v
    total = sum(h)
    return [x / total for x in h] if total else h


def share(pairs):
    """[(midi, weight)] -> twelve shares that add up to 1."""
    h = [0.0] * 12
    for n, w in pairs:
        h[n % 12] += w
    total = sum(h)
    return [x / total for x in h] if total else h


def home_cues(stems, lines, bass_audible, duration):
    """Separate signs of the home note. Each one is a full profile over the twelve notes."""
    sung = [x for x in lines.get("vocals", []) if x[1] - x[0] > .12]
    ends = [(n, min(e - s, 1.5), (nxt[0] if nxt else duration + 5) - e) for (s, e, n), nxt in zip(sung, sung[1:] + [None])]
    band = [x for k, v in stems.items() if k not in ("vocals", "drums") and (k != "bass" or bass_audible) for x in v]
    cues = {
        "phrase endings": share((n, w) for n, w, gap in ends if gap > .4),
        "endings before a pause": share((n, w) for n, w, gap in ends if gap > 1),
        "longest notes": share((x[2], (x[1] - x[0]) * x[3]) for v in (band, stems.get("vocals", [])) for x in v if x[1] - x[0] > .8),
        "end of the song": share((x[2], (x[1] - x[0]) * x[3]) for x in band if x[0] > duration - 14),
    }
    if bass_audible:
        cues["lowest bass notes"] = share((x[2], (x[1] - x[0]) * x[3]) for x in stems["bass"] if x[2] < 45)
    return {k: v for k, v in cues.items() if sum(v)}


def names(notes):
    """Every kiñit whose shape matches the five notes, as {home, name}."""
    out = []
    for home in notes:
        shape = tuple(sorted((n - home) % 12 for n in notes))
        if shape in SHAPES:
            out.append({"home": home, "name": SHAPES[shape]})
    return out


def analyse(stems, lines, bass_audible, duration):
    """stems, lines: {name: note events}, all notes and one at a time."""
    used = [k for k in stems if stems[k] and (k != "bass" or bass_audible)]
    if not used:
        return None
    total = [sum(col) / len(used) for col in zip(*(profile(stems[k]) for k in used))]
    five = max(combinations(range(12), 5), key=lambda p: sum(total[i] for i in p))
    cues = home_cues(stems, lines, bass_audible, duration)
    score = {n: sum(c[n] for c in cues.values()) / max(1, len(cues)) for n in five}
    ranked = sorted(five, key=lambda n: -score[n])
    agree = [k for k, c in cues.items() if max(range(12), key=lambda n: c[n]) == ranked[0]]
    return {"notes": list(five), "coverage": round(sum(total[i] for i in five), 3), "profile": [round(x, 4) for x in total],
            "home": ranked[0], "home_runner_up": ranked[1], "home_agree": agree, "home_cues": len(cues),
            "home_sure": len(agree) > len(cues) / 2 and score[ranked[0]] > 1.25 * score[ranked[1]], "kinits": names(five)}
