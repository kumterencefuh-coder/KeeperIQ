import { useEffect, useRef, useState } from 'react'
import type { PoseTrack } from '../analysis/types'
import { EDGES } from '../analysis/geometry'

export interface TimelineMark {
  t: number
  color: string
  label: string
}

/** Video player with the detected skeleton drawn on top and a clickable event timeline. */
export function SkeletonPlayer({ src, track, marks = [], showSkeleton = true, onTime, videoRef: extRef }: {
  src: string
  track?: PoseTrack | null
  marks?: TimelineMark[]
  showSkeleton?: boolean
  onTime?: (t: number) => void
  videoRef?: React.MutableRefObject<HTMLVideoElement | null>
}) {
  const vRef = useRef<HTMLVideoElement | null>(null)
  const cRef = useRef<HTMLCanvasElement | null>(null)
  const [t, setT] = useState(0)
  const [dur, setDur] = useState(0)

  useEffect(() => {
    let raf = 0
    const draw = () => {
      const v = vRef.current, c = cRef.current
      if (v && c) {
        if (c.width !== v.videoWidth) { c.width = v.videoWidth; c.height = v.videoHeight }
        const ctx = c.getContext('2d')!
        ctx.clearRect(0, 0, c.width, c.height)
        if (showSkeleton && track && track.frames.length) {
          const idx = Math.round(v.currentTime * track.fps)
          const f = track.frames[Math.max(0, Math.min(track.frames.length - 1, idx))]
          if (f?.lm && Math.abs(f.t - v.currentTime) < 0.2) {
            const lw = Math.max(2, c.width / 320)
            ctx.lineWidth = lw
            ctx.strokeStyle = 'rgba(34,211,166,0.9)'
            for (const [a, b] of EDGES) {
              const p = f.lm[a], q = f.lm[b]
              if (p.v < 0.3 || q.v < 0.3) continue
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke()
            }
            ctx.fillStyle = '#f5b83d'
            for (const i of [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
              const p = f.lm[i]
              if (p.v < 0.3) continue
              ctx.beginPath(); ctx.arc(p.x, p.y, lw * 1.6, 0, Math.PI * 2); ctx.fill()
            }
          }
        }
        if (Math.abs(v.currentTime - t) > 0.03) { setT(v.currentTime); onTime?.(v.currentTime) }
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [track, showSkeleton, t, onTime])

  const seekTo = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    if (vRef.current && dur) vRef.current.currentTime = ((e.clientX - r.left) / r.width) * dur
  }

  return (
    <div>
      <div className="player">
        <video
          ref={(el) => { vRef.current = el; if (extRef) extRef.current = el }}
          src={src}
          controls
          playsInline
          muted
          preload="auto"
          onLoadedMetadata={(e) => setDur(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : track?.duration ?? 0)}
          onDurationChange={(e) => { if (Number.isFinite(e.currentTarget.duration)) setDur(e.currentTarget.duration) }}
        />
        <canvas ref={cRef} />
      </div>
      {dur > 0 && (
        <div className="timeline" onClick={seekTo} title="Click to jump">
          <div className="prog" style={{ width: `${(t / dur) * 100}%` }} />
          {marks.map((m, i) => (
            <div key={i} className="mk" style={{ left: `${(m.t / dur) * 100}%`, background: m.color }} title={`${m.label} · ${m.t.toFixed(2)} s`} />
          ))}
        </div>
      )}
    </div>
  )
}

export function stepFrame(v: HTMLVideoElement | null, dir: 1 | -1, fps = 30) {
  if (!v) return
  v.pause()
  v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + dir / fps))
}
