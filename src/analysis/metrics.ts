import type { FootworkMetrics, PoseFrame, PoseTrack, Quality, RepMetrics, SetPosition } from './types'
import { L, angle, dist, hipCentre, mean, median, std } from './geometry'

/** Hip-centre speed thresholds in body heights per second. */
export const ONSET_SPEED = 0.7
const ONSET_SUSTAIN = 3
const MAX_REACTION_S = 1.0
const DIVE_WINDOW_S = 1.5
const RECOVERY_WINDOW_S = 3.0

interface Kin {
  t: number[]
  x: (number | null)[]
  y: (number | null)[]
  vx: (number | null)[] // body heights / s
  speed: (number | null)[] // body heights / s
}

/** Hip-centre kinematics, normalised by body height. */
export function kinematics(frames: PoseFrame[], H: number): Kin {
  const t = frames.map((f) => f.t)
  const x = frames.map((f) => (f.lm ? hipCentre(f.lm).x : null))
  const y = frames.map((f) => (f.lm ? hipCentre(f.lm).y : null))
  const vx: (number | null)[] = []
  const speed: (number | null)[] = []
  for (let i = 0; i < frames.length; i++) {
    const a = Math.max(0, i - 1)
    const b = Math.min(frames.length - 1, i + 1)
    const xa = x[a], xb = x[b], ya = y[a], yb = y[b]
    const dt = t[b] - t[a]
    if (xa == null || xb == null || ya == null || yb == null || dt <= 0) {
      vx.push(null); speed.push(null); continue
    }
    vx.push((xb - xa) / dt / H)
    speed.push(Math.hypot(xb - xa, yb - ya) / dt / H)
  }
  return { t, x, y, vx, speed }
}

export function setPosition(frames: PoseFrame[], H: number): SetPosition | null {
  const lms = frames.map((f) => f.lm).filter((l): l is NonNullable<typeof l> => !!l)
  if (lms.length < 3) return null
  const knees: number[] = []
  const stance: number[] = []
  const hands: number[] = []
  const lean: number[] = []
  const hipX: number[] = []
  const hipY: number[] = []
  for (const lm of lms) {
    knees.push((angle(lm[L.lHip], lm[L.lKnee], lm[L.lAnkle]) + angle(lm[L.rHip], lm[L.rKnee], lm[L.rAnkle])) / 2)
    const sw = dist(lm[L.lShoulder], lm[L.rShoulder])
    if (sw > 0) stance.push(Math.abs(lm[L.lAnkle].x - lm[L.rAnkle].x) / sw)
    const hip = hipCentre(lm)
    const sh = { x: (lm[L.lShoulder].x + lm[L.rShoulder].x) / 2, y: (lm[L.lShoulder].y + lm[L.rShoulder].y) / 2 }
    const span = hip.y - sh.y
    if (span > 0) {
      const wristY = (lm[L.lWrist].y + lm[L.rWrist].y) / 2
      hands.push((hip.y - wristY) / span)
    }
    lean.push((Math.atan2(Math.abs(sh.x - hip.x), Math.max(1, hip.y - sh.y)) * 180) / Math.PI)
    hipX.push(hip.x / H)
    hipY.push(hip.y / H)
  }
  return {
    kneeAngle: median(knees),
    stanceRatio: median(stance),
    handHeight: median(hands),
    stability: Math.hypot(std(hipX), std(hipY)),
    torsoLean: median(lean),
  }
}

/**
 * Analyse one shot repetition. shotT is the moment the ball was struck (marked
 * by the user). nextShotT bounds the search so reps never bleed into each other.
 */
export function analyseRep(frames: PoseFrame[], H: number, shotT: number, nextShotT = Infinity): RepMetrics {
  const kin = kinematics(frames, H)
  const empty: RepMetrics = {
    shotT, onsetT: null, landingT: null, recoveredT: null, reactionMs: null, diveDisplacement: null,
    reach: null, peakLateralSpeed: null, recoveryMs: null, direction: null, set: null,
  }
  const setFrames = frames.filter((f) => f.t >= shotT - 0.6 && f.t <= shotT)
  empty.set = setPosition(setFrames, H)

  const baseX = mean(setFrames.filter((f) => f.lm).map((f) => hipCentre(f.lm!).x))
  const baseY = mean(setFrames.filter((f) => f.lm).map((f) => hipCentre(f.lm!).y))
  if (!Number.isFinite(baseX) || !Number.isFinite(baseY)) return empty

  // 1. Movement onset: hip speed above threshold for several consecutive frames.
  const limit = Math.min(shotT + MAX_REACTION_S, nextShotT)
  let onsetIdx = -1
  for (let i = 0; i < frames.length; i++) {
    if (frames[i].t < shotT || frames[i].t > limit) continue
    let ok = true
    for (let k = 0; k < ONSET_SUSTAIN; k++) {
      const s = kin.speed[i + k]
      if (s == null || s < ONSET_SPEED) { ok = false; break }
    }
    if (ok) { onsetIdx = i; break }
  }
  if (onsetIdx < 0) return empty
  const onsetT = frames[onsetIdx].t

  // 2. Dive: lateral displacement, hand reach and peak sideways speed.
  const diveEnd = Math.min(onsetT + DIVE_WINDOW_S, nextShotT - 0.2)
  let disp = 0, dispSigned = 0, reach = 0, peak = 0
  let lowestIdx = onsetIdx, lowestY = -Infinity
  for (let i = onsetIdx; i < frames.length && frames[i].t <= diveEnd; i++) {
    const x = kin.x[i], y = kin.y[i], lm = frames[i].lm
    if (x == null || y == null || !lm) continue
    const d = (x - baseX) / H
    if (Math.abs(d) > disp) { disp = Math.abs(d); dispSigned = d }
    for (const w of [lm[L.lWrist], lm[L.rWrist]]) {
      if (w.v >= 0.3) reach = Math.max(reach, Math.abs(w.x - baseX) / H)
    }
    const v = kin.vx[i]
    if (v != null) peak = Math.max(peak, Math.abs(v))
    if (y > lowestY) { lowestY = y; lowestIdx = i }
  }

  // 3. Landing + recovery: only if the hips actually went to ground (dropped ≥ 15% body height).
  let landingT: number | null = null
  let recoveredT: number | null = null
  if ((lowestY - baseY) / H >= 0.15) {
    landingT = frames[lowestIdx].t
    const recLimit = Math.min(landingT + RECOVERY_WINDOW_S, nextShotT)
    for (let i = lowestIdx; i < frames.length && frames[i].t <= recLimit; i++) {
      const y = kin.y[i]
      if (y != null && y <= baseY + 0.12 * H) { recoveredT = frames[i].t; break }
    }
  }

  return {
    shotT,
    onsetT,
    landingT,
    recoveredT,
    reactionMs: Math.round((onsetT - shotT) * 1000),
    diveDisplacement: round(disp, 3),
    reach: round(reach, 3),
    peakLateralSpeed: round(peak, 2),
    recoveryMs: landingT != null && recoveredT != null ? Math.round((recoveredT - landingT) * 1000) : null,
    direction: disp > 0.1 ? (dispSigned > 0 ? 'right' : 'left') : null,
    set: empty.set,
  }
}

