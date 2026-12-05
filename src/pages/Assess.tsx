import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DRILLS, drillById } from '../analysis/drills'
import type { AgeGroup, Assessment, DrillId } from '../analysis/types'
import { ensureDuration, extractPoseTrack, type ModelQuality } from '../analysis/pose'
import { analyse } from '../analysis/analyse'
import { ageGroupFor } from '../analysis/scoring'
import { SkeletonPlayer, stepFrame } from '../components/SkeletonPlayer'
import { db, newId } from '../lib/db'
import { useProfile } from '../lib/hooks'

type Step = 'drill' | 'video' | 'mark' | 'analyse'
const AGE_GROUPS: AgeGroup[] = ['U12', 'U15', 'U17', 'U20', 'Senior']
const MAX_SECONDS = 120

export default function Assess() {
  const nav = useNavigate()
  const { profile } = useProfile()
  const [step, setStep] = useState<Step>('drill')
  const [drill, setDrill] = useState<DrillId>('shot-stopping')
  const [file, setFile] = useState<File | null>(null)
  const [url, setUrl] = useState('')
  const [marks, setMarks] = useState<number[]>([])
  const [age, setAge] = useState<AgeGroup>('Senior')
  const [fps, setFps] = useState(30)
  const [quality, setQuality] = useState<ModelQuality>('full')
  const [progress, setProgress] = useState({ done: 0, total: 0, detected: 0 })
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [now, setNow] = useState(0)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => { if (profile?.dateOfBirth) setAge(ageGroupFor(profile.dateOfBirth)) }, [profile])
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  const d = drillById(drill)

  const onFile = (f: File | null) => {
    setError('')
    if (!f) return
    if (!f.type.startsWith('video/')) { setError('Please choose a video file (MP4, MOV or WebM).'); return }
    if (f.size > 500 * 1024 * 1024) { setError('That video is larger than 500 MB. Trim it to just the drill first.'); return }
    if (url) URL.revokeObjectURL(url)
    setFile(f)
    setUrl(URL.createObjectURL(f))
    setMarks([])
    setStep('mark')
  }

  const addMark = () => {
    const t = videoRef.current?.currentTime ?? now
    if (drill === 'footwork') {
      setMarks((m) => (m.length >= 2 ? [m[0], t].sort((a, b) => a - b) : [...m, t].sort((a, b) => a - b)))
    } else if (!marks.some((m) => Math.abs(m - t) < 0.3)) {
      setMarks((m) => [...m, t].sort((a, b) => a - b))
    }
  }

  const canAnalyse = drill === 'footwork' ? marks.length === 2 : marks.length >= 1

  const run = async () => {
    const v = videoRef.current
    if (!v || !file) return
    const duration = await ensureDuration(v)
    if (duration > MAX_SECONDS) { setError(`Please trim the video to ${MAX_SECONDS} seconds or less.`); return }
    setStep('analyse')
    setError('')
    setStatus('Loading the pose-estimation model (first time only, about 10 MB)…')
    const ac = new AbortController()
    abortRef.current = ac
    let detected = 0
    try {
      const end = Math.min(duration, Math.max(...marks) + (drill === 'footwork' ? 0.5 : 4))
      const track = await extractPoseTrack(v, {
        fps, quality, start: 0, end, signal: ac.signal,
        onProgress: (done, total, frame) => {
          if (frame?.lm) detected++
          setStatus('Tracking the goalkeeper frame by frame…')
          if (done % 3 === 0 || done === total) setProgress({ done, total, detected })
        },
      })
      setStatus('Calculating measurements and ratings…')
      const result = analyse(track, drill, marks, age)
      const a: Assessment = {
        id: newId(), createdAt: Date.now(), drill, ageGroup: age, title: d.name, videoName: file.name, marks, track, result, coach: {},
      }
      await db.saveAssessment(a)
      try { await db.saveVideo(a.id, file) } catch { /* storage full: report still works without replay */ }
      nav(`/app/report/${a.id}`)
    } catch (e) {
      if ((e as Error).name === 'AbortError') { setStep('mark'); return }
      console.error(e)
      setError(`Analysis failed: ${(e as Error).message}. Try a shorter clip, or use Chrome or Edge on a computer.`)
      setStep('mark')
    }
  }

  const steps: [Step, string][] = [['drill', '1 · Drill'], ['video', '2 · Video'], ['mark', '3 · Mark'], ['analyse', '4 · Analyse']]

  return (
    <div className="container page">
      <div className="eyebrow">New assessment</div>
      <h2>{d.name}</h2>
      <div className="steps">{steps.map(([s, l]) => <span key={s} className={s === step ? 'on' : ''}>{l}</span>)}</div>
      {error && <div className="notice">{error}</div>}

      {step === 'drill' && (
        <>
          <div className="grid g2">
            {DRILLS.map((x) => (
              <button key={x.id} className={`card choice ${drill === x.id ? 'on' : ''}`} onClick={() => setDrill(x.id)} style={{ color: 'inherit', font: 'inherit' }}>
                <h3>{x.name}</h3>
                <p className="muted">{x.summary}</p>
                <div className="row">{x.measures.map((m) => <span className="pill" key={m}>{m}</span>)}</div>
                <p className="small muted" style={{ marginTop: 10, marginBottom: 0 }}>{x.duration}</p>
              </button>
            ))}
          </div>
          <div className="grid g2" style={{ marginTop: 18 }}>
            <div className="card">
              <h3>📷 Camera set-up</h3>
              <ul className="clean">{d.setup.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
            <div className="card">
              <h3>🧤 Drill protocol</h3>
              <ul className="clean">{d.protocol.map((s) => <li key={s}>{s}</li>)}</ul>
            </div>
          </div>
          <div className="row" style={{ marginTop: 20 }}>
            <button className="btn primary" onClick={() => setStep('video')}>Continue</button>
          </div>
        </>
      )}

      {step === 'video' && (
        <div className="card">
          <h3>Upload your drill video</h3>
          <p className="muted">MP4, MOV or WebM, up to {MAX_SECONDS} seconds. The video stays on this device. Nothing is uploaded.</p>
          <label className="btn primary" style={{ display: 'inline-flex', marginTop: 8 }}>
            Choose video
            <input type="file" accept="video/*" hidden onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
          </label>
          <div className="row" style={{ marginTop: 20 }}>
            <button className="btn" onClick={() => setStep('drill')}>Back</button>
          </div>
        </div>
      )}

      {(step === 'mark' || step === 'analyse') && url && (
        <div className="grid split">
          <div>
            <SkeletonPlayer
              src={url}
              videoRef={videoRef}
              onTime={setNow}
              marks={marks.map((t, i) => ({ t, color: '#f5b83d', label: drill === 'footwork' ? (i === 0 ? 'Start' : 'End') : `Strike ${i + 1}` }))}
            />
            {step === 'mark' && (
              <div className="row" style={{ marginTop: 12 }}>
                <button className="btn sm" onClick={() => stepFrame(videoRef.current, -1, fps)}>◀ Frame</button>
                <button className="btn sm" onClick={() => stepFrame(videoRef.current, 1, fps)}>Frame ▶</button>
                <button className="btn primary" onClick={addMark}>
                  {drill === 'footwork' ? (marks.length === 0 ? 'Set start here' : 'Set end here') : 'Mark strike here'}
                </button>
                <span className="muted small">t = {now.toFixed(2)} s</span>
              </div>
            )}
          </div>
          <div className="card">
            {step === 'mark' ? (
              <>
                <h3>{drill === 'footwork' ? 'Mark start and end' : 'Mark each strike'}</h3>
                <p className="muted small">{d.markHelp}</p>
                {marks.length === 0 ? (
                  <p className="muted small">No marks yet.</p>
                ) : (
                  <ul className="clean">
                    {marks.map((m, i) => (
                      <li key={m}>
                        {drill === 'footwork' ? (i === 0 ? 'Start' : 'End') : `Strike ${i + 1}`} at {m.toFixed(2)} s{' '}
                        <button className="btn sm danger" style={{ padding: '2px 8px' }} onClick={() => setMarks(marks.filter((x) => x !== m))}>✕</button>
                      </li>
                    ))}
                  </ul>
                )}
                <div className="field" style={{ marginTop: 16 }}>
                  <label>Age group</label>
                  <select value={age} onChange={(e) => setAge(e.target.value as AgeGroup)}>
                    {AGE_GROUPS.map((g) => <option key={g}>{g}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Video frame rate</label>
                  <select value={fps} onChange={(e) => setFps(Number(e.target.value))}>
                    <option value={30}>30 fps (standard)</option>
                    <option value={60}>60 fps (slow-motion capable phones, more precise)</option>
                  </select>
                </div>
                <div className="field">
                  <label>Analysis precision</label>
                  <select value={quality} onChange={(e) => setQuality(e.target.value as ModelQuality)}>
                    <option value="full">Standard (faster)</option>
                    <option value="heavy">Maximum (slower, best for distant keepers)</option>
                  </select>
                </div>
                <button className="btn primary" style={{ width: '100%' }} disabled={!canAnalyse} onClick={run}>Analyse video</button>
                <button className="btn" style={{ width: '100%', marginTop: 8 }} onClick={() => setStep('video')}>Choose a different video</button>
              </>
            ) : (
              <>
                <h3>Analysing…</h3>
                <p className="muted small">{status}</p>
                <div className="progress"><i style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 3}%` }} /></div>
                <p className="small muted" style={{ marginTop: 8 }}>
                  Frame {progress.done} / {progress.total || '…'} · goalkeeper found in {progress.detected} frames
                </p>
                <p className="small muted">Keep this tab open. Everything runs on your device.</p>
                <button className="btn sm" onClick={() => abortRef.current?.abort()}>Cancel</button>
              </>
            )}
          </div>
        </div>
      )}
      <p className="small muted" style={{ marginTop: 24 }}>
        New to KeeperIQ? Read <Link to="/method">how the analysis works</Link> to get the most accurate results.
      </p>
    </div>
  )
}
