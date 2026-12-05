"""FastAPI service for server-side analysis (clubs and academies analysing many videos).

Run:  uvicorn keeperiq_ml.server:app --port 8000
POST /analyse  (multipart: video file, shots="1.0,4.2,7.9", fps=30)
"""
from __future__ import annotations

import tempfile
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile

from . import __version__
from .metrics import analyse_shot_stopping
from .pose import extract_track

app = FastAPI(title="KeeperIQ ML", version=__version__)
MAX_BYTES = 300 * 1024 * 1024


@app.get("/health")
def health():
    return {"ok": True, "version": __version__}


@app.post("/analyse")
async def analyse(video: UploadFile = File(...), shots: str = Form(...), fps: float = Form(30.0)):
    try:
        shot_times = [float(s) for s in shots.split(",") if s.strip()]
    except ValueError:
        raise HTTPException(400, "shots must be comma-separated seconds, e.g. 1.0,4.2")
    if not shot_times:
        raise HTTPException(400, "at least one shot time is required")
    if not 1 <= fps <= 120:
        raise HTTPException(400, "fps must be between 1 and 120")
    suffix = Path(video.filename or "clip.mp4").suffix or ".mp4"
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        size = 0
        while chunk := await video.read(1 << 20):
            size += len(chunk)
            if size > MAX_BYTES:
                raise HTTPException(413, "video too large")
            tmp.write(chunk)
        path = tmp.name
    try:
        try:
            track = extract_track(path, fps=fps, end=max(shot_times) + 4)
        except ValueError:
            raise HTTPException(422, "could not read the video; upload an MP4, MOV or WebM file")
        if not track["frames"]:
            raise HTTPException(422, "the video has no readable frames")
        return {
            "metrics": analyse_shot_stopping(track, shot_times),
            "frames": len(track["frames"]),
            "frames_with_keeper": sum(1 for f in track["frames"] if f["lm"]),
            "duration": track["duration"],
        }
    finally:
        Path(path).unlink(missing_ok=True)
