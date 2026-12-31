"""The splitting service: the same file runs on a laptop (`uv run python app.py`) and as a Hugging Face ZeroGPU Space."""
import shutil
import tempfile
import threading
from pathlib import Path

import spaces
import gradio as gr
import gradio.utils

from practice_roll import audio, jobs, split

GPU = split.DEVICE == "cuda"
SECTION, SECTION_WAIT = (30, 40) if GPU else (10, 150)       # seconds of music, and roughly how long it takes
OUT = Path(tempfile.gettempdir()) / "practice-roll"
UPLOADS = Path(gradio.utils.get_upload_folder()).resolve()
KEEP = 3600

shutil.rmtree(OUT, ignore_errors=True)
OUT.mkdir()

if GPU:
    split.load()

# ZeroGPU sets aside 1.5 times these seconds and turns visitors away when they have less than that left for the day,
# so ask for little more than a split takes (about 26 s for a full section, and 1 s per 20 s of a whole song).
quick = spaces.GPU(duration=lambda mix: 10 + round(mix.shape[1] / audio.RATE / 15))(split.quick)
close = spaces.GPU(duration=lambda mix: 6 + round(mix.shape[1] / audio.RATE * 16 / 30))(split.close)


def _uploaded(file):
    """Callers send the path themselves, so accept only what Gradio stored for them."""
    path = Path(str(file.get("path", ""))).resolve()
    if not path.is_relative_to(UPLOADS) or not path.is_file():
        raise gr.Error("unreadable")
    return path


def _folder():
    folder = Path(tempfile.mkdtemp(dir=OUT))
    wipe = threading.Timer(KEEP, shutil.rmtree, (folder,), {"ignore_errors": True})
    wipe.daemon = True
    wipe.start()
    return folder


def _run(job, *args):
    folder = _folder()
    try:
        result = job(*args, folder)
    except audio.Unreadable:
        raise gr.Error("unreadable") from None
    except ValueError as e:
        raise gr.Error(str(e)) from None
    files = {f.stem: {"path": str(f), "meta": {"_type": "gradio.FileData"}} for f in folder.glob("*.m4a")}
    return result | {"files": files}


def about() -> dict:
    return {"section": SECTION, "section_wait": SECTION_WAIT}


def song(file: dict) -> dict:
    """Split a whole song and find its scale."""
    return _run(lambda f: jobs.song(_uploaded(file), f, quick))


def section(file: dict, start: int) -> dict:
    """Split one section of the same file, starting at a whole second."""
    return _run(lambda f: jobs.section(_uploaded(file), max(0, int(start)), SECTION, f, close))


with gr.Blocks(title="Zemaroll engine", delete_cache=(600, KEEP)) as app:
    gr.Markdown("Zemaroll splits songs into parts and reads their notes. This page is its engine; it has no interface of its own.")
    gr.api(about, api_name="about", queue=False)
    # One at a time on a laptop: two models would not fit in memory together.
    limit = dict(concurrency_limit=3 if GPU else 1, concurrency_id="split")
    gr.api(song, api_name="song", **limit)
    gr.api(section, api_name="section", **limit)

if __name__ == "__main__":
    app.queue(max_size=30).launch(max_file_size="100mb", show_error=True)
