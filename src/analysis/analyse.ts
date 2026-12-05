import type { AgeGroup, AnalysisResult, CoachRatings, DrillId, PoseTrack } from './types'
import { bodyHeightPx, smoothFrames } from './geometry'
import { analyseFootwork, analyseRep, assessQuality } from './metrics'
import { classify, overallScore, scoreCategories } from './scoring'
import { buildRecommendations, buildStrengths } from './coach'

/**
 * Turns a raw pose track into a full KeeperIQ report.
 * marks: shot moments in seconds (shot-stopping) or [start, end] (footwork).
 */
export function analyse(track: PoseTrack, drill: DrillId, marks: number[], ageGroup: AgeGroup, coach: CoachRatings = {}): AnalysisResult {
  const frames = smoothFrames(track.frames)
  const H = bodyHeightPx(frames)
  const quality = assessQuality(track, H)
  if (!Number.isFinite(H)) {
    quality.warnings.unshift('KeeperIQ could not find a goalkeeper clearly enough to measure. Check the camera set-up guide and try again.')
    quality.confidence = 'low'
  }

  const sorted = [...marks].sort((a, b) => a - b)
  const reps =
    drill === 'shot-stopping' && Number.isFinite(H)
      ? sorted.map((t, i) => analyseRep(frames, H, t, sorted[i + 1] ?? Infinity))
      : []
  const footwork =
    drill === 'footwork' && Number.isFinite(H)
      ? analyseFootwork(frames, H, sorted[0] ?? 0, sorted[1] ?? track.duration)
      : null

  if (drill === 'shot-stopping' && reps.length && reps.every((r) => r.onsetT == null)) {
    quality.warnings.push('No dive movement was detected after the marked shot moments. Make sure each mark is placed exactly when the ball is struck.')
  }

  return recompute({ drill, ageGroup, reps, footwork, quality, bodyHeightPx: Math.round(H) || 0 }, coach)
}

/** Re-score without re-running pose detection (e.g. after coach ratings change). */
export function recompute(
  base: Pick<AnalysisResult, 'drill' | 'ageGroup' | 'reps' | 'footwork' | 'quality' | 'bodyHeightPx'>,
  coach: CoachRatings,
): AnalysisResult {
  const categories = scoreCategories(base.ageGroup, base.reps, base.footwork, coach)
  const overall = overallScore(categories)
  return {
    ...base,
    categories,
    overall,
    classification: classify(overall),
    measuredCount: categories.filter((c) => c.score != null).length,
    strengths: buildStrengths(categories),
    recommendations: buildRecommendations(categories),
  }
}
