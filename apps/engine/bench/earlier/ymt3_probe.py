"""YourMT3+ notes for a list of wavs. Runs in .venv-ymt3. usage: ymt3_notes.py <out.json> <wav>..."""
import json, os, sys, time
from collections import Counter
from pathlib import Path
W = Path(__file__).resolve().parent.parent
S = W / "YourMT3/amt/src"
wavs = [Path(p).resolve() for p in sys.argv[1:]]
os.environ["WANDB_MODE"] = "disabled"; sys.path[:0] = [str(S), str(W / "YourMT3")]; os.chdir(W / "YourMT3")
import librosa, numpy as np, torch
load = torch.load
torch.load = lambda *a, **k: load(*a, **{**k, "weights_only": True})     # the checkpoint is a third-party pickle
from model_helper import load_model_checkpoint, slice_padded_array, mix_notes, merge_zipped_note_events_and_ties_to_notes
from utils.event_codec import FastCodec
from utils.note_event_dataclasses import Event, EventRange
from utils.task_manager import TaskManager
from utils.tokenizer import NoteEventTokenizer
core = np.core.multiarray
torch.serialization.add_safe_globals([FastCodec, Event, EventRange, TaskManager, NoteEventTokenizer, core.scalar, core._reconstruct, np.dtype, np.ndarray,
                                      *{type(np.dtype(t)) for t in ("f4", "f8", "i4", "i8", "bool", "U1", "O")}])
name = "mc13_256_g4_all_v7_mt3f_sqr_rms_moe_wf4_n8k2_silu_rope_rp_b36_nops"
link = W / f"YourMT3/amt/logs/2024/{name}/checkpoints/last.ckpt"
if not link.is_symlink():
    link.unlink(missing_ok=True); link.parent.mkdir(parents=True, exist_ok=True); link.symlink_to(W / "checkpoints/yourmt3/last.ckpt")
args = f"{name}@last.ckpt -p 2024 -tk mc13_full_plus_256 -dec multi-t5 -nl 26 -enc perceiver-tf -sqr 1 -ff moe -wf 4 -nmoe 8 -kmoe 2 -act silu -epe rope -rp 1 -ac spec -hop 300 -atc 1 -pr 32".split()
model = load_model_checkpoint(args=args, device="cpu")
sr, n = model.audio_cfg["sample_rate"], model.audio_cfg["input_frames"]

import torch
y = librosa.load(wavs[0], sr=sr)[0]
def windows(y, off, norm=0):
    z = y[int(off*sr):]; a = slice_padded_array(z[None], n, n).astype("float32")
    if norm: a = a * (norm / np.maximum(1e-4, np.abs(a).max(1, keepdims=True)))
    return torch.from_numpy(a).unsqueeze(1)
def count(seg):
    with torch.inference_mode(): toks, _ = model.inference_file(bsz=16, audio_segments=seg)
    a = np.concatenate([t[..., :60] for t in toks]) if len({t.shape[-1] for t in toks})==1 else toks[0]
    c = (a > 3).sum((1, 2)); return c, a
s0 = windows(y, 0)
c, a = count(s0); print("tokens per window", c.tolist())
c2, _ = count(s0); print("same again       ", c2.tolist())
c3, _ = count(torch.cat([s0[k:k+1] for k in range(len(s0))][::-1])); print("reversed batch   ", c3.tolist()[::-1])
one = [int(count(s0[k:k+1])[0][0]) for k in range(len(s0))]; print("one at a time    ", one)
for off in (.5, 1.0, 1.5): print("shift", off, count(windows(y, off))[0].tolist())
for nm in (.1, .3, .9): print("norm", nm, count(windows(y, 0, nm))[0].tolist())
print("first tokens of window 0", a[0, :, :12].tolist()[:4])
