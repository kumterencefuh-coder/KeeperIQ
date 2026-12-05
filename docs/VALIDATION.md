# Validating KeeperIQ assessments

KGR is only worth something if a goalkeeper coach would agree with it. This protocol replaces the provisional benchmarks in `src/analysis/scoring.ts` with coach-validated norms. It also produces the labelled data that KeeperNet needs.

## 1. Check the measurements

Before scoring anything, confirm that the measurements themselves are right.

- **Reaction time.** Film 20 or more shots at 120 or 240 fps next to the normal phone recording. Mark the first visible movement by hand in the high-speed footage and compare it with KeeperIQ's reaction time. Target: median error under 40 ms.
- **Dive distance and reach.** Put cones at known distances on the ground and compare them with the measured body heights, using the goalkeeper's real height. Target: error under 10%.
- **Recovery time.** Mark by hand when the goalkeeper is back in a ready position. Target: median error under 120 ms.

Record the camera position, distance, frame rate and lighting for every clip. Failures usually come from the setup, not the model.

## 2. Collect coach ratings

- Recruit at least three qualified goalkeeper coaches, for example holders of a UEFA, CAF or national federation goalkeeping licence.
- Collect clips across every age group: U12, U15, U17, U20 and Senior. Aim for at least 40 goalkeepers per group.
- Each coach rates each clip from 0 to 100 per category, without seeing KeeperIQ's score, and labels the technique: set position, collapse dive, extension dive, high dive, lateral shuffle, recovery or other.
- Check agreement between coaches with the intraclass correlation coefficient. Use ICC(2,k), with a target above 0.75. Where coaches disagree a lot, refine the rating guide before collecting more.

## 3. Set the benchmarks

For each age group and measurement:

- **poor** is the 20th percentile of clips the coaches rated below 50,
- **good** is the median of clips rated 65 to 80,
- **elite** is the 80th percentile of clips rated 85 or above.

Replace the `BENCH` values and the `TIME_FACTOR` age scaling in `src/analysis/scoring.ts` with these. Keep the dataset version in the code comment so every score can be traced back.

## 4. Check the scores against the coaches

Hold back 20% of goalkeepers as a test set and compare KeeperIQ's category scores with the coaches' average rating.

| Check | Target |
|---|---|
| Spearman correlation per category | above 0.7 |
| Mean absolute error | under 8 points |
| Classification agreement, such as Developing vs Advanced | above 80% |

Check each age group, country and camera setup separately, so the score isn't fair for some players and biased against others.

## 5. Train KeeperNet

Export the labelled clips as JSONL, one clip per line:

```json
{"track": {"fps": 30, "width": 1920, "height": 1080, "duration": 6.2, "frames": []}, "start": 1.0, "end": 2.6, "technique": "extension_dive", "quality": 78}
```

Then train:

```bash
cd ml
python -m keeperiq_ml.train data/clips.jsonl --epochs 40 --out models/keepernet.pt
```

Only use KeeperNet's quality score in KGR once it beats the rule-based score on the step 4 test set.

## Consent

Every clip needs written consent from the player, and from a parent or guardian for under-18s. Clips are stored without names and can be deleted on request.
