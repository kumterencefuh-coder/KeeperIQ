# KeeperIQ

**Train. Analyse. Improve. Get Discovered.**

KeeperIQ is an AI goalkeeper assessment, coaching and talent-discovery platform. A goalkeeper records a structured drill on a phone, and KeeperIQ tracks their body with pose estimation, measures how they move, scores them against age-group benchmarks and builds a training plan. If they choose to, they can publish a verified profile that scouts and academies can search.

The goal is to make professional-level goalkeeper assessment available to every goalkeeper, whatever their country, budget or access to a coach.

## The four systems

| System | What it does | Where |
|---|---|---|
| KeeperIQ AI | Video analysis and technical assessment | `src/analysis/`, `ml/` |
| KeeperIQ Academy | Exercise library and training plans built from each assessment | `src/pages/Academy.tsx`, `src/analysis/coach.ts` |
| KeeperIQ Scouting | Verified scouts search approved goalkeeper profiles; contact is brokered | `worker/`, `db/schema.sql`, `src/pages/Scouting.tsx` |
| KeeperIQ Analytics | Progress across assessments, per category and per measurement | `src/pages/Progress.tsx`, `src/components/Charts.tsx` |

## How an assessment works

1. **Record a drill** from a fixed camera: shot-stopping (several shots) or lateral footwork.
2. **Mark the moments** in the video: each shot, or the start and end of the footwork run.
3. **Pose estimation.** MediaPipe Pose Landmarker finds 33 body landmarks on every sampled frame and follows the goalkeeper when other people are in shot.
4. **Measurements.** Landmarks are smoothed and normalised by the goalkeeper's own body height, so camera distance and player size do not change the result. KeeperIQ measures:
   - reaction time, from the shot to the sustained onset of hip movement
   - dive distance and hand reach, in body heights
   - peak lateral speed
   - recovery time from the lowest point back to a ready position
   - set position: knee angle, stance width, hand height, stability and torso lean
   - footwork: speed, range, head stability, bent-knee share and crossovers
5. **KeeperIQ Global Rating (KGR).** Each measurement is graded against age-group benchmarks (U12, U15, U17, U20, Senior), then combined into seven categories and an overall score from 0 to 100. Handling and distribution can't be measured reliably from pose alone yet, so a coach can enter them.
6. **AI Coach.** Weak measurements are turned into prioritised issues, each with specific exercises and doses.

Every score in the report shows the raw measurement and the benchmark beside it. Nothing is a black box. Each report also carries a confidence level based on video quality: detection rate, landmark visibility and how large the goalkeeper is in the frame.

## Privacy by design

Video analysis runs entirely in the browser. Videos and assessments are stored on the player's own device in IndexedDB and are never uploaded. Only a goalkeeper who opts in sends a profile summary to the Scouting Network. Profiles are reviewed before scouts can see them, under-18s need guardian consent, and phone numbers are never shown to scouts.

## Architecture

```
Browser (React + TypeScript)
  ├─ MediaPipe Pose (WebAssembly, on-device)
  ├─ analysis engine: metrics → scoring → coaching
  └─ IndexedDB: videos, assessments, profile
        │ opt-in profile publish only
        ▼
Cloudflare Worker (TypeScript)  ──►  Neon Postgres
  /api/profiles, /api/scout/*, /api/waitlist

Python ML service (ml/), for clubs and academies
  OpenCV decoding → MediaPipe Pose → NumPy metrics → PyTorch KeeperNet
  FastAPI: POST /analyse
```

**Why this stack.** The analysis runs on the goalkeeper's own device, so the platform has no per-video GPU cost and works for players anywhere. React with Vite produces a fast static app, and a Cloudflare Worker serves it with the API at the edge, so no separate Node.js server is needed. The Python service gives clubs batch analysis on a server and is where learned models are trained.

### Python ML service

- `pose.py` decodes video with OpenCV using each frame's real timestamp. Phone and browser videos often have a variable frame rate, and assuming a fixed rate distorts every timing.
- `metrics.py` is a NumPy port of the browser measurements, so both give the same numbers.
- `features.py` and `model.py` define KeeperNet, a PyTorch model over pose sequences: a 1D convolution, a bidirectional GRU, then two heads. One head classifies the technique, such as a collapse dive or an extension dive. The other predicts a 0–100 coach quality rating.
- `train.py` trains KeeperNet on coach-labelled clips (see `docs/VALIDATION.md`).

## Running it

Web app:

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # analysis engine tests
npm run build
```

Python service (Python 3.11):

```bash
cd ml
python -m venv .venv
.venv\Scripts\activate            # Windows; use source .venv/bin/activate elsewhere
pip install -r requirements.txt
pytest
uvicorn keeperiq_ml.server:app --port 8000
```

```bash
curl -X POST http://localhost:8000/analyse -F "video=@dive.mp4" -F "shots=1.5,6.2" -F "fps=30"
```

Scouting Network backend:

```bash
psql "$DATABASE_URL" -f db/schema.sql
npx wrangler secret put DATABASE_URL
npm run deploy
```

## Status and validation

- The analysis engine is tested against synthetic dives with known answers. On a real-pose test video with a 200 ms reaction built in, the Python pipeline measured 200 ms.
- **The benchmarks are provisional.** They come from published goalkeeper biomechanics ranges, and they must be validated by qualified goalkeeper coaches before KGR is presented as a standard. The protocol is in `docs/VALIDATION.md`.
- KeeperNet has no trained weights yet. It needs a coach-labelled dataset first.

## Roadmap

| Phase | Scope | State |
|---|---|---|
| 1 | Website, profiles, video input | Done |
| 2 | AI video analysis and technical assessments | Done for shot-stopping and footwork drills |
| 3 | KGR, reports, AI coaching | Done; benchmarks need coach validation |
| 4 | Rankings, academies, scouting portal | Scouting API and portal built; leaderboard next |
| 5 | Match analysis, learned models, international expansion | KeeperNet and training pipeline ready for data |
