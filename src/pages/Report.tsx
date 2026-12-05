import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Assessment, CoachRatings } from '../analysis/types'
import { db } from '../lib/db'
import { fmtDate, useAssessments } from '../lib/hooks'
import { recompute } from '../analysis/analyse'
import { drillById } from '../analysis/drills'
import { CategoryBars, Radar, ScoreRing, scoreColor } from '../components/Charts'
import { SkeletonPlayer, type TimelineMark } from '../components/SkeletonPlayer'

export default function Report() {
  const { id = '' } = useParams()
  const nav = useNavigate()
  const { items } = useAssessments()
  const [a, setA] = useState<Assessment | null | undefined>(undefined)
  const [videoUrl, setVideoUrl] = useState('')
  const [skeleton, setSkeleton] = useState(true)

  useEffect(() => {
    let u = ''
    db.getAssessment(id).then((x) => setA(x ?? null))
    db.getVideo(id).then((b) => { if (b) { u = URL.createObjectURL(b); setVideoUrl(u) } }).catch(() => {})
    return () => { if (u) URL.revokeObjectURL(u) }
  }, [id])

  const previous = useMemo(() => {
    if (!a || !items) return undefined
    return items.find((x) => x.id !== a.id && x.drill === a.drill && x.createdAt < a.createdAt)
  }, [a, items])

  if (a === undefined) return <div className="container page muted">Loading report…</div>
  if (a === null) return <div className="container page empty"><h2>Report not found</h2><Link className="btn" to="/app">Back to dashboard</Link></div>

  const r = a.result
  const q = r.quality

  const updateCoach = async (c: CoachRatings) => {
    const result = recompute(a.result, c)
    const next = { ...a, coach: c, result }
    await db.saveAssessment(next)
    setA(next)
  }

  const remove = async () => {
    if (!confirm('Delete this assessment and its video from this device?')) return
    await db.deleteAssessment(a.id)
    nav('/app')
  }

  const marks: TimelineMark[] = []
  r.reps.forEach((rep, i) => {
    marks.push({ t: rep.shotT, color: '#f5b83d', label: `Strike ${i + 1}` })
    if (rep.onsetT != null) marks.push({ t: rep.onsetT, color: '#22d3a6', label: `Movement ${i + 1}` })
    if (rep.landingT != null) marks.push({ t: rep.landingT, color: '#f0616d', label: `Landing ${i + 1}` })
    if (rep.recoveredT != null) marks.push({ t: rep.recoveredT, color: '#5aa9ff', label: `Recovered ${i + 1}` })
  })
  if (r.footwork) {
    marks.push({ t: r.footwork.startT, color: '#f5b83d', label: 'Start' }, { t: r.footwork.endT, color: '#f5b83d', label: 'End' })
  }

  const delta = previous?.result.overall != null && r.overall != null ? r.overall - previous.result.overall : null

  return (
    <div className="container page">
      <div className="row no-print" style={{ justifyContent: 'space-between', marginBottom: 16 }}>
        <Link to="/app">← Dashboard</Link>
        <div className="row">
          <button className="btn sm" onClick={() => window.print()}>Print / PDF</button>
          <button className="btn sm danger" onClick={remove}>Delete</button>
        </div>
      </div>

      <div className="grid g2">
        <div className="card row" style={{ gap: 24 }}>
          <ScoreRing score={r.overall} size={170} label="KGR" />
          <div style={{ flex: 1, minWidth: 200 }}>
            <div className="eyebrow">{drillById(a.drill).name}</div>
            <h2 style={{ marginBottom: 6 }}>{r.classification}</h2>
            <p className="muted small" style={{ marginBottom: 8 }}>
              {a.ageGroup} benchmarks · {fmtDate(a.createdAt)} · {a.videoName}
            </p>
            <div className="row">
              <span className={`pill ${q.confidence === 'high' ? 'ok' : q.confidence === 'medium' ? 'warn' : 'bad'}`}>{q.confidence} confidence</span>
              <span className="pill">{r.measuredCount}/7 categories</span>
              {delta != null && <span className={`pill ${delta >= 0 ? 'ok' : 'bad'}`}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)} vs last</span>}
            </div>
            {r.strengths.length > 0 && <p className="small" style={{ marginTop: 12 }}><b>Strengths:</b> {r.strengths.join(', ')}</p>}
          </div>
        </div>
        <div className="card" style={{ display: 'grid', placeItems: 'center' }}>
          <Radar cats={r.categories} compare={previous?.result.categories} />
          {previous && <p className="small muted" style={{ margin: 0 }}>Dashed line: previous assessment ({fmtDate(previous.createdAt)})</p>}
        </div>
      </div>

      {q.warnings.length > 0 && (
        <div className="notice" style={{ marginTop: 18 }}>
          <b>Recording quality notes</b>
          <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>{q.warnings.map((w) => <li key={w} className="small">{w}</li>)}</ul>
        </div>
      )}

      <div className="grid split" style={{ marginTop: 18 }}>
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>Skeleton replay</h3>
            <label className="row small" style={{ gap: 6, margin: 0 }}>
              <input type="checkbox" checked={skeleton} onChange={(e) => setSkeleton(e.target.checked)} /> Show skeleton
            </label>
          </div>
          <div style={{ marginTop: 12 }}>
            {videoUrl ? (
              <SkeletonPlayer src={videoUrl} track={a.track} marks={marks} showSkeleton={skeleton} />
            ) : (
              <p className="muted small">The original video is not stored on this device, so replay is unavailable. Your measurements are kept.</p>
            )}
          </div>
          <div className="legend">
            <span><i style={{ background: '#f5b83d' }} />Strike</span>
            <span><i style={{ background: '#22d3a6' }} />First movement</span>
            <span><i style={{ background: '#f0616d' }} />Landing</span>
            <span><i style={{ background: '#5aa9ff' }} />Back in set position</span>
          </div>
        </div>
        <div className="card">
          <h3>Category scores</h3>
          <CategoryBars cats={r.categories} />
          <h3 style={{ marginTop: 20 }}>Coach-rated categories</h3>
          <p className="small muted">Handling and distribution need ball tracking, which is still in development. A coach can rate them here (0–100); they are then included in the overall rating.</p>
          {(['handling', 'distribution'] as const).map((k) => (
            <div className="field" key={k}>
              <label className="row" style={{ justifyContent: 'space-between' }}>
                <span style={{ textTransform: 'capitalize' }}>{k}</span>
                <span className="muted">{a.coach[k] ?? 'not rated'}</span>
              </label>
              <div className="row" style={{ flexWrap: 'nowrap' }}>
                <input type="range" min={0} max={100} value={a.coach[k] ?? 50} onChange={(e) => updateCoach({ ...a.coach, [k]: Number(e.target.value) })} />
                {a.coach[k] != null && <button className="btn sm" onClick={() => updateCoach({ ...a.coach, [k]: undefined })}>Clear</button>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h3>Measurements</h3>
        <p className="small muted">BH = body heights (distances are scaled to your own height so the camera distance doesn't matter). Benchmarks are for {a.ageGroup}.</p>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Category</th><th>Measurement</th><th>Your value</th><th>Benchmark</th><th>Score</th></tr></thead>
            <tbody>
              {r.categories.flatMap((c) =>
                c.metrics.map((m) => (
                  <tr key={c.id + m.key}>
                    <td>{c.label}</td>
                    <td>{m.label}</td>
                    <td><b>{m.value ?? '–'}</b>{m.value != null ? m.unit : ''}</td>
                    <td className="muted small">{m.benchmark}</td>
                    <td style={{ fontWeight: 800, color: scoreColor(m.score) }}>{m.score ?? '–'}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>
      </div>

      {r.reps.length > 0 && (
        <div className="card" style={{ marginTop: 18 }}>
          <h3>Shot-by-shot</h3>
          <div className="table-wrap">
            <table>
              <thead><tr><th>#</th><th>Strike</th><th>Reaction</th><th>Direction</th><th>Dive</th><th>Reach</th><th>Peak speed</th><th>Recovery</th></tr></thead>
              <tbody>
                {r.reps.map((rep, i) => (
                  <tr key={i}>
                    <td>{i + 1}</td>
                    <td>{rep.shotT.toFixed(2)} s</td>
                    <td>{rep.reactionMs != null ? `${rep.reactionMs} ms` : <span className="muted">no movement found</span>}</td>
                    <td>{rep.direction ?? '–'}</td>
                    <td>{rep.diveDisplacement != null ? `${rep.diveDisplacement.toFixed(2)} BH` : '–'}</td>
                    <td>{rep.reach != null ? `${rep.reach.toFixed(2)} BH` : '–'}</td>
                    <td>{rep.peakLateralSpeed != null ? `${rep.peakLateralSpeed.toFixed(1)} BH/s` : '–'}</td>
                    <td>{rep.recoveryMs != null ? `${rep.recoveryMs} ms` : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small muted" style={{ marginTop: 8 }}>Direction is from the camera's point of view. Timing resolution is ±{Math.round(1000 / a.track.fps)} ms at {a.track.fps} fps.</p>
        </div>
      )}

      <div className="card" id="coach" style={{ marginTop: 18 }}>
        <div className="eyebrow">KeeperIQ AI Coach</div>
        <h3>Your training plan</h3>
        {r.recommendations.length === 0 ? (
          <p className="muted">No major weaknesses were found in the measured categories. Keep training and test again in 4 weeks, or try the other drill to measure more categories.</p>
        ) : (
          r.recommendations.map((rec) => (
            <div className="rec" key={rec.issue}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h3 style={{ margin: 0 }}>{rec.issue}</h3>
                <span className={`pill ${rec.priority === 1 ? 'bad' : rec.priority === 2 ? 'warn' : ''}`}>Priority {rec.priority}</span>
              </div>
              <p className="muted" style={{ marginTop: 6 }}>{rec.detail}</p>
              <div className="grid g3">
                {rec.exercises.map((ex) => (
                  <div className="ex" key={ex.name}>
                    <b>{ex.name}</b> <span className="pill" style={{ marginLeft: 4 }}>{ex.dose}</span>
                    <p className="small muted" style={{ margin: '6px 0 0' }}>{ex.how}</p>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
        <p className="small muted" style={{ marginTop: 12 }}>Re-test with the same drill and camera set-up in 3–4 weeks to track your progress.</p>
      </div>
    </div>
  )
}
