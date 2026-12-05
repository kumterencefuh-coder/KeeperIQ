import type { AgeGroup, CategoryId, CategoryScore, CoachRatings, FootworkMetrics, MetricScore, RepMetrics } from './types'
import { median } from './geometry'

/**
 * KeeperIQ benchmarks (Senior reference values).
 *
 * IMPORTANT: these are provisional values derived from published goalkeeper
 * biomechanics ranges and video-based movement-onset timing. They are designed to be
 * replaced by coach-validated norms per age group (see docs/VALIDATION.md).
 * Every score in the UI shows the raw measurement next to it, so nothing is a black box.
 */
interface Bench { poor: number; good: number; elite: number }
interface Band { lo: number; hi: number; tol: number }

export const BENCH = {
  reactionMs: { poor: 480, good: 330, elite: 240 } as Bench,
  recoveryMs: { poor: 1900, good: 1150, elite: 700 } as Bench,
  diveDisplacement: { poor: 0.45, good: 0.85, elite: 1.2 } as Bench,
  reach: { poor: 0.85, good: 1.25, elite: 1.6 } as Bench,
  peakLateralSpeed: { poor: 1.4, good: 2.5, elite: 3.4 } as Bench,
  stability: { poor: 0.05, good: 0.02, elite: 0.008 } as Bench,
  fwMeanSpeed: { poor: 0.55, good: 1.1, elite: 1.6 } as Bench,
  fwPeakSpeed: { poor: 1.0, good: 1.8, elite: 2.5 } as Bench,
  headBob: { poor: 0.05, good: 0.025, elite: 0.012 } as Bench,
  bentKneeShare: { poor: 0.55, good: 0.85, elite: 0.97 } as Bench,
}

export const BANDS = {
  kneeAngle: { lo: 115, hi: 150, tol: 25 } as Band,
  stanceRatio: { lo: 0.95, hi: 1.5, tol: 0.5 } as Band,
  handHeight: { lo: 0.15, hi: 0.85, tol: 0.5 } as Band,
}

const TIME_FACTOR: Record<AgeGroup, number> = { U12: 1.3, U15: 1.17, U17: 1.08, U20: 1.03, Senior: 1 }

type Kind = 'time' | 'speed' | 'distance' | 'neutral'
function scaled(b: Bench, age: AgeGroup, kind: Kind): Bench {
  const f = TIME_FACTOR[age]
  const k = kind === 'time' ? f : kind === 'speed' ? 1 / f : kind === 'distance' ? 1 / Math.sqrt(f) : 1
  return { poor: b.poor * k, good: b.good * k, elite: b.elite * k }
}

/** Piecewise-linear grade: poor → 35, good → 70, elite → 95 (clamped 5..99). Works for lower- or higher-is-better. */
export function grade(v: number, b: Bench): number {
  const dir = b.elite > b.poor ? 1 : -1
  const pv = v * dir, pp = b.poor * dir, pg = b.good * dir, pe = b.elite * dir
  let s: number
  if (pv >= pe) s = 95 + Math.min(4, ((pv - pe) / (pe - pg)) * 8)
  else if (pv >= pg) s = 70 + ((pv - pg) / (pe - pg)) * 25
  else if (pv >= pp) s = 35 + ((pv - pp) / (pg - pp)) * 35
  else s = 35 - Math.min(30, ((pp - pv) / (pg - pp)) * 35)
  return Math.round(Math.max(5, Math.min(99, s)))
}

export function gradeBand(v: number, b: Band): number {
  if (v >= b.lo && v <= b.hi) return 92
  const d = v < b.lo ? b.lo - v : v - b.hi
  return Math.round(Math.max(10, 92 - (d / b.tol) * 55))
}

const fmtBench = (b: Bench, unit: string, digits = 0) =>
  `good ${b.good.toFixed(digits)}${unit} · elite ${b.elite.toFixed(digits)}${unit}`

function m(key: string, label: string, value: number | null, unit: string, score: number | null, benchmark: string): MetricScore {
  return { key, label, value, unit, score, benchmark }
}

