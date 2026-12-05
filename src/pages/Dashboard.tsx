import { Link } from 'react-router-dom'
import { CategoryBars, ScoreRing, scoreColor } from '../components/Charts'
import { fmtDate, useAssessments, useProfile } from '../lib/hooks'
import { drillById } from '../analysis/drills'

export default function Dashboard() {
  const { items } = useAssessments()
  const { profile } = useProfile()
  if (!items || !profile) return <div className="container page muted">Loading…</div>
  const latest = items[0]

  return (
    <div className="container page">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 24 }}>
        <div>
          <div className="eyebrow">Dashboard</div>
          <h2 style={{ margin: 0 }}>{profile.name ? `Welcome, ${profile.name.split(' ')[0]}` : 'Your goalkeeper dashboard'}</h2>
        </div>
        <Link className="btn primary" to="/app/assess">+ New assessment</Link>
      </div>

      {!profile.name && (
        <div className="notice info">
          Complete your <Link to="/app/profile">goalkeeper profile</Link> so your ratings use the right age group and your player card is ready for scouts.
        </div>
      )}

      {!latest ? (
        <div className="card empty">
          <h3>No assessments yet</h3>
          <p className="muted">Film a 30-second shot-stopping drill and get your first KeeperIQ Global Rating.</p>
          <Link className="btn primary" to="/app/assess">Start your first assessment</Link>
        </div>
      ) : (
        <>
          <div className="grid g2">
            <div className="card row" style={{ gap: 24, alignItems: 'center' }}>
              <ScoreRing score={latest.result.overall} size={150} label="KGR" />
              <div>
                <div className="eyebrow">Latest rating</div>
                <h3>{latest.result.classification}</h3>
                <p className="muted small">
                  {drillById(latest.drill).name} · {latest.ageGroup} · {fmtDate(latest.createdAt)}
                  <br />Measured {latest.result.measuredCount} of 7 categories
                </p>
                <Link className="btn sm" to={`/app/report/${latest.id}`}>Open report</Link>
              </div>
            </div>
            <div className="card">
              <div className="eyebrow">Category breakdown</div>
              <CategoryBars cats={latest.result.categories} />
            </div>
          </div>

          {latest.result.recommendations[0] && (
            <div className="card" style={{ marginTop: 18 }}>
              <div className="eyebrow">AI Coach · top priority</div>
              <h3>{latest.result.recommendations[0].issue}</h3>
              <p className="muted">{latest.result.recommendations[0].detail}</p>
              <Link to={`/app/report/${latest.id}#coach`}>See your training plan →</Link>
            </div>
          )}

          <h3 style={{ marginTop: 36 }}>All assessments</h3>
          <div className="card table-wrap">
            <table>
              <thead><tr><th>Date</th><th>Drill</th><th>Age group</th><th>KGR</th><th>Confidence</th><th></th></tr></thead>
              <tbody>
                {items.map((a) => (
                  <tr key={a.id}>
                    <td>{fmtDate(a.createdAt)}</td>
                    <td>{a.title || drillById(a.drill).name}</td>
                    <td>{a.ageGroup}</td>
                    <td style={{ fontWeight: 800, color: scoreColor(a.result.overall) }}>{a.result.overall ?? '–'}</td>
                    <td><span className={`pill ${a.result.quality.confidence === 'high' ? 'ok' : a.result.quality.confidence === 'medium' ? 'warn' : 'bad'}`}>{a.result.quality.confidence}</span></td>
                    <td><Link to={`/app/report/${a.id}`}>View</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
