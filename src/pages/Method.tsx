import { Link } from 'react-router-dom'
import { BENCH, BANDS, CATEGORY_WEIGHTS, CATEGORY_LABELS } from '../analysis/scoring'
import type { CategoryId } from '../analysis/types'

export default function Method() {
  return (
    <div className="container page" style={{ maxWidth: 900 }}>
      <div className="eyebrow">Methodology</div>
      <h2>How KeeperIQ analyses a goalkeeper</h2>
      <p className="muted">
        KeeperIQ ratings come from measurements, not from an AI inventing numbers. Here is exactly what happens to your video.
      </p>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>1. Pose estimation, on your device</h3>
        <p className="muted">
          Google's MediaPipe Pose Landmarker (a deep neural network) runs in your browser and finds 33 body landmarks on every
          sampled frame: shoulders, elbows, wrists, hips, knees, ankles and more. If several people are visible (for example the shooter),
          KeeperIQ locks onto the goalkeeper and follows them frame to frame. Short detection gaps are filled by interpolation and
          the signal is smoothed. Long gaps are left empty, so movement is never invented.
        </p>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>2. Scale-free measurements</h3>
        <p className="muted">
          Distances are measured in <b>body heights (BH)</b>, estimated from your torso length, which stays the same when you crouch or dive.
          That means the camera distance and your height don't change your score.
        </p>
        <ul className="clean">
          <li><b>Reaction time:</b> time from the strike (which you mark) until your hips move faster than 0.7 BH/s for 3 consecutive frames.</li>
          <li><b>Dive distance and reach:</b> how far your hips and your furthest hand travel sideways within 1.5 s.</li>
          <li><b>Explosive speed:</b> peak sideways hip speed.</li>
          <li><b>Recovery:</b> time from your lowest point on the ground until your hips are back near set height.</li>
          <li><b>Set position:</b> knee angle, stance width, hand height and stillness during the 0.6 s before the strike.</li>
          <li><b>Footwork:</b> shuffle speed, crossed feet, head stability and how low you stay.</li>
        </ul>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>3. Age-group benchmarks</h3>
        <p className="muted">
          Each measurement is graded against a benchmark: <i>poor</i> = 35, <i>good</i> = 70, <i>elite</i> = 95. Time and speed benchmarks
          are adjusted for U12, U15, U17 and U20 so young keepers are not compared with adults. Senior reference values:
        </p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Measurement</th><th>Poor</th><th>Good</th><th>Elite</th></tr></thead>
            <tbody>
              <tr><td>Reaction time</td><td>{BENCH.reactionMs.poor} ms</td><td>{BENCH.reactionMs.good} ms</td><td>{BENCH.reactionMs.elite} ms</td></tr>
              <tr><td>Dive distance</td><td>{BENCH.diveDisplacement.poor} BH</td><td>{BENCH.diveDisplacement.good} BH</td><td>{BENCH.diveDisplacement.elite} BH</td></tr>
              <tr><td>Hand reach</td><td>{BENCH.reach.poor} BH</td><td>{BENCH.reach.good} BH</td><td>{BENCH.reach.elite} BH</td></tr>
              <tr><td>Peak sideways speed</td><td>{BENCH.peakLateralSpeed.poor} BH/s</td><td>{BENCH.peakLateralSpeed.good} BH/s</td><td>{BENCH.peakLateralSpeed.elite} BH/s</td></tr>
              <tr><td>Recovery time</td><td>{BENCH.recoveryMs.poor} ms</td><td>{BENCH.recoveryMs.good} ms</td><td>{BENCH.recoveryMs.elite} ms</td></tr>
              <tr><td>Knee angle (set)</td><td colSpan={3}>ideal {BANDS.kneeAngle.lo}–{BANDS.kneeAngle.hi}°</td></tr>
              <tr><td>Stance width (set)</td><td colSpan={3}>ideal {BANDS.stanceRatio.lo}–{BANDS.stanceRatio.hi}× shoulder width</td></tr>
            </tbody>
          </table>
        </div>
        <div className="notice info">
          <b>Validation status:</b> these benchmarks are provisional. They come from goalkeeper biomechanics literature and
          video-timing ranges, and are being calibrated with qualified goalkeeper coaches. Each report shows the raw measurement
          beside the score, so a coach can always check the numbers.
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>4. KeeperIQ Global Rating (KGR)</h3>
        <p className="muted">The overall rating is a weighted average of the categories that were actually measured. Categories that were not measured are left out and never guessed.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Category</th><th>Weight</th><th>Source</th></tr></thead>
            <tbody>
              {(Object.keys(CATEGORY_WEIGHTS) as CategoryId[]).map((id) => (
                <tr key={id}>
                  <td>{CATEGORY_LABELS[id]}</td>
                  <td>{Math.round(CATEGORY_WEIGHTS[id] * 100)}%</td>
                  <td className="muted">{id === 'handling' || id === 'distribution' ? 'Coach-rated (ball tracking in development)' : 'Measured from video'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted small" style={{ marginTop: 10 }}>Classes: Elite ≥ 90 · Advanced ≥ 80 · Competitive ≥ 70 · Developing ≥ 55 · Foundation &lt; 55.</p>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Tips for accurate results</h3>
        <ul className="clean">
          <li>Use a tripod, in landscape, 6–8 m in front of the goalkeeper.</li>
          <li>Film at 60 fps: reaction times become precise to ±17 ms instead of ±33 ms.</li>
          <li>Mark the exact strike frame. Use the frame-step buttons.</li>
          <li>Use the same drill and set-up each time so progress comparisons are fair.</li>
        </ul>
        <Link className="btn primary" to="/app/assess">Start an assessment</Link>
      </div>
    </div>
  )
}
