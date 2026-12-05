import numpy as np
import torch

from keeperiq_ml.features import FEATURES_PER_FRAME, sequence_features
from keeperiq_ml.metrics import analyse_shot_stopping, body_height_px, smooth, track_to_array
from keeperiq_ml.model import TECHNIQUES, KeeperNet
from keeperiq_ml.train import train


def skeleton(cx, hip_y, arms=0.0):
    lm = [{"x": cx, "y": hip_y, "v": 0.95} for _ in range(33)]
    sh = hip_y - 120
    pts = {0: (cx, sh - 50), 11: (cx + 40, sh), 12: (cx - 40, sh), 13: (cx + 55, sh + 50), 14: (cx - 55, sh + 50),
           15: (cx + 45 + arms, hip_y - 60), 16: (cx - 45, hip_y - 60), 23: (cx + 25, hip_y), 24: (cx - 25, hip_y),
           25: (cx + 70, hip_y + 90), 26: (cx - 70, hip_y + 90), 27: (cx + 30, hip_y + 180), 28: (cx - 30, hip_y + 180)}
    for k, (x, y) in pts.items():
        lm[k] = {"x": x, "y": y, "v": 0.95}
    return lm


def synthetic(reaction=0.3, dive=1.0, recover=0.8, fps=60):
    H, frames, shot = 400, [], 1.0
    for i in range(5 * fps + 1):
        t = i / fps
        cx, hy, arms = 640.0, 400.0, 0.0
        on = shot + reaction
        if t > on:
            k = min(1, (t - on) / 0.5)
            cx, hy, arms = 640 + k * dive * H, 400 + k * 0.3 * H, k * 120
            land = on + 0.5
            if t > land + recover:
                hy, arms = 400, 0
            elif t > land:
                hy = 400 + 0.3 * H * (1 - (t - land) / recover)
        frames.append({"t": t, "lm": skeleton(cx, hy, arms)})
    return {"fps": fps, "width": 1920, "height": 1080, "duration": 5, "frames": frames}


def test_metrics_match_ground_truth():
    res = analyse_shot_stopping(synthetic(), [1.0])
    rep = res["reps"][0]
    assert abs(res["body_height_px"] - 400) < 5
    assert abs(rep["reaction_ms"] - 300) <= 50
    assert 0.9 < rep["dive_displacement"] < 1.1
    assert rep["direction"] == "right"
    assert 400 < rep["recovery_ms"] < 600


def test_no_movement_gives_no_reaction():
    rep = analyse_shot_stopping(synthetic(reaction=10), [1.0])["reps"][0]
    assert rep["reaction_ms"] is None


def test_features_shape():
    t, raw = track_to_array(synthetic())
    lm = smooth(raw)
    f = sequence_features(lm, 60, body_height_px(lm), length=48)
    assert f.shape == (48, FEATURES_PER_FRAME)
    assert np.isfinite(f).all()


def test_keepernet_learns_dive_vs_still():
    """Sanity check: the model can separate diving clips from still set positions."""
    rng = np.random.default_rng(0)
    X, y = [], []
    for i in range(60):
        dive = i % 2 == 0
        tr = synthetic(reaction=0.25 + rng.random() * 0.2 if dive else 10, dive=0.8 + rng.random() * 0.4)
        t, raw = track_to_array(tr)
        lm = smooth(raw)
        m = (t >= 0.8) & (t <= 2.5)
        X.append(sequence_features(lm[m], 60, body_height_px(lm)))
        y.append(TECHNIQUES.index("extension_dive" if dive else "set_position"))
    X = torch.tensor(np.stack(X))
    yc = torch.tensor(y)
    yq = torch.full((len(y),), float("nan"))
    model, hist = train(X, yc, yq, epochs=15, verbose=False)
    assert hist[-1] >= 0.9
    logits, q = KeeperNet(in_features=X.shape[-1])(X[:4])
    assert logits.shape == (4, len(TECHNIQUES)) and q.shape == (4,)
