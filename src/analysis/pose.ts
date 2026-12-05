import { FilesetResolver, PoseLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision'
import type { PoseFrame, PoseTrack, Pt } from './types'

const VERSION = '0.10.18'
const WASM_LOCAL = '/mediapipe'
const WASM_CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}/wasm`
const MODELS = {
  full: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
  heavy: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task',
}
export type ModelQuality = keyof typeof MODELS

async function resolver() {
  try {
    const head = await fetch(`${WASM_LOCAL}/vision_wasm_internal.js`, { method: 'HEAD' })
    if (head.ok && (head.headers.get('content-type') ?? '').includes('javascript')) return FilesetResolver.forVisionTasks(WASM_LOCAL)
  } catch { /* fall through to CDN */ }
  return FilesetResolver.forVisionTasks(WASM_CDN)
}

async function createLandmarker(quality: ModelQuality): Promise<PoseLandmarker> {
  const fileset = await resolver()
  const opts = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: MODELS[quality], delegate },
    runningMode: 'VIDEO' as const,
    numPoses: 3,
    minPoseDetectionConfidence: 0.5,
    minPosePresenceConfidence: 0.5,
    minTrackingConfidence: 0.5,
  })
  try {
    return await PoseLandmarker.createFromOptions(fileset, opts('GPU'))
  } catch {
    return PoseLandmarker.createFromOptions(fileset, opts('CPU'))
  }
}

function seek(video: HTMLVideoElement, t: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => { clearTimeout(timer); video.removeEventListener('seeked', done); resolve() }
    const timer = setTimeout(done, 4000)
    video.addEventListener('seeked', done)
    video.currentTime = t
  })
}

/**
 * Some files (e.g. WebM recorded in a browser or by WhatsApp) report duration = Infinity
 * until the end is read. Seeking far past the end forces the browser to compute it.
 */
export async function ensureDuration(video: HTMLVideoElement): Promise<number> {
  if (Number.isFinite(video.duration) && video.duration > 0) return video.duration
  await new Promise<void>((resolve) => {
    const done = () => { clearTimeout(timer); video.removeEventListener('durationchange', check); resolve() }
    const check = () => { if (Number.isFinite(video.duration)) done() }
    const timer = setTimeout(done, 5000)
    video.addEventListener('durationchange', check)
    video.currentTime = 1e7
  })
  video.currentTime = 0
  return Number.isFinite(video.duration) ? video.duration : 0
}

const torso = (lm: Pt[]) => Math.hypot((lm[11].x + lm[12].x) / 2 - (lm[23].x + lm[24].x) / 2, (lm[11].y + lm[12].y) / 2 - (lm[23].y + lm[24].y) / 2)
const hip = (lm: Pt[]) => ({ x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 })

/**
 * Picks the goalkeeper when several people are visible (e.g. the shooter):
 * the first frame selects the largest person (closest to the camera, which is
 * set up behind or beside the goal); later frames follow whoever is nearest to
 * the previously selected keeper, so the track never jumps to the shooter.
 */
function pickKeeper(poses: Pt[][], prev: Pt[] | null, preferX: number | null): Pt[] | null {
  if (!poses.length) return null
  if (prev) {
    const p = hip(prev)
    const maxJump = torso(prev) * 2.5
    let best: Pt[] | null = null, bd = Infinity
    for (const c of poses) {
      const h = hip(c)
      const d = Math.hypot(h.x - p.x, h.y - p.y)
      if (d < bd) { bd = d; best = c }
    }
    return bd <= maxJump ? best : null
  }
  if (preferX != null) {
    return poses.reduce((a, b) => (Math.abs(hip(a).x - preferX) < Math.abs(hip(b).x - preferX) ? a : b))
  }
  return poses.reduce((a, b) => (torso(a) >= torso(b) ? a : b))
}

export interface ExtractOptions {
  fps?: number
  start?: number
  end?: number
  quality?: ModelQuality
  /** Optional normalised x (0..1) of the goalkeeper, chosen by tapping the video. */
  keeperX?: number | null
  onProgress?: (done: number, total: number, frame: PoseFrame | null) => void
  signal?: AbortSignal
}

/** Runs MediaPipe Pose over a video, frame by frame, entirely in the browser. */
export async function extractPoseTrack(video: HTMLVideoElement, opts: ExtractOptions = {}): Promise<PoseTrack> {
  const fps = opts.fps ?? 30
  const duration = await ensureDuration(video)
  if (!duration) throw new Error('Could not read the video length. Try exporting it as MP4.')
  const landmarker = await createLandmarker(opts.quality ?? 'full')
  const W = video.videoWidth
  const Hh = video.videoHeight
  const start = Math.max(0, opts.start ?? 0)
  const end = Math.min(duration, opts.end ?? duration)
  const total = Math.max(1, Math.floor((end - start) * fps) + 1)
  const frames: PoseFrame[] = []
  let prev: Pt[] | null = null
  let lostFor = 0
  const preferX = opts.keeperX != null ? opts.keeperX * W : null
  video.pause()
  try {
    for (let i = 0; i < total; i++) {
      if (opts.signal?.aborted) throw new DOMException('Analysis cancelled', 'AbortError')
      const t = start + i / fps
      await seek(video, Math.min(t, duration - 0.001))
      const res = landmarker.detectForVideo(video, Math.round(t * 1000) + 1)
      const poses = res.landmarks.map((p: NormalizedLandmark[]) => p.map((l) => ({ x: l.x * W, y: l.y * Hh, v: l.visibility ?? 0 })))
      // If the keeper has been lost for a while, allow re-acquisition by proximity to the last position.
      const chosen = pickKeeper(poses, lostFor > fps ? null : prev, prev ? hip(prev).x : preferX)
      if (chosen) { prev = chosen; lostFor = 0 } else lostFor++
      const frame: PoseFrame = { t: Math.round(t * 1000) / 1000, lm: chosen ? chosen.map(round1) : null }
      frames.push(frame)
      opts.onProgress?.(i + 1, total, frame)
    }
  } finally {
    landmarker.close()
  }
  return { fps, width: W, height: Hh, duration, frames }
}

const round1 = (p: Pt): Pt => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, v: Math.round(p.v * 100) / 100 })
