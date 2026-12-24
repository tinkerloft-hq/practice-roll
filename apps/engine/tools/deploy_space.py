"""Uploads the engine to its Hugging Face Space: `uv run python tools/deploy_space.py owner/name path/to/token-file`"""
import sys
import time
from pathlib import Path

from huggingface_hub import HfApi

ROOT = Path(__file__).resolve().parent.parent
FILES = ["app.py", "README.md", "requirements.txt", "packages.txt", "practice_roll/*"]

space, token = sys.argv[1], Path(sys.argv[2]).read_text().strip()
api = HfApi(token=token)
if not api.repo_exists(space, repo_type="space"):
    api.create_repo(space, repo_type="space", space_sdk="gradio", space_hardware="zero-a10g", private=True)
    print("created as private")
api.upload_folder(repo_id=space, repo_type="space", folder_path=ROOT, allow_patterns=FILES, ignore_patterns=["**/__pycache__/*"],
                  commit_message="Update the engine")
time.sleep(15)      # the old version still reports RUNNING for a moment
stage, began = None, time.time()
while stage != "RUNNING":
    runtime = api.get_space_runtime(space)
    if runtime.stage != stage:
        stage = runtime.stage
        print(f"{time.time() - began:.0f}s {stage}", flush=True)
    if "ERROR" in stage or time.time() - began > 1500:
        sys.exit(str(runtime.raw)[:2000])
    time.sleep(10)
