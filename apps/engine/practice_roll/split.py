"""The two splitters. `quick` covers a whole song, `close` a short section with horns and plucked strings on their own."""
import os
from functools import cache
from pathlib import Path

import numpy as np
import torch

from .audio import RATE

DEVICE = "cuda" if torch.cuda.is_available() or os.environ.get("SPACES_ZERO_GPU") else "mps" if torch.backends.mps.is_available() else "cpu"
MODELS = Path(__file__).resolve().parent.parent / ".models"
REVISION = "5e8783ca563f997dc697bc10c0241a1e42d63ee7"


@cache
def _demucs():
    from demucs.pretrained import get_model
    return get_model("htdemucs_6s").eval()


@cache
def _deformer():
    from deformer import load_model
    from huggingface_hub import hf_hub_download
    from . import deformer_speed
    deformer_speed.enable(DEVICE)
    return load_model(hf_hub_download("facebook/DeFormer", "deformer_m.pt", revision=REVISION, local_dir=MODELS), DEVICE)


def load():
    """ZeroGPU wants models placed on the GPU at startup; a laptop loads each one when it is first used."""
    _demucs().to(DEVICE)
    _deformer()


def _free():
    if DEVICE == "mps":
        torch.mps.empty_cache()


def quick(mix):
    from demucs.apply import apply_model
    x = torch.from_numpy(np.array(mix))
    ref = x.mean(0)
    out = apply_model(_demucs(), ((x - ref.mean()) / (ref.std() + 1e-8))[None], device=DEVICE, shifts=0, overlap=.25)[0].cpu()
    _free()
    return dict(zip(_demucs().sources, (out * ref.std() + ref.mean()).numpy()))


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
