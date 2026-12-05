"""NumPy implementation of the KeeperIQ shot-stopping measurements.

Mirrors src/analysis/metrics.ts so server-side batch analysis gives the same
numbers as the browser. Positions are in pixels; outputs use body heights (BH).
"""
from __future__ import annotations

import numpy as np

ONSET_SPEED = 0.7  # BH/s
ONSET_SUSTAIN = 3
MAX_REACTION_S = 1.0
DIVE_WINDOW_S = 1.5
RECOVERY_WINDOW_S = 3.0


def track_to_array(track: dict) -> tuple[np.ndarray, np.ndarray]:
    """Return times (N,) and landmarks (N, 33, 3) with NaN for missing frames."""
    t = np.array([f["t"] for f in track["frames"]], dtype=np.float64)
    lm = np.full((len(t), 33, 3), np.nan, dtype=np.float64)
    for i, f in enumerate(track["frames"]):
        if f["lm"]:
            lm[i] = [[p["x"], p["y"], p["v"]] for p in f["lm"]]
    return t, lm


def smooth(lm: np.ndarray, window: int = 5, max_gap: int = 4) -> np.ndarray:
    """Interpolate short gaps, then apply a centred moving average (NaN-aware)."""
    out = lm.copy()
    n = len(out)
    valid = ~np.isnan(out[:, 0, 0])
    i = 0
    while i < n:
        if valid[i]:
            i += 1
            continue
        j = i
        while j < n and not valid[j]:
            j += 1
        if i > 0 and j < n and (j - i) <= max_gap:
            for k in range(i, j):
                r = (k - i + 1) / (j - i + 1)
                out[k] = out[i - 1] + (out[j] - out[i - 1]) * r
        i = j
    half = window // 2
    sm = np.full_like(out, np.nan)
    for k in range(n):
        if np.isnan(out[k, 0, 0]):
            continue
        seg = out[max(0, k - half): k + half + 1]
        sm[k] = np.nanmean(seg, axis=0)
    return sm


def body_height_px(lm: np.ndarray) -> float:
    """Torso length / 0.30, robust to crouching and diving."""
    sh = (lm[:, 11, :2] + lm[:, 12, :2]) / 2
    hp = (lm[:, 23, :2] + lm[:, 24, :2]) / 2
    torso = np.linalg.norm(sh - hp, axis=1)
    torso = torso[~np.isnan(torso)]
    return float(np.median(torso) / 0.3) if len(torso) else float("nan")


def analyse_rep(t: np.ndarray, lm: np.ndarray, H: float, shot_t: float, next_shot_t: float = np.inf) -> dict:
    hip = (lm[:, 23, :2] + lm[:, 24, :2]) / 2
    # central-difference velocities in BH/s
    vel = np.full_like(hip, np.nan)
    vel[1:-1] = (hip[2:] - hip[:-2]) / (t[2:] - t[:-2])[:, None] / H
    speed = np.linalg.norm(vel, axis=1)

    set_mask = (t >= shot_t - 0.6) & (t <= shot_t) & ~np.isnan(hip[:, 0])
    out = {"shot_t": shot_t, "reaction_ms": None, "dive_displacement": None, "reach": None,
           "peak_lateral_speed": None, "recovery_ms": None, "direction": None}
    if not set_mask.any():
        return out
    base = hip[set_mask].mean(axis=0)

    limit = min(shot_t + MAX_REACTION_S, next_shot_t)
    onset = -1
    for i in np.where((t >= shot_t) & (t <= limit))[0]:
        seg = speed[i: i + ONSET_SUSTAIN]
        if len(seg) == ONSET_SUSTAIN and np.all(seg >= ONSET_SPEED):
            onset = int(i)
            break
    if onset < 0:
        return out

    dive_end = min(t[onset] + DIVE_WINDOW_S, next_shot_t - 0.2)
    win = np.where((t >= t[onset]) & (t <= dive_end) & ~np.isnan(hip[:, 0]))[0]
    dx = (hip[win, 0] - base[0]) / H
    k = int(np.argmax(np.abs(dx)))
    wr = np.concatenate([lm[win, 15], lm[win, 16]])
    wr = wr[wr[:, 2] >= 0.3]
    reach = float(np.max(np.abs(wr[:, 0] - base[0])) / H) if len(wr) else 0.0
    peak = float(np.nanmax(np.abs(vel[win, 0]))) if len(win) else 0.0

    low = win[int(np.argmax(hip[win, 1]))]
    recovery_ms = None
    if (hip[low, 1] - base[1]) / H >= 0.15:
        rec_limit = min(t[low] + RECOVERY_WINDOW_S, next_shot_t)
        after = np.where((t >= t[low]) & (t <= rec_limit) & (hip[:, 1] <= base[1] + 0.12 * H))[0]
        if len(after):
            recovery_ms = int(round((t[after[0]] - t[low]) * 1000))

    disp = float(abs(dx[k]))
    out.update({
        "reaction_ms": int(round((t[onset] - shot_t) * 1000)),
        "dive_displacement": round(disp, 3),
        "reach": round(reach, 3),
        "peak_lateral_speed": round(peak, 2),
        "recovery_ms": recovery_ms,
        "direction": ("right" if dx[k] > 0 else "left") if disp > 0.1 else None,
    })
    return out


def analyse_shot_stopping(track: dict, shot_times: list[float]) -> dict:
    t, raw = track_to_array(track)
    lm = smooth(raw)
    H = body_height_px(lm)
    shots = sorted(shot_times)
    reps = [analyse_rep(t, lm, H, s, shots[i + 1] if i + 1 < len(shots) else np.inf) for i, s in enumerate(shots)]
    return {"body_height_px": None if np.isnan(H) else round(H, 1), "reps": reps}
