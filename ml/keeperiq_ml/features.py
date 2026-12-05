"""Pose-sequence features for learned models.

Each frame's 33 landmarks are centred on the hips and scaled by body height, so the
model learns technique rather than camera position or player size. Velocities are
appended so the network sees movement directly.

Hip-centring removes whole-body travel, which is what defines a dive or a shuffle, so
the hip's own path (displacement from the clip's first frame) and velocity are added
back, also in body heights.
"""
from __future__ import annotations

import numpy as np

# Joints that matter for goalkeeping (nose, shoulders, elbows, wrists, hips, knees, ankles, feet)
JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28, 31, 32]
# (x, y) position + velocity per joint, hip displacement + hip velocity, visibility mean
FEATURES_PER_FRAME = len(JOINTS) * 2 * 2 + 4 + 1


def sequence_features(lm: np.ndarray, fps: float, H: float, length: int = 48) -> np.ndarray:
    """lm: (N, 33, 3) smoothed landmarks in pixels -> (length, FEATURES_PER_FRAME) float32."""
    hip = (lm[:, 23, :2] + lm[:, 24, :2]) / 2
    pos = (lm[:, JOINTS, :2] - hip[:, None, :]) / H
    vel = np.zeros_like(pos)
    vel[1:] = (pos[1:] - pos[:-1]) * fps
    first = hip[np.flatnonzero(np.isfinite(hip).all(axis=1))[0]] if np.isfinite(hip).all(axis=1).any() else hip[0]
    hip_disp = (hip - first) / H
    hip_vel = np.zeros_like(hip_disp)
    hip_vel[1:] = (hip_disp[1:] - hip_disp[:-1]) * fps
    vis = np.nanmean(lm[:, JOINTS, 2], axis=1, keepdims=True)
    feats = np.concatenate([pos.reshape(len(lm), -1), vel.reshape(len(lm), -1), hip_disp, hip_vel, vis], axis=1)
    feats = np.nan_to_num(feats, nan=0.0).astype(np.float32)
    return resample(feats, length)


def resample(x: np.ndarray, length: int) -> np.ndarray:
    """Linearly resample a (N, F) sequence to (length, F)."""
    if len(x) == length:
        return x
    if len(x) == 1:
        return np.repeat(x, length, axis=0)
    src = np.linspace(0, len(x) - 1, length)
    lo = np.floor(src).astype(int)
    hi = np.minimum(lo + 1, len(x) - 1)
    w = (src - lo)[:, None]
    return (x[lo] * (1 - w) + x[hi] * w).astype(np.float32)
