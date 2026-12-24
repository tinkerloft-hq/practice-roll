"""YourMT3+ with several shifted, re-levelled passes that vote. Runs in .venv-ymt3.
The model sometimes answers "no notes" for a whole 2 s window; a shifted window recovers it.
usage: ymt3_vote.py <out.json> <wav>..."""
src = open(__file__.replace("ymt3_vote", "ymt3_notes")).read()
exec(src[:src.index("res, NORM")])

SHIFTS, GAINS = (0, .5, 1.0, 1.5), (None, .1)
win = n / sr
res, raw = {}, {}
for w in wavs:
    y = librosa.load(w, sr=sr)[0]; t = time.time(); segs, meta = [], []
    for off in SHIFTS:
        z = np.concatenate([np.zeros(int(off * sr), "float32"), y])
        a = slice_padded_array(z[None], n, n).astype("float32")
        for g in GAINS:
            for i, x in enumerate(a):
                pk = np.abs(x).max()
                if pk < 1e-3: continue
                segs.append(x if g is None else x * (g / pk)); meta.append((i * win - off, off, g))
    with torch.inference_mode(): toks, _ = model.inference_file(bsz=16, audio_segments=torch.from_numpy(np.stack(segs)).unsqueeze(1))
    votes, live = [], []                                    # (onset, end, pitch, window) and windows that answered
    k = 0
    for batch in toks:
        for row in batch:
            start, off, g = meta[k]; notes = []
            for ch in range(row.shape[0]):
                z, _, _ = model.task_manager.detokenize_list_batches([row[None, ch]], [0.0], return_events=True)
                notes += merge_zipped_note_events_and_ties_to_notes(z)[0]
            got = {}
            for q in notes:
                if q.is_drum: continue
                key = (int(q.pitch), round(q.onset / .04)); got[key] = max(got.get(key, (0, 0)), (float(q.offset), float(q.onset)))
            if got:
                live.append((start, k)); votes += [(start + on, start + end, p, k, end > win - .06) for (p, _), (end, on) in got.items()]
            k += 1
    votes.sort(key=lambda v: (v[2], v[0])); groups = []
    for v in votes:
        if groups and groups[-1][-1][2] == v[2] and v[0] - np.median([u[0] for u in groups[-1]]) < .07: groups[-1].append(v)
        else: groups.append([v])
    out_notes = []
    for g in groups:
        on = float(np.median([v[0] for v in g]))
        can = sum(s + .06 < on < s + win - .03 for s, _ in live)          # windows that could have heard this attack
        hit = len({v[3] for v in g if live and any(s + .06 < v[0] < s + win - .03 for s, i in live if i == v[3])})
        if not can or hit / can < .4: continue
        ends = [v[1] for v in g if not v[4]] or [max(v[1] for v in g)]
        out_notes.append([round(max(0, on), 3), round(max(float(np.median(ends)), on + .05), 3), g[0][2], round(hit / can, 2)])
    out_notes.sort(); raw[str(w)] = dict(votes=[[round(v[0],3),round(v[1],3),v[2],v[3],bool(v[4])] for v in votes], live=live, win=win); res[str(w)] = out_notes
    print(w, len(out_notes), "notes;", f"{len(live)}/{len(segs)} windows answered; {time.time()-t:.1f}s", flush=True)
    out.write_text(json.dumps(res)); out.with_suffix(".raw.json").write_text(json.dumps(raw))
