import { Link } from 'react-router-dom'
import { LineChart, scoreColor } from '../components/Charts'
import { fmtDate, useAssessments } from '../lib/hooks'
import { CATEGORY_LABELS } from '../analysis/scoring'
import type { CategoryId } from '../analysis/types'

const COLORS: Record<CategoryId, string> = {
  reflexes: '#22d3a6', diving: '#5aa9ff', positioning: '#f5b83d', agility: '#c084fc', recovery: '#f0616d', handling: '#93a3c0', distribution: '#64748b',
}

export default function Progress() {
  const { items } = useAssessments()
  if (!items) return <div className="container page muted">Loading…</div>
  const chrono = [...items].reverse()
  if (chrono.length < 1) {
    return (
      <div className="container page empty">
        <h2>No progress to show yet</h2>
        <p className="muted">Complete an assessment, then repeat it in a few weeks to track your improvement.</p>
        <Link className="btn primary" to="/app/assess">Start an assessment</Link>
      </div>
    )
  }
  const ids = Object.keys(CATEGORY_LABELS) as CategoryId[]
  const first = chrono[0], last = chrono[chrono.length - 1]

  return (
    <div className="container page">
      <div className="eyebrow">KeeperIQ Analytics</div>
      <h2>Your development over time</h2>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>KeeperIQ Global Rating</h3>
        <LineChart series={[{ name: 'KGR', color: '#22d3a6', points: chrono.map((a, i) => ({ x: i, y: a.result.overall })) }]} />
        <p className="small muted">{chrono.length} assessments from {fmtDate(first.createdAt)} to {fmtDate(last.createdAt)}</p>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h3>Categories</h3>
        <LineChart
          series={ids.map((id) => ({
            name: CATEGORY_LABELS[id],
            color: COLORS[id],
            points: chrono.map((a, i) => ({ x: i, y: a.result.categories.find((c) => c.id === id)?.score ?? null })),
          }))}
        />
        <div className="legend">{ids.map((id) => <span key={id}><i style={{ background: COLORS[id] }} />{CATEGORY_LABELS[id]}</span>)}</div>
      </div>

      {chrono.length >= 2 && (
        <div className="card" style={{ marginTop: 18 }}>
          <h3>First vs latest</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Category</th><th>First</th><th>Latest</th><th>Change</th></tr></thead>
              <tbody>
                {[{ id: 'overall', label: 'Overall (KGR)' }, ...ids.map((id) => ({ id, label: CATEGORY_LABELS[id] }))].map(({ id, label }) => {
                  const get = (a: typeof first) => (id === 'overall' ? a.result.overall : a.result.categories.find((c) => c.id === id)?.score ?? null)
                  const f = get(first), l = get(last)
                  const d = f != null && l != null ? l - f : null
                  return (
                    <tr key={id}>
                      <td>{label}</td>
                      <td style={{ color: scoreColor(f) }}>{f ?? '–'}</td>
                      <td style={{ color: scoreColor(l), fontWeight: 700 }}>{l ?? '–'}</td>
                      <td style={{ color: d == null ? undefined : d >= 0 ? '#22d3a6' : '#f0616d' }}>{d == null ? '–' : `${d >= 0 ? '+' : ''}${d}`}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <p className="small muted">Compare assessments recorded with the same drill and camera set-up for the most reliable trend.</p>
        </div>
      )}
    </div>
  )
}
