"""KeeperNet: a PyTorch model over pose sequences.

Two heads, trained on clips labelled by qualified goalkeeper coaches:
- technique: which action was performed (and how), e.g. a collapse dive vs. an extension dive
- quality:   a coach rating 0..100 for the execution (used to calibrate KeeperIQ scores)

This turns rule-based measurements into a learned, coach-validated assessment. The model is
small (~120k params) so it can later be exported to ONNX and run in the browser.
"""
from __future__ import annotations

import torch
from torch import nn

from .features import FEATURES_PER_FRAME

TECHNIQUES = [
    "set_position",
    "collapse_dive",
    "extension_dive",
    "high_dive",
    "lateral_shuffle",
    "recovery",
    "other",
]


class KeeperNet(nn.Module):
    def __init__(self, in_features: int = FEATURES_PER_FRAME, hidden: int = 96, n_classes: int = len(TECHNIQUES)):
        super().__init__()
        self.temporal = nn.Sequential(
            nn.Conv1d(in_features, hidden, kernel_size=5, padding=2),
            nn.BatchNorm1d(hidden),
            nn.GELU(),
            nn.Conv1d(hidden, hidden, kernel_size=5, padding=2, dilation=1),
            nn.BatchNorm1d(hidden),
            nn.GELU(),
            nn.Dropout(0.2),
        )
        self.gru = nn.GRU(hidden, hidden, batch_first=True, bidirectional=True)
        # Bidirectional GRU gives 2*hidden per step; mean + max pooling doubles it again.
        self.technique = nn.Linear(hidden * 4, n_classes)
        self.quality = nn.Sequential(nn.Linear(hidden * 4, 64), nn.GELU(), nn.Linear(64, 1))

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        """x: (batch, time, features) -> (technique logits (B, C), quality 0..100 (B,))"""
        h = self.temporal(x.transpose(1, 2)).transpose(1, 2)
        h, _ = self.gru(h)
        pooled = torch.cat([h.mean(dim=1), h.max(dim=1).values], dim=-1)
        return self.technique(pooled), torch.sigmoid(self.quality(pooled)).squeeze(-1) * 100


def loss_fn(logits, quality, y_class, y_quality, quality_weight: float = 0.01):
    """Cross-entropy for technique + MSE for quality (ignored where the label is NaN)."""
    ce = nn.functional.cross_entropy(logits, y_class)
    mask = ~torch.isnan(y_quality)
    mse = nn.functional.mse_loss(quality[mask], y_quality[mask]) if mask.any() else logits.new_zeros(())
    return ce + quality_weight * mse
