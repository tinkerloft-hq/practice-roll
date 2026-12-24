"""YourMT3+ notes for a list of wavs. Runs in .venv-ymt3. usage: ymt3_notes.py <out.json> <wav>..."""
import json, os, sys, time
from collections import Counter
from pathlib import Path
W = Path(__file__).resolve().parent.parent
S = W / "YourMT3/amt/src"
out, wavs = Path(sys.argv[1]).resolve(), [Path(p).resolve() for p in sys.argv[2:]]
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
res, NORM = {}, os.environ.get("NORM") == "1"
for w in wavs:
    y = librosa.load(w, sr=sr)[0]; t = time.time(); y = y * (.8 / max(1e-6, np.abs(y).max())) if NORM else y
    seg = torch.from_numpy(slice_padded_array(y[None], n, n).astype("float32")).unsqueeze(1)
    with torch.inference_mode(): toks, _ = model.inference_file(bsz=8, audio_segments=seg)
    parts = []
    for ch in range(model.task_manager.num_decoding_channels):
        z, _, _ = model.task_manager.detokenize_list_batches([a[:, ch, :] for a in toks], [n * i / sr for i in range(len(seg))], return_events=True)
        parts.append(merge_zipped_note_events_and_ties_to_notes(z)[0])
    notes = [[round(float(x.onset), 3), round(float(x.offset), 3), int(x.pitch), int(x.program)] for x in mix_notes(parts) if not x.is_drum]
    merged = []                                                          # one note however many instruments claim it
    for q in sorted(notes):
        p = next((m for m in reversed(merged) if m[2] == q[2] and q[0] < m[1] - .02 and q[0] - m[0] < .08), None)
        if p: p[1] = max(p[1], q[1])
        else: merged.append(list(q))
    notes = merged
    res[str(w)] = notes; print(w, len(notes), Counter(x[3] for x in notes), f"{time.time()-t:.1f}s", flush=True)
out.write_text(json.dumps(res))
