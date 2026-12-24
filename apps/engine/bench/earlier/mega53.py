"""Split one section of a song with MVSep Mega 53. usage: mega53.py <song.wav> <start> <outdir> [seconds]"""
import json, sys, time
from pathlib import Path
import numpy as np, soundfile as sf, torch, yaml

W = Path(__file__).resolve().parent.parent
CK = W / "checkpoints/mega53"


def load(device):
    sys.path.insert(0, str(W / "MSST"))
    from models.bs_roformer import bs_roformer as mod

    class L(yaml.SafeLoader): pass
    L.add_constructor("tag:yaml.org,2002:python/tuple", lambda l, n: tuple(l.construct_sequence(n)))
    cfg = yaml.load(next(CK.glob("*.yaml")).read_text(), L)
    model = mod.BSRoformer(**cfg["model"])
    sd = torch.load(CK / "m.ckpt", map_location="cpu", weights_only=True)
    sd = sd.get("state_dict", sd.get("state", sd))
    print(model.load_state_dict(sd, strict=True), sum(p.numel() for p in model.parameters()) / 1e6, "M")
    return model.eval().to(device), cfg["training"]["instruments"]


@torch.inference_mode()
def split(model, names, wav, device, groups=8):
    """The shared body runs once per call; stems come out a few at a time to keep memory low."""
    out = []
    x = torch.from_numpy(wav.T.copy()).float()[None].to(device)
    kept = {}
    norm = model.final_norm.forward
    model.final_norm.forward = lambda z: kept.setdefault("z", norm(z))
    layers = model.layers
    try:
        for i in range(0, len(names), groups):
            if "z" in kept: model.layers = torch.nn.ModuleList()
            out.append(model(x, active_stem_ids=list(range(i, min(i + groups, len(names)))))[0].cpu().numpy())
    finally:
        model.layers, model.final_norm.forward = layers, norm
    return np.concatenate(out)


if __name__ == "__main__":
    src, start, outdir = sys.argv[1], float(sys.argv[2]), Path(sys.argv[3])
    secs = float(sys.argv[4]) if len(sys.argv) > 4 else 10
    outdir.mkdir(parents=True, exist_ok=True)
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    if device == "mps": torch.mps.set_per_process_memory_fraction(9 * 2**30 / torch.mps.recommended_max_memory())
    model, names = load(device)
    full, sr = sf.read(src, always_2d=True, dtype="float32"); assert sr == 44100
    n, hop, a = 441000, 220500, int(start * sr); b = a + int(secs * sr)
    pad = np.pad(full, ((n, n), (0, 0)))
    win = np.hanning(n + 2)[1:-1].astype("float32")
    acc, wsum = np.zeros((len(names), 2, b - a), "float32"), np.zeros(b - a, "float32")
    t = time.time(); k = 0
    for s in range(a - hop, b, hop):
        y = split(model, names, pad[s + n:s + 2 * n], device); k += 1
        lo, hi = max(s, a), min(s + n, b)
        acc[:, :, lo - a:hi - a] += y[:, :, lo - s:hi - s] * win[lo - s:hi - s]; wsum[lo - a:hi - a] += win[lo - s:hi - s]
    acc /= wsum
    took = time.time() - t
    mix = full[a:b].T; ref = np.sqrt((mix ** 2).mean())
    lv = {nm: float(20 * np.log10(np.sqrt((acc[i] ** 2).mean()) / ref + 1e-9)) for i, nm in enumerate(names)}
    for i, nm in enumerate(names):
        if lv[nm] > -40: sf.write(outdir / f"{nm}.wav", acc[i].T, sr)
    mem = torch.mps.driver_allocated_memory() / 2**30 if device == "mps" else 0
    json.dump({"levels": lv, "seconds": took, "windows": k, "gb": mem}, open(outdir / "info.json", "w"), indent=1)
    print(f"{took:.1f}s for {k} windows, {mem:.1f} GB"); print(sorted(((round(v, 1), n) for n, v in lv.items()), reverse=True)[:22])