const valid = (xs: (number | null | undefined)[]) => xs.filter((x): x is number => x != null && Number.isFinite(x))
const avg = (xs: (number | null)[]) => {
  const s = xs.filter((x): x is number => x != null)
  return s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : null
}

export const CATEGORY_LABELS: Record<CategoryId, string> = {
  reflexes: 'Reflexes',
  diving: 'Diving',
  positioning: 'Set Position',
  agility: 'Agility',
  recovery: 'Recovery',
  handling: 'Handling',
  distribution: 'Distribution',
}

export const CATEGORY_WEIGHTS: Record<CategoryId, number> = {
  reflexes: 0.2, diving: 0.2, positioning: 0.15, agility: 0.15, recovery: 0.1, handling: 0.1, distribution: 0.1,
}

export function scoreCategories(age: AgeGroup, reps: RepMetrics[], fw: FootworkMetrics | null, coach: CoachRatings): CategoryScore[] {
  const metrics: Record<CategoryId, MetricScore[]> = {
    reflexes: [], diving: [], positioning: [], agility: [], recovery: [], handling: [], distribution: [],
  }

  if (reps.length) {
    const reaction = median(valid(reps.map((r) => r.reactionMs)))
    const b = scaled(BENCH.reactionMs, age, 'time')
    metrics.reflexes.push(m('reactionMs', 'Reaction time (movement onset after strike)', fin(reaction), ' ms', fin(reaction) == null ? null : grade(reaction, b), fmtBench(b, ' ms')))

    const dives = reps.filter((r) => r.diveDisplacement != null && r.diveDisplacement > 0.1)
    const disp = median(valid(dives.map((r) => r.diveDisplacement)))
    const reach = median(valid(dives.map((r) => r.reach)))
    const bd = scaled(BENCH.diveDisplacement, age, 'distance')
    const br = scaled(BENCH.reach, age, 'distance')
    metrics.diving.push(m('diveDisplacement', 'Dive distance (hips, body heights)', fin(disp, 2), ' BH', fin(disp) == null ? null : grade(disp, bd), fmtBench(bd, ' BH', 2)))
    metrics.diving.push(m('reach', 'Hand reach / goal coverage (body heights)', fin(reach, 2), ' BH', fin(reach) == null ? null : grade(reach, br), fmtBench(br, ' BH', 2)))

    const peak = median(valid(reps.map((r) => r.peakLateralSpeed)))
    const bp = scaled(BENCH.peakLateralSpeed, age, 'speed')
    metrics.agility.push(m('peakLateralSpeed', 'Explosive sideways speed', fin(peak, 2), ' BH/s', fin(peak) == null ? null : grade(peak, bp), fmtBench(bp, ' BH/s', 1)))

    const rec = median(valid(reps.map((r) => r.recoveryMs)))
    const brc = scaled(BENCH.recoveryMs, age, 'time')
    metrics.recovery.push(m('recoveryMs', 'Recovery time (ground to set again)', fin(rec), ' ms', fin(rec) == null ? null : grade(rec, brc), fmtBench(brc, ' ms')))

    const sets = reps.map((r) => r.set).filter((s): s is NonNullable<typeof s> => !!s)
    if (sets.length) {
      const knee = median(sets.map((s) => s.kneeAngle))
      const stance = median(sets.map((s) => s.stanceRatio))
      const hands = median(sets.map((s) => s.handHeight))
      const stab = median(sets.map((s) => s.stability))
      metrics.positioning.push(m('kneeAngle', 'Knee bend in set position', fin(knee), '°', gradeBand(knee, BANDS.kneeAngle), `ideal ${BANDS.kneeAngle.lo}–${BANDS.kneeAngle.hi}°`))
      metrics.positioning.push(m('stanceRatio', 'Stance width (feet ÷ shoulders)', fin(stance, 2), '×', gradeBand(stance, BANDS.stanceRatio), `ideal ${BANDS.stanceRatio.lo}–${BANDS.stanceRatio.hi}×`))
      metrics.positioning.push(m('handHeight', 'Hand position (0 = hips, 1 = shoulders)', fin(hands, 2), '', gradeBand(hands, BANDS.handHeight), `ideal ${BANDS.handHeight.lo}–${BANDS.handHeight.hi}`))
      metrics.positioning.push(m('stability', 'Stillness before the strike', fin(stab, 3), ' BH', grade(stab, BENCH.stability), fmtBench(BENCH.stability, ' BH', 3)))
    }
  }

  if (fw) {
    const bm = scaled(BENCH.fwMeanSpeed, age, 'speed')
    const bpk = scaled(BENCH.fwPeakSpeed, age, 'speed')
    metrics.agility.push(m('fwMeanSpeed', 'Shuffle speed (average)', fw.meanSpeed, ' BH/s', grade(fw.meanSpeed, bm), fmtBench(bm, ' BH/s', 1)))
    metrics.agility.push(m('fwPeakSpeed', 'Shuffle speed (peak)', fw.peakSpeed, ' BH/s', grade(fw.peakSpeed, bpk), fmtBench(bpk, ' BH/s', 1)))
    metrics.agility.push(m('crossovers', 'Feet crossing during shuffle', fw.crossovers, '', Math.max(10, 95 - fw.crossovers * 15), 'ideal 0'))
    metrics.positioning.push(m('headBob', 'Head stability while moving', fw.headBob, ' BH', grade(fw.headBob, BENCH.headBob), fmtBench(BENCH.headBob, ' BH', 3)))
    metrics.positioning.push(m('bentKneeShare', 'Stays low (knees bent) while moving', Math.round(fw.bentKneeShare * 100), '%', grade(fw.bentKneeShare, BENCH.bentKneeShare), 'good 85% · elite 97%'))
  }

  if (coach.handling != null) metrics.handling.push(m('coachHandling', 'Coach rating', coach.handling, '/100', coach.handling, 'coach-rated'))
  if (coach.distribution != null) metrics.distribution.push(m('coachDistribution', 'Coach rating', coach.distribution, '/100', coach.distribution, 'coach-rated'))

  return (Object.keys(CATEGORY_LABELS) as CategoryId[]).map((id) => {
    const ms = metrics[id]
    const score = avg(ms.map((x) => x.score))
    const source: CategoryScore['source'] = id === 'handling' || id === 'distribution' ? (score == null ? 'none' : 'coach') : score == null ? 'none' : 'measured'
    return { id, label: CATEGORY_LABELS[id], score, source, metrics: ms }
  })
}

