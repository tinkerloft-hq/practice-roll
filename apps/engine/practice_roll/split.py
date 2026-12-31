"""The two splitters. `quick` covers a whole song, `close` a short section with horns and plucked strings on their own."""
import math
import os
from functools import cache
from pathlib import Path

import numpy as np
import torch

from .audio import RATE

DEVICE = "cuda" if torch.cuda.is_available() or os.environ.get("SPACES_ZERO_GPU") else "mps" if torch.backends.mps.is_available() else "cpu"
MODELS = Path(__file__).resolve().parent.parent / ".models"
REVISION = "5e8783ca563f997dc697bc10c0241a1e42d63ee7"
QUICK_REVISION = "a443a2985534b3bc815ef54a5d446c6a0390f974"
QUICK_PARTS = ("bass", "drums", "other", "vocals", "guitar", "piano")       # the order the weights were trained in
CHUNK = 588800      # samples, the length it was trained on


@cache
def _roformer():
    from bs_roformer.bs_roformer import BSRoformer
    from huggingface_hub import hf_hub_download
    model = BSRoformer(dim=256, depth=12, stereo=True, num_stems=len(QUICK_PARTS), time_transformer_depth=1, freq_transformer_depth=1,
                       mask_estimator_depth=2, stft_n_fft=2048, stft_hop_length=512, stft_win_length=2048)
    file = hf_hub_download("enerjazzer/BS-ROFO-SW-Fixed", "BS-Rofo-SW-Fixed.ckpt", revision=QUICK_REVISION, local_dir=MODELS)
    model.load_state_dict(torch.load(file, map_location="cpu", weights_only=True, mmap=True))
    return model.eval()


@cache
def _deformer():
    from deformer import load_model
    from huggingface_hub import hf_hub_download
    from . import deformer_speed
    deformer_speed.enable(DEVICE)
    return load_model(hf_hub_download("facebook/DeFormer", "deformer_m.pt", revision=REVISION, local_dir=MODELS), DEVICE)


def load():
    """ZeroGPU wants models placed on the GPU at startup; a laptop loads each one when it is first used."""
    _roformer().to(DEVICE)
    _deformer()


def _free():
    if DEVICE == "mps":
        torch.mps.empty_cache()


def _chunks(x, run, size):
    """Runs overlapping pieces and fades each one into the next, so the joins are not heard."""
    step, length = size // 2, x.shape[-1]
    x = torch.nn.functional.pad(x, (step, step + math.ceil(length / step) * step - length))
    fade = torch.hann_window(size)
    out = 0
    for at in range(0, x.shape[-1] - step, step):
        piece = run(x[:, at:at + size]) * fade
        if at == 0:
            out = torch.zeros(*piece.shape[:-1], x.shape[-1])
        out[..., at:at + size] += piece
    return out[..., step:step + length]


@torch.inference_mode()
def quick(mix):
    model = _roformer().to(DEVICE)

    def run(piece):
        with torch.autocast("cuda", enabled=DEVICE == "cuda"):
            return model(piece[None].to(DEVICE))[0].float().cpu()

    out = _chunks(torch.from_numpy(np.array(mix)), run, CHUNK)
    _free()
    return dict(zip(QUICK_PARTS, out.numpy()))


def close(mix):
    from deformer import Separator
    out = Separator(_deformer(), overlap=.25).separate(torch.from_numpy(np.array(mix)), RATE)
    _free()
    return rejoin_krar({k: v.cpu().numpy() for k, v in out.items()})


def rejoin_krar(stems):
    """DeFormer has no krar slot and splits it over guitar and strings; rejoin them when they carry the same signal."""
    stems = dict(stems)
    a, b = stems.pop("ac_guitar"), stems["strings"]
    same = float(np.corrcoef(a.mean(0), b.mean(0))[0, 1]) > .5
    if same:
        stems.pop("strings")
    return stems | {"plucked": a + b if same else a}
