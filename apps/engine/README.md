---
title: Practice Roll engine
emoji: 🎺
colorFrom: green
colorTo: yellow
sdk: gradio
sdk_version: 6.34.0
python_version: "3.12.12"
app_file: app.py
pinned: false
license: cc-by-nc-4.0
---

# Engine

Splits songs and reads their notes. `app.py` is a Gradio API that runs the same way on a laptop and as a Hugging Face ZeroGPU Space (the block above is the Space's settings).

| Endpoint                | Does                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| `/song(file)`           | Quick split of the whole song (Demucs, 6 parts), notes, five-note scale and home note         |
| `/section(file, start)` | Close split of one section (DeFormer-M): horns, plucked strings, strings, keys, piano, guitar |
| `/about()`              | How long a section is here: 30 s on a GPU, 10 s on a Mac                                      |

Nothing is kept: uploads and results are deleted after an hour, and the browser stores the songs.

## Run

Needs [uv](https://docs.astral.sh/uv/) and ffmpeg.

```sh
uv run python app.py            # http://127.0.0.1:7860
uv run pytest
uv run python bench/score.py 0  # see bench/README.md
```

The first close split downloads DeFormer-M (about 600 MB) into `.models/`. On a Mac a 10-second section takes about 2 minutes; DeFormer is held to 7 GB of memory.

## Deploy to a Space

Copy `app.py`, `practice_roll/`, `requirements.txt`, `packages.txt` and this README to a ZeroGPU Space, then set `PUBLIC_ENGINE_URL=owner/name` in `apps/web`. The Space has to be public for visitors to use their own daily GPU allowance.

## Licences

- DeFormer (Meta), code and weights: CC BY-NC 4.0. **It can't be used commercially**, so anything that runs this engine can't be either.
- Demucs: MIT. Basic Pitch (Spotify): Apache-2.0, see `practice_roll/basic_pitch.LICENSE`.
