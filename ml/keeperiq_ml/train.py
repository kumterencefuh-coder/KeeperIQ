"""Train KeeperNet on coach-labelled clips.

Dataset format (JSONL, one clip per line):
    {"track": <PoseTrack JSON>, "start": 1.0, "end": 2.6,
     "technique": "extension_dive", "quality": 78}

Usage:
    python -m keeperiq_ml.train data/clips.jsonl --epochs 40 --out models/keepernet.pt
"""
from __future__ import annotations

import argparse
import json
import random
from pathlib import Path

import numpy as np
import torch

from .features import sequence_features
from .metrics import body_height_px, smooth, track_to_array
from .model import TECHNIQUES, KeeperNet, loss_fn


def load_clips(path: str | Path, length: int = 48):
    X, yc, yq = [], [], []
    for line in Path(path).read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        clip = json.loads(line)
        t, raw = track_to_array(clip["track"])
        lm = smooth(raw)
        H = body_height_px(lm)
        m = (t >= clip.get("start", 0)) & (t <= clip.get("end", t[-1]))
        if m.sum() < 4 or np.isnan(H):
            continue
        X.append(sequence_features(lm[m], clip["track"]["fps"], H, length))
        yc.append(TECHNIQUES.index(clip["technique"]) if clip["technique"] in TECHNIQUES else TECHNIQUES.index("other"))
        yq.append(float(clip["quality"]) if clip.get("quality") is not None else np.nan)
    return torch.tensor(np.stack(X)), torch.tensor(yc), torch.tensor(yq, dtype=torch.float32)


def train(X, yc, yq, epochs=40, lr=2e-3, batch=32, val_split=0.2, seed=0, verbose=True):
    torch.manual_seed(seed)
    random.seed(seed)
    idx = list(range(len(X)))
    random.shuffle(idx)
    n_val = int(len(idx) * val_split)
    val, tr = idx[:n_val], idx[n_val:]
    model = KeeperNet(in_features=X.shape[-1])
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-3)
    history = []
    for ep in range(epochs):
        model.train()
        random.shuffle(tr)
        for i in range(0, len(tr), batch):
            b = tr[i: i + batch]
            if len(b) < 2:
                continue
            logits, q = model(X[b])
            loss = loss_fn(logits, q, yc[b], yq[b])
            opt.zero_grad()
            loss.backward()
            opt.step()
        acc = evaluate(model, X[val], yc[val]) if val else float("nan")
        history.append(acc)
        if verbose:
            print(f"epoch {ep + 1:3d}  loss {loss.item():.4f}  val_acc {acc:.3f}")
    return model, history


@torch.no_grad()
def evaluate(model, X, yc) -> float:
    model.eval()
    logits, _ = model(X)
    return float((logits.argmax(-1) == yc).float().mean())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("data")
    ap.add_argument("--epochs", type=int, default=40)
    ap.add_argument("--out", default="models/keepernet.pt")
    a = ap.parse_args()
    X, yc, yq = load_clips(a.data)
    model, _ = train(X, yc, yq, epochs=a.epochs)
    Path(a.out).parent.mkdir(parents=True, exist_ok=True)
    torch.save({"state_dict": model.state_dict(), "techniques": TECHNIQUES, "in_features": X.shape[-1]}, a.out)
    print(f"saved {a.out}")


if __name__ == "__main__":
    main()
