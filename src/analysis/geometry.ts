import type { PoseFrame, Pt } from './types'

/** MediaPipe Pose landmark indices used by KeeperIQ. */
export const L = {
  nose: 0,
  lShoulder: 11,
  rShoulder: 12,
  lElbow: 13,
  rElbow: 14,
  lWrist: 15,
  rWrist: 16,
  lHip: 23,
  rHip: 24,
  lKnee: 25,
  rKnee: 26,
  lAnkle: 27,
  rAnkle: 28,
} as const

/** Skeleton edges for drawing. */
export const EDGES: [number, number][] = [
  [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28],
  [27, 31], [28, 32], [0, 11], [0, 12],
]

export const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v) })
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y)

/** Angle ABC in degrees. */
export function angle(a: Pt, b: Pt, c: Pt): number {
  const v1x = a.x - b.x, v1y = a.y - b.y, v2x = c.x - b.x, v2y = c.y - b.y
  const d = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y)
  if (d === 0) return 180
  const cos = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / d))
  return (Math.acos(cos) * 180) / Math.PI
}

export const median = (xs: number[]) => {
  if (!xs.length) return NaN
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN)
export const std = (xs: number[]) => {
  if (xs.length < 2) return 0
  const m = mean(xs)
  return Math.sqrt(mean(xs.map((x) => (x - m) ** 2)))
}

export const hipCentre = (lm: Pt[]) => mid(lm[L.lHip], lm[L.rHip])
export const shoulderCentre = (lm: Pt[]) => mid(lm[L.lShoulder], lm[L.rShoulder])

/**
 * Fill short gaps (up to maxGap frames) by linear interpolation, then apply a
 * centred moving average. Long gaps stay null so we never invent movement.
 */
export function smoothFrames(frames: PoseFrame[], window = 5, maxGap = 4): PoseFrame[] {
  const n = frames.length
  const filled: (Pt[] | null)[] = frames.map((f) => f.lm)
  let i = 0
  while (i < n) {
    if (filled[i]) { i++; continue }
    let j = i
    while (j < n && !filled[j]) j++
    const gap = j - i
    const prev = filled[i - 1]
    const next = filled[j]
    if (prev && next && gap <= maxGap) {
      for (let k = 0; k < gap; k++) {
        const r = (k + 1) / (gap + 1)
        filled[i + k] = prev.map((p, idx) => ({
          x: p.x + (next[idx].x - p.x) * r,
          y: p.y + (next[idx].y - p.y) * r,
          v: Math.min(p.v, next[idx].v) * 0.8,
        }))
      }
    }
    i = j
  }
  const half = window >> 1
  return frames.map((f, idx) => {
    const own = filled[idx]
    if (!own) return { t: f.t, lm: null }
    const lm = own.map((_, li) => {
      let sx = 0, sy = 0, sv = 0, c = 0
      for (let k = idx - half; k <= idx + half; k++) {
        const o = filled[k]
        if (k < 0 || k >= n || !o) continue
        sx += o[li].x; sy += o[li].y; sv += o[li].v; c++
      }
      return { x: sx / c, y: sy / c, v: sv / c }
    })
    return { t: f.t, lm }
  })
}

/**
 * Body height proxy in pixels. The torso (shoulder centre to hip centre) is about
 * 30% of standing height and does not change when the keeper crouches or dives,
 * so it is far more stable than nose-to-ankle.
 */
export function bodyHeightPx(frames: PoseFrame[]): number {
  const torsos: number[] = []
  for (const f of frames) {
    if (!f.lm) continue
    const lm = f.lm
    if (lm[L.lShoulder].v < 0.5 || lm[L.rShoulder].v < 0.5 || lm[L.lHip].v < 0.5 || lm[L.rHip].v < 0.5) continue
    torsos.push(dist(shoulderCentre(lm), hipCentre(lm)))
  }
  const t = median(torsos)
  return Number.isFinite(t) && t > 0 ? t / 0.3 : NaN
}

export function indexAtTime(frames: PoseFrame[], t: number): number {
  let best = 0
  let bd = Infinity
  for (let i = 0; i < frames.length; i++) {
    const d = Math.abs(frames[i].t - t)
    if (d < bd) { bd = d; best = i }
  }
  return best
}