export function overallScore(cats: CategoryScore[]): number | null {
  let w = 0, s = 0
  for (const c of cats) {
    if (c.score == null) continue
    w += CATEGORY_WEIGHTS[c.id]
    s += CATEGORY_WEIGHTS[c.id] * c.score
  }
  return w ? Math.round(s / w) : null
}

export function classify(score: number | null): string {
  if (score == null) return 'Not enough data'
  if (score >= 90) return 'Elite Goalkeeper'
  if (score >= 80) return 'Advanced Goalkeeper'
  if (score >= 70) return 'Competitive Goalkeeper'
  if (score >= 55) return 'Developing Goalkeeper'
  return 'Foundation Goalkeeper'
}

export function ageGroupFor(dateOfBirth: string, now = new Date()): AgeGroup {
  const dob = new Date(dateOfBirth)
  if (Number.isNaN(dob.getTime())) return 'Senior'
  let age = now.getFullYear() - dob.getFullYear()
  const md = now.getMonth() - dob.getMonth()
  if (md < 0 || (md === 0 && now.getDate() < dob.getDate())) age--
  if (age < 12) return 'U12'
  if (age < 15) return 'U15'
  if (age < 17) return 'U17'
  if (age < 20) return 'U20'
  return 'Senior'
}

function fin(v: number, digits = 0): number | null {
  if (!Number.isFinite(v)) return null
  return Math.round(v * 10 ** digits) / 10 ** digits
}
