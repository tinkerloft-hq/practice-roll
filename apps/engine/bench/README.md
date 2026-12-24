# Benchmarks

Six 10-second mixes: real horns from [ChoraleBricks](https://zenodo.org/records/20849469) (CC BY 4.0, with hand-checked notes) laid over a 10-second stretch of a full song, 8 dB below it. Mixes 0, 2 and 4 have one trumpet; 1, 3 and 5 have three horns. The audio lives in `.data/bench`, outside git, because the backing is a commercial recording.

```sh
uv run python bench/score.py 0 1
```

SDR is how clean the horns come out, in dB, higher is better. Results on 24 December 2026:

| Splitter                                       | Mean SDR | Time for a 30 s section on ZeroGPU |
| ---------------------------------------------- | -------- | ---------------------------------- |
| DeFormer-M as published, overlap 0.5           | 11.2     | not run                            |
| **DeFormer-M, `deformer_speed`, overlap 0.25** | **11.3** | **24 s**                           |
| MVSep Mega 53 (MIT weights)                    | 9.2      | not run                            |
| DeFormer-S, overlap 0.25                       | 8.0      | 17 s                               |

- DeFormer-M with its original code takes 42 s for that section at overlap 0.25.
- `notes.faint` was tuned on 12 other mixes. Leaving out the notes it marks raised the solo note score (F1, 50 ms) on these six from 0.76 to 0.91, and the section score from 0.55 to 0.58. On real songs it marks over half of the horn notes, nearly all of them in the song's scale, so some are real. The app fades them and keeps them.
- YourMT3+ did not beat Basic Pitch plus `notes.melody` on separated stems.
- One backing song and six clips is a small test. Treat gaps under about 1 dB as ties.

`earlier/` holds the scripts behind the other rows, kept for reference. They expect the old folder layout and don't run as they are.
