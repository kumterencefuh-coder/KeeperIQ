import { useEffect, useState } from 'react'
import type { Profile } from '../analysis/types'
import { useAssessments, useProfile, fmtDate } from '../lib/hooks'
import { ageGroupFor } from '../analysis/scoring'
import { CategoryBars, ScoreRing } from '../components/Charts'
import { emptyProfile } from '../lib/db'

export default function ProfilePage() {
  const { profile, save } = useProfile()
  const { items } = useAssessments()
  const [p, setP] = useState<Profile>(emptyProfile)
  const [saved, setSaved] = useState(false)
  useEffect(() => { if (profile) setP(profile) }, [profile])
  if (!profile || !items) return <div className="container page muted">Loading…</div>

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => { setP({ ...p, [k]: v }); setSaved(false) }
  const best = items.find((a) => a.result.overall != null)
  const age = p.dateOfBirth ? ageGroupFor(p.dateOfBirth) : null

  return (
    <div className="container page">
      <div className="eyebrow">Digital player profile</div>
      <h2>Your goalkeeper card</h2>
      <div className="grid g2" style={{ marginTop: 16, alignItems: 'start' }}>
        <form
          className="card no-print"
          onSubmit={async (e) => { e.preventDefault(); await save(p); setSaved(true) }}
        >
          <div className="grid g2" style={{ gap: 12 }}>
            <div className="field"><label>Full name</label><input value={p.name} onChange={(e) => set('name', e.target.value)} required /></div>
            <div className="field"><label>Date of birth</label><input type="date" value={p.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} /></div>
            <div className="field"><label>Country</label><input value={p.country} onChange={(e) => set('country', e.target.value)} placeholder="e.g. Cameroon" /></div>
            <div className="field"><label>City</label><input value={p.city} onChange={(e) => set('city', e.target.value)} placeholder="e.g. Bambili" /></div>
            <div className="field"><label>Club / academy</label><input value={p.club} onChange={(e) => set('club', e.target.value)} /></div>
            <div className="field"><label>Height (cm)</label><input type="number" min={100} max={230} value={p.heightCm ?? ''} onChange={(e) => set('heightCm', e.target.value ? Number(e.target.value) : null)} /></div>
            <div className="field">
              <label>Dominant hand</label>
              <select value={p.dominantHand} onChange={(e) => set('dominantHand', e.target.value as Profile['dominantHand'])}>
                <option value="">–</option><option value="right">Right</option><option value="left">Left</option>
              </select>
            </div>
            <div className="field">
              <label>Preferred foot</label>
              <select value={p.preferredFoot} onChange={(e) => set('preferredFoot', e.target.value as Profile['preferredFoot'])}>
                <option value="">–</option><option value="right">Right</option><option value="left">Left</option><option value="both">Both</option>
              </select>
            </div>
          </div>
          <div className="field"><label>About me</label><textarea rows={3} value={p.bio} onChange={(e) => set('bio', e.target.value)} placeholder="Experience, achievements, goals…" /></div>
          <div className="grid g2" style={{ gap: 12 }}>
            <div className="field"><label>Email</label><input type="email" value={p.email} onChange={(e) => set('email', e.target.value)} /></div>
            <div className="field"><label>Phone / WhatsApp</label><input value={p.phone} onChange={(e) => set('phone', e.target.value)} /></div>
          </div>
          <label className="row" style={{ gap: 8, fontWeight: 500 }}>
            <input type="checkbox" checked={p.discoverable} onChange={(e) => set('discoverable', e.target.checked)} />
            Allow verified scouts to find my profile (you publish it from the Scouting page)
          </label>
          <div className="row" style={{ marginTop: 16 }}>
            <button className="btn primary" type="submit">Save profile</button>
            {saved && <span className="pill ok">Saved</span>}
          </div>
        </form>

        <div>
          <div className="gk-card">
            <div className="row" style={{ justifyContent: 'space-between', alignItems: 'start' }}>
              <div>
                <div className="eyebrow" style={{ color: '#f5b83d' }}>KeeperIQ Goalkeeper</div>
                <h2 style={{ margin: 0 }}>{p.name || 'Your name'}</h2>
                <p className="muted" style={{ margin: '4px 0 0' }}>
                  {[p.club, [p.city, p.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'Club · City, Country'}
                </p>
              </div>
              <ScoreRing score={best?.result.overall ?? null} size={110} label="KGR" />
            </div>
            <div className="row" style={{ margin: '16px 0' }}>
              {age && <span className="pill ok">{age}</span>}
              {p.heightCm && <span className="pill">{p.heightCm} cm</span>}
              {p.dominantHand && <span className="pill">{p.dominantHand}-handed</span>}
              {p.preferredFoot && <span className="pill">{p.preferredFoot} foot</span>}
              {best && <span className="pill">{best.result.classification}</span>}
            </div>
            {best ? (
              <>
                <CategoryBars cats={best.result.categories} />
                <p className="small muted" style={{ marginTop: 10 }}>Latest rated assessment: {fmtDate(best.createdAt)} · {best.result.quality.confidence} confidence</p>
              </>
            ) : (
              <p className="muted small">Complete an assessment to add your ratings to this card.</p>
            )}
            {p.bio && <p className="small" style={{ marginTop: 12 }}>{p.bio}</p>}
          </div>
          <button className="btn no-print" style={{ marginTop: 12 }} onClick={() => window.print()}>Print / save card as PDF</button>
        </div>
      </div>
    </div>
  )
}
