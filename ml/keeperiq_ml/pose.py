"""Pose extraction with OpenCV + MediaPipe Pose Landmarker.

Produces the same PoseTrack JSON as the browser (src/analysis/types.ts), so tracks
extracted on the server and in the web app are interchangeable.
"""
from __future__ import annotations

import math
import urllib.request
from pathlib import Path
from typing import Callable

import cv2
import numpy as np

MODEL_URLS = {
    "full": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
    "heavy": "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task",
}
MODEL_DIR = Path(__file__).resolve().parent.parent / "models"


def model_path(quality: str = "full") -> Path:
    """Download the MediaPipe model once and cache it in ml/models/."""
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    path = MODEL_DIR / f"pose_landmarker_{quality}.task"
    if not path.exists():
        urllib.request.urlretrieve(MODEL_URLS[quality], path)
    return path


def _torso(lm: np.ndarray) -> float:
    sh = (lm[11, :2] + lm[12, :2]) / 2
    hp = (lm[23, :2] + lm[24, :2]) / 2
    return float(np.linalg.norm(sh - hp))


def _hip(lm: np.ndarray) -> np.ndarray:
    return (lm[23, :2] + lm[24, :2]) / 2


def pick_keeper(poses: list[np.ndarray], prev: np.ndarray | None) -> np.ndarray | None:
    """Follow the goalkeeper: start with the largest person, then the nearest to the previous frame."""
    if not poses:
        return None
    if prev is not None:
        d = [float(np.linalg.norm(_hip(p) - _hip(prev))) for p in poses]
        i = int(np.argmin(d))
        return poses[i] if d[i] <= _torso(prev) * 2.5 else None
    return max(poses, key=_torso)


def extract_track(
    video_path: str | Path,
    fps: float = 30.0,
    quality: str = "full",
    start: float = 0.0,
    end: float | None = None,
    on_progress: Callable[[int, int], None] | None = None,
) -> dict:
    """Decode a video with OpenCV and run MediaPipe Pose on frames sampled at `fps`."""
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python.vision import PoseLandmarker, PoseLandmarkerOptions, RunningMode

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError(f"Cannot open video: {video_path}")
    src_fps = cap.get(cv2.CAP_PROP_FPS)
    if not (math.isfinite(src_fps) and 1 <= src_fps <= 1000):
        src_fps = 30.0
    # Browser-recorded WebM (MediaRecorder) has no frame count: OpenCV reports 0 or a
    # huge negative number. Treat that as "unknown" and read until the stream ends.
    # The count is only used for the progress estimate: phone and browser videos often
    # have a variable frame rate, so frame times come from each frame's own timestamp.
    n_src = cap.get(cv2.CAP_PROP_FRAME_COUNT)
    n_src = int(n_src) if math.isfinite(n_src) and n_src > 0 else 0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    end = end if end is not None else math.inf
    est_duration = n_src / src_fps if n_src else 0.0

    options = PoseLandmarkerOptions(
        base_options=BaseOptions(model_asset_path=str(model_path(quality))),
        running_mode=RunningMode.VIDEO,
        num_poses=3,
        min_pose_detection_confidence=0.5,
        min_pose_presence_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    frames: list[dict] = []
    prev: np.ndarray | None = None
    lost = 0
    next_t = start
    span = min(end, est_duration) if est_duration else end
    total = max(1, int((span - start) * fps) + 1) if math.isfinite(span) else 0
    last_t = -1.0
    with PoseLandmarker.create_from_options(options) as landmarker:
        idx = 0
        while True:
            ok, bgr = cap.read()
            if not ok:
                break
            pos_ms = cap.get(cv2.CAP_PROP_POS_MSEC)
            t = pos_ms / 1000 if math.isfinite(pos_ms) and (pos_ms > 0 or idx == 0) else idx / src_fps
            if t <= last_t:  # guard against a non-increasing timestamp from the decoder
                t = last_t + 1.0 / src_fps
            last_t = t
            idx += 1
            if t + 1e-6 < next_t:
                continue
            if t > end:
                break
            # Sample on a fixed grid in real time, skipping ahead if the source has gaps.
            while next_t <= t + 1e-6:
                next_t += 1.0 / fps
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            res = landmarker.detect_for_video(image, int(round(t * 1000)))
            poses = [
                np.array([[l.x * width, l.y * height, l.visibility or 0.0] for l in p], dtype=np.float32)
                for p in res.pose_landmarks
            ]
            chosen = pick_keeper(poses, None if lost > fps else prev)
            if chosen is not None:
                prev, lost = chosen, 0
            else:
                lost += 1
            frames.append({
                "t": round(t, 3),
                "lm": None if chosen is None else [
                    {"x": round(float(x), 1), "y": round(float(y), 1), "v": round(float(v), 2)} for x, y, v in chosen
                ],
            })
            if on_progress:
                on_progress(len(frames), total)
    cap.release()
    duration = max(last_t + 1.0 / src_fps, 0.0) if idx else est_duration
    return {"fps": fps, "width": width, "height": height, "duration": round(duration, 3), "frames": frames}
