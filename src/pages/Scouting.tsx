import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { useAssessments, useProfile } from '../lib/hooks'
import { ageGroupFor } from '../analysis/scoring'

export default function Scouting() {
  const { profile } = useProfile()
  const { items } = useAssessments()
  const [consent, setConsent] = useState(false)
  const [pubMsg, setPubMsg] = useState('')
  const [form, setForm] = useState({ name: '', email: '', organisation: '', role: 'scout', country: '', message: '' })
  const [joinMsg, setJoinMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const best = items?.find((a) => a.result.overall != null)
  const minor = profile?.dateOfBirth ? ['U12', 'U15', 'U17'].includes(ageGroupFor(profile.dateOfBirth)) : false

  const publish = async () => {
    if (!profile || !best) return
    setBusy(true); setPubMsg('')
    try {
      await api('/profiles', {
        method: 'POST',
        body: JSON.stringify({
          name: profile.name, dateOfBirth: profile.dateOfBirth, country: profile.country, city: profile.city, club: profile.club,
          heightCm: profile.heightCm, dominantHand: profile.dominantHand, preferredFoot: profile.preferredFoot, bio: profile.bio,
          email: profile.email, phone: profile.phone, ageGroup: best.ageGroup, kgr: best.result.overall,
          classification: best.result.classification, confidence: best.result.quality.confidence,
          categories: Object.fromEntries(best.result.categories.map((c) => [c.id, c.score])), assessedAt: best.createdAt,
          guardianConsent: minor ? consent : undefined,
        }),
      })
      setPubMsg('Your profile has been submitted to the KeeperIQ Scouting Network. Scouts contact you only through KeeperIQ after verification.')
    } catch (e) {
      setPubMsg(`Could not publish right now: ${(e as Error).message}. The scouting network is in early access; please try again later.`)
    } finally { setBusy(false) }
  }

  const join = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setJoinMsg('')
    try {
      await api('/waitlist', { method: 'POST', body: JSON.stringify(form) })
      setJoinMsg('Thank you. We will verify your organisation and contact you by email.')
      setForm({ name: '', email: '', organisation: '', role: 'scout', country: '', message: '' })
    } catch (err) {
      setJoinMsg(`Could not submit: ${(err as Error).message}`)
    } finally { setBusy(false) }
  }

  return (
    <div className="container page">
      <div className="eyebrow">KeeperIQ Scouting Network · early access</div>
      <h2>Talent can come from anywhere.</h2>
      <p className="muted" style={{ maxWidth: 720 }}>
        A talented goalkeeper in Bambili should be just as visible to an academy in England as one in London.
        Verified scouts and academies search goalkeepers by age group, country and KeeperIQ Global Rating, watch assessment
        results and contact players through approved channels only.
      </p>

      <div className="grid g2" style={{ marginTop: 24, alignItems: 'start' }}>
        <div className="card">
          <h3>🧤 For goalkeepers: get discovered</h3>
          {!profile?.name ? (
            <p className="muted">First <Link to="/app/profile">complete your profile</Link>.</p>
          ) : !best ? (
            <p className="muted">First <Link to="/app/assess">complete an assessment</Link> so scouts can see your rating.</p>
          ) : !profile.discoverable ? (
            <p className="muted">Turn on "Allow verified scouts to find my profile" on your <Link to="/app/profile">profile page</Link>.</p>
          ) : (
            <>
              <p className="muted small">
                This shares your profile card and latest ratings ({best.result.overall} KGR, {best.ageGroup}). Videos stay on your device.
                Your contact details are only released to verified scouts.
              </p>
              {minor && (
                <label className="row small" style={{ gap: 8, fontWeight: 500 }}>
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  I am the player's parent or guardian and I consent to publishing this profile.
                </label>
              )}
              <button className="btn primary" style={{ marginTop: 12 }} disabled={busy || (minor && !consent)} onClick={publish}>Publish my profile</button>
              {pubMsg && <p className="small" style={{ marginTop: 10 }}>{pubMsg}</p>}
            </>
          )}
          <h3 style={{ marginTop: 24 }}>How player safety works</h3>
          <ul className="clean small">
            <li>Scouts and academies are manually verified before they get access.</li>
            <li>Players under 18 need parent or guardian consent to be listed.</li>
            <li>Contact goes through KeeperIQ. Your phone number is never shown publicly.</li>
            <li>You can remove your listing at any time.</li>
          </ul>
        </div>

        <form className="card" onSubmit={join}>
          <h3>🔎 For scouts, clubs & academies</h3>
          <p className="muted small">Request verified access to search goalkeepers and run squad assessments.</p>
          <div className="grid g2" style={{ gap: 12 }}>
            <div className="field"><label>Name</label><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Work email</label><input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="field"><label>Club / academy / agency</label><input required value={form.organisation} onChange={(e) => setForm({ ...form, organisation: e.target.value })} /></div>
            <div className="field"><label>Country</label><input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} /></div>
          </div>
          <div className="field">
            <label>Role</label>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="scout">Scout</option><option value="academy">Academy / club</option><option value="coach">Goalkeeper coach</option><option value="other">Other</option>
            </select>
          </div>
          <div className="field"><label>What are you looking for?</label><textarea rows={3} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
          <button className="btn primary" disabled={busy} type="submit">Request access</button>
          {joinMsg && <p className="small" style={{ marginTop: 10 }}>{joinMsg}</p>}
        </form>
      </div>
    </div>
  )
}
