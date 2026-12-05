"""KeeperIQ ML: server-side goalkeeper video analysis and learned technique models.

Modules
- pose:     OpenCV video decoding + MediaPipe Pose landmark extraction (same JSON schema as the web app)
- metrics:  NumPy implementation of the KeeperIQ measurements (reaction, dive, reach, recovery)
- features: pose-sequence normalisation shared by training and inference
- model:    PyTorch KeeperNet (temporal CNN + GRU) for technique classification and quality scoring
- train:    training loop for labelled clips
- server:   FastAPI service for batch analysis (clubs/academies, videos stored in Cloudflare R2)
"""

__version__ = "0.1.0"
