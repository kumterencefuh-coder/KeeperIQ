import { Link } from 'react-router-dom'
import { Radar } from '../components/Charts'
import type { CategoryScore } from '../analysis/types'

const demo: CategoryScore[] = [
  ['reflexes', 'Reflexes', 88], ['diving', 'Diving', 84], ['positioning', 'Set Position', 79], ['agility', 'Agility', 91],
  ['recovery', 'Recovery', 76], ['handling', 'Handling', 82], ['distribution', 'Distribution', 71],
].map(([id, label, score]) => ({ id, label, score, source: 'measured', metrics: [] }) as unknown as CategoryScore)

const features = [
  ['🎥', 'AI video analysis', 'Upload a drill video. Pose estimation tracks 33 body points on every frame to measure your movement.'],
  ['⏱️', 'Real measurements', 'Reaction time in milliseconds, dive distance, hand reach, explosive speed and recovery time. Each one is a measurement, not a guess.'],
  ['📊', 'KeeperIQ Global Rating', 'A standardised 0–100 rating with separate benchmarks for U12, U15, U17, U20 and Senior keepers.'],
  ['🧠', 'AI Coach', 'Finds your weak points and prescribes specific goalkeeper exercises with sets and reps.'],
  ['📈', 'Progress tracking', 'Compare every assessment with your last one and watch each category improve.'],
  ['🪪', 'Digital player profile', 'A professional goalkeeper card with your verified ratings, ready to share with academies.'],
]

export default function Landing() {
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <div className="eyebrow">Goalkeeper intelligence platform</div>
            <h1>Professional goalkeeper assessment for every keeper, everywhere.</h1>
            <p className="tagline">Train. Analyse. Improve. Get Discovered.</p>
            <p className="lead">
              Film a simple drill on your phone. KeeperIQ's computer vision measures your reactions, dives, footwork and
              recovery, rates you against keepers your age, and tells you exactly what to train next.
            </p>
            <div className="row" style={{ marginTop: 24 }}>
              <Link className="btn primary" to="/app/assess">Start a free assessment</Link>
              <Link className="btn" to="/method">How the analysis works</Link>
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>No account needed. Your video is analysed on your device and never uploaded.</p>
          </div>
          <div className="card" style={{ textAlign: 'center' }}>
            <div className="eyebrow">Example KeeperIQ Global Rating</div>
            <div className="score-big">83</div>
            <div className="pill ok" style={{ margin: '8px 0 4px' }}>Advanced Goalkeeper · U17</div>
            <Radar cats={demo} />
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="eyebrow">What you get</div>
          <h2>A goalkeeper coach, analyst and scout in one</h2>
          <div className="grid g3" style={{ marginTop: 24 }}>
            {features.map(([icon, title, text]) => (
              <div className="card feature" key={title}>
                <div className="icon">{icon}</div>
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" style={{ background: 'var(--bg-2)' }}>
        <div className="container">
          <div className="eyebrow">How it works</div>
          <h2>Three minutes from video to report</h2>
          <div className="grid g4" style={{ marginTop: 24 }}>
            {[
              ['1', 'Choose a drill', 'Shot-stopping or footwork test, with a simple camera set-up guide.'],
              ['2', 'Film & upload', 'Any phone works. 60 fps gives the most precise reaction times.'],
              ['3', 'Mark the strikes', 'Tap the frame where each shot is struck. That moment starts the reaction-time clock.'],
              ['4', 'Get your report', 'Rating, skeleton replay, measurements, benchmarks and a training plan.'],
            ].map(([n, t, d]) => (
              <div className="card" key={n}>
                <div className="pill ok">Step {n}</div>
                <h3 style={{ marginTop: 12 }}>{t}</h3>
                <p className="muted small">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="container grid g3">
          {[
            ['Grassroots goalkeepers', 'Beginners and amateurs who want to improve, with no coach required.'],
            ['Competitive goalkeepers', 'Players chasing academies and trials, with verified ratings that stand out.'],
            ['Clubs, academies & scouts', 'Standardised assessment for squads, and search for talent anywhere in the world.'],
          ].map(([t, d]) => (
            <div className="card" key={t}>
              <h3>{t}</h3>
              <p className="muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="section" style={{ background: 'var(--bg-2)' }}>
        <div className="container">
          <div className="eyebrow">Roadmap</div>
          <h2>Building the global standard for goalkeeper assessment</h2>
          <div className="table-wrap" style={{ marginTop: 20 }}>
            <table>
              <thead><tr><th>Phase</th><th>What ships</th><th>Status</th></tr></thead>
              <tbody>
                <tr><td>1</td><td>Profiles, video uploads, digital player card</td><td><span className="pill ok">Live</span></td></tr>
                <tr><td>2</td><td>AI video analysis: reaction, dive, footwork, recovery</td><td><span className="pill ok">Live</span></td></tr>
                <tr><td>3</td><td>Global Rating, AI coaching, progress tracking</td><td><span className="pill ok">Live (provisional benchmarks)</span></td></tr>
                <tr><td>4</td><td>Verified scouts, academies, age-group rankings</td><td><span className="pill warn">Early access</span></td></tr>
                <tr><td>5</td><td>Ball tracking (handling, distribution), match analysis</td><td><span className="pill">Research</span></td></tr>
              </tbody>
            </table>
          </div>
          <div className="row" style={{ marginTop: 28 }}>
            <Link className="btn primary" to="/app/assess">Assess yourself now</Link>
            <Link className="btn" to="/scouting">I'm a scout or academy</Link>
          </div>
        </div>
      </section>
    </>
  )
}
