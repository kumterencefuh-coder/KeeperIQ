import { Link } from 'react-router-dom'
import { exerciseLibrary } from '../analysis/coach'
import { CATEGORY_LABELS } from '../analysis/scoring'
import type { CategoryId, Exercise } from '../analysis/types'
import { useAssessments } from '../lib/hooks'

const WARM_UP: Exercise = { name: 'Goalkeeper warm-up', dose: '10 min', how: 'Jog, dynamic stretches, footwork ladder, then easy handling (catches at chest, high and low).' }
const COOL_DOWN: Exercise = { name: 'Cool-down & mobility', dose: '8 min', how: 'Easy jog, hip openers, shoulder and wrist mobility, light stretching.' }

/** KeeperIQ Academy: a personalised 4-week programme built from the latest assessment. */
export default function Academy() {
  const { items } = useAssessments()
  const lib = exerciseLibrary()
  const latest = items?.find((a) => a.result.recommendations.length > 0)
  const focus = latest?.result.recommendations.slice(0, 3) ?? []

  const weeks = [1, 2, 3, 4].map((w) => ({
    week: w,
    theme: w === 1 ? 'Technique foundations' : w === 2 ? 'Build volume' : w === 3 ? 'Power & speed' : 'Test week',
    sessions: [0, 1, 2].map((s) => {
      const rec = focus[(s + w) % Math.max(1, focus.length)]
      const main = rec ? rec.exercises.slice(0, w >= 3 ? 3 : 2) : []
      return { title: rec ? rec.issue : 'General goalkeeping', exercises: [WARM_UP, ...main, COOL_DOWN] }
    }),
  }))

  return (
    <div className="container page">
      <div className="eyebrow">KeeperIQ Academy</div>
      <h2>Training programmes</h2>
      <p className="muted" style={{ maxWidth: 720 }}>
        Every assessment feeds your programme. KeeperIQ Academy turns your weakest measurements into a 4-week plan with three
        sessions a week, then asks you to re-test so you can see the change in Analytics.
      </p>

      {latest ? (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>Your 4-week plan</h3>
            <span className="pill ok">Built from your assessment · KGR {latest.result.overall}</span>
          </div>
          <p className="small muted">Focus: {focus.map((f) => f.issue.toLowerCase()).join(' · ')}</p>
          <div className="grid g2" style={{ marginTop: 12 }}>
            {weeks.map((w) => (
              <div key={w.week} className="ex">
                <b>Week {w.week}: {w.theme}</b>
                {w.week === 4 ? (
                  <p className="small muted" style={{ margin: '6px 0 0' }}>
                    Two lighter sessions, then <Link to="/app/assess">repeat your assessment</Link> with the same drill and camera set-up.
                  </p>
                ) : (
                  <ol className="small" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
                    {w.sessions.map((s, i) => (
                      <li key={i} style={{ marginBottom: 6 }}>
                        <b>{s.title}</b>
                        <div className="muted">{s.exercises.map((e) => `${e.name} (${e.dose})`).join(' → ')}</div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="notice info">
          <Link to="/app/assess">Complete an assessment</Link> to get a personalised programme. Meanwhile, browse the full exercise library below.
        </div>
      )}

      <h3 style={{ marginTop: 32 }}>Exercise library</h3>
      {(Object.keys(lib) as CategoryId[]).map((cat) => (
        <div className="card" key={cat} style={{ marginTop: 14 }}>
          <div className="eyebrow">{CATEGORY_LABELS[cat]}</div>
          {lib[cat].map((g) => (
            <div key={g.issue} style={{ marginBottom: 12 }}>
              <b>{g.issue}</b>
              <div className="grid g3">
                {g.exercises.map((e) => (
                  <div className="ex" key={e.name}>
                    <b>{e.name}</b> <span className="pill">{e.dose}</span>
                    <p className="small muted" style={{ margin: '6px 0 0' }}>{e.how}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}
