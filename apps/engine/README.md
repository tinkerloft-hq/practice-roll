---
title: Zemaroll engine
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

| Endpoint                | Does                                                                                                                                                                        |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/song(file)`           | Quick split of the whole song (BS-RoFormer-SW, 6 parts), notes, five-note scale and home note                                                                               |
| `/section(file, start)` | Close split of one section (DeFormer-M): horns, plucked strings, strings, keys, piano, guitar, vocals, bass, drums, and `rest` for what is left, so they add up to the song |
| `/about()`              | How long a section is here: 30 s on a GPU, 10 s on a Mac                                                                                                                    |

Nothing is kept: uploads and results are deleted after an hour, and the browser stores the songs.

## Run

Needs [uv](https://docs.astral.sh/uv/) and ffmpeg.

```sh
uv run python app.py            # http://127.0.0.1:7860
uv run pytest
uv run python bench/score.py 0  # see bench/README.md
```

The first quick split downloads BS-RoFormer-SW (about 700 MB) and the first close split DeFormer-M (about 600 MB), both into `.models/`. On a 4-core server without a GPU the quick split takes about ten times as long as the song. On a Mac a 10-second section takes about 2 minutes; DeFormer is held to 7 GB of memory.

## Deploy

The live engine is the public Space [melon-limon/practice-roll](https://huggingface.co/spaces/melon-limon/practice-roll). To update it, with a Hugging Face write token in a file:

```sh
uv run python tools/deploy_space.py melon-limon/practice-roll path/to/token-file
```

A new Space starts out private. It has to be public before visitors can use their own daily GPU allowance. To point the web app at it, set `PUBLIC_ENGINE_URL=melon-limon/practice-roll`.

ZeroGPU sets aside 1.5 times the `duration` in `app.py` and refuses visitors who have less than that left for the day, so keep it close to what a split takes.

## Licences

- DeFormer (Meta), code and weights: CC BY-NC 4.0. **It can't be used commercially**, so anything that runs this engine can't be either.
- BS-RoFormer-SW: the [weights](https://huggingface.co/enerjazzer/BS-ROFO-SW-Fixed) are marked licence unknown. The code that runs them, `bs-roformer-infer`, is MIT.
- SwiftF0: MIT. Basic Pitch (Spotify): Apache-2.0, see `practice_roll/basic_pitch.LICENSE`.