export function analyseFootwork(frames: PoseFrame[], H: number, startT: number, endT: number): FootworkMetrics | null {
  const win = frames.filter((f) => f.t >= startT && f.t <= endT)
  const kin = kinematics(win, H)
  const xs = kin.x.filter((v): v is number => v != null)
  if (xs.length < 10) return null
  const moving = kin.vx.filter((v): v is number => v != null && Math.abs(v) > 0.3).map(Math.abs)
  let changes = 0
  let dir = 0
  for (const v of kin.vx) {
    if (v == null) continue
    const s = v > 0.4 ? 1 : v < -0.4 ? -1 : 0
    if (s !== 0 && dir !== 0 && s !== dir) changes++
    if (s !== 0) dir = s
  }
  const heads: number[] = []
  let bent = 0, counted = 0, crossovers = 0
  let crossed = false
  for (const f of win) {
    const lm = f.lm
    if (!lm) continue
    heads.push(lm[L.nose].y / H)
    const knee = (angle(lm[L.lHip], lm[L.lKnee], lm[L.lAnkle]) + angle(lm[L.rHip], lm[L.rKnee], lm[L.rAnkle])) / 2
    counted++
    if (knee < 165) bent++
    const hipOrder = Math.sign(lm[L.lHip].x - lm[L.rHip].x)
    const footOrder = Math.sign(lm[L.lAnkle].x - lm[L.rAnkle].x)
    const isCrossed = hipOrder !== 0 && footOrder !== 0 && hipOrder !== footOrder
    if (isCrossed && !crossed) crossovers++
    crossed = isCrossed
  }
  return {
    startT,
    endT,
    lateralRange: round((Math.max(...xs) - Math.min(...xs)) / H, 3),
    meanSpeed: round(moving.length ? mean(moving) : 0, 2),
    peakSpeed: round(moving.length ? Math.max(...moving) : 0, 2),
    directionChanges: changes,
    headBob: round(std(heads), 4),
    bentKneeShare: round(counted ? bent / counted : 0, 3),
    crossovers,
  }
}

export function assessQuality(track: PoseTrack, H: number): Quality {
  const n = track.frames.length
  const det = track.frames.filter((f) => f.lm)
  const keys = [L.lShoulder, L.rShoulder, L.lHip, L.rHip, L.lKnee, L.rKnee, L.lAnkle, L.rAnkle, L.lWrist, L.rWrist]
  const vis = mean(det.flatMap((f) => keys.map((k) => f.lm![k].v)))
  const detectedShare = n ? det.length / n : 0
  const bodyHeightShare = Number.isFinite(H) ? H / track.height : 0
  const warnings: string[] = []
  if (detectedShare < 0.85) warnings.push(`The goalkeeper was not detected in ${Math.round((1 - detectedShare) * 100)}% of frames. Keep the whole body in view and avoid other people crossing in front.`)
  if (vis < 0.6) warnings.push('Several joints were hard to see. Film in good light, against a plain background, wearing kit that contrasts with it.')
  if (bodyHeightShare > 0 && bodyHeightShare < 0.25) warnings.push('The goalkeeper is small in the frame. Move the camera closer (the keeper should fill about half the frame height).')
  if (bodyHeightShare > 1.0) warnings.push('The goalkeeper is very close to the camera and may leave the frame during dives. Step back so the full dive fits.')
  if (track.fps < 24) warnings.push(`Low frame rate (${Math.round(track.fps)} fps). Reaction times have ±${Math.round(1000 / track.fps)} ms resolution; film at 60 fps if possible.`)
  const confidence: Quality['confidence'] =
    detectedShare >= 0.9 && vis >= 0.7 && bodyHeightShare >= 0.3 ? 'high' : detectedShare >= 0.75 && vis >= 0.55 ? 'medium' : 'low'
  return { detectedShare: round(detectedShare, 3), meanVisibility: round(vis || 0, 3), bodyHeightShare: round(bodyHeightShare, 3), warnings, confidence }
}

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d
