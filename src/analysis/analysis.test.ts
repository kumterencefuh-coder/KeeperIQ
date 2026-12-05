import { describe, expect, it } from 'vitest'
import type { PoseFrame, PoseTrack, Pt } from './types'
import { analyse } from './analyse'
import { grade, gradeBand, ageGroupFor, BENCH } from './scoring'
import { bodyHeightPx, smoothFrames } from './geometry'

/**
 * Synthetic goalkeeper: 400 px tall (torso 120 px), set position at x=640.
 * Ball struck at t=1.0 s; hips start moving at t=1.0 + reaction; dive to the
 * right covering `dive` body heights over 0.5 s, lands, then gets up after `recover` s.
 */
function skeleton(cx: number, hipY: number, kneeBend = true, armsOut = 0): Pt[] {
  const p = (x: number, y: number): Pt => ({ x, y, v: 0.95 })
  const lm: Pt[] = Array.from({ length: 33 }, () => p(cx, hipY))
  const shY = hipY - 120
  lm[0] = p(cx, shY - 50)
  lm[11] = p(cx + 40, shY); lm[12] = p(cx - 40, shY)
  lm[13] = p(cx + 55 + armsOut * 0.5, shY + 50); lm[14] = p(cx - 55, shY + 50)
  lm[15] = p(cx + 45 + armsOut, hipY - 60); lm[16] = p(cx - 45, hipY - 60)
  lm[23] = p(cx + 25, hipY); lm[24] = p(cx - 25, hipY)
  const kneeX = kneeBend ? 45 : 0
  lm[25] = p(cx + 30, hipY + 90); lm[26] = p(cx - 30, hipY + 90)
  lm[27] = p(cx + 30 + 0 * kneeX, hipY + 180); lm[28] = p(cx - 30, hipY + 180)
  if (kneeBend) { lm[25].x += 40; lm[26].x -= 40 }
  lm[31] = p(lm[27].x + 10, lm[27].y + 5); lm[32] = p(lm[28].x - 10, lm[28].y + 5)
  return lm
}

function syntheticDive(reaction: number, dive: number, recover: number, fps = 60): PoseTrack {
  const H = 400
  const frames: PoseFrame[] = []
  const shot = 1.0
  for (let i = 0; i <= 5 * fps; i++) {
    const t = i / fps
    let cx = 640, hipY = 400, arms = 0
    const onset = shot + reaction
    if (t > onset) {
      const k = Math.min(1, (t - onset) / 0.5)
      cx = 640 + k * dive * H
      hipY = 400 + k * 0.3 * H
      arms = k * 120
      const landing = onset + 0.5
      if (t > landing + recover) {
        hipY = 400
        cx = 640 + dive * H
        arms = 0
      } else if (t > landing) {
        const r = (t - landing) / recover
        hipY = 400 + 0.3 * H * (1 - r)
      }
    }
    frames.push({ t, lm: skeleton(cx, hipY, true, arms) })
  }
  return { fps, width: 1920, height: 1080, duration: 5, frames }
}

describe('geometry', () => {
  it('estimates body height from the torso', () => {
    const tr = syntheticDive(0.3, 1, 0.8)
    expect(bodyHeightPx(smoothFrames(tr.frames))).toBeCloseTo(400, -1)
  })
  it('fills short detection gaps but not long ones', () => {
    const tr = syntheticDive(0.3, 1, 0.8)
    const f = tr.frames.map((fr, i) => (i >= 10 && i < 13 ? { ...fr, lm: null } : i >= 50 && i < 70 ? { ...fr, lm: null } : fr))
    const s = smoothFrames(f)
    expect(s[11].lm).not.toBeNull()
    expect(s[60].lm).toBeNull()
  })
})

describe('shot-stopping analysis', () => {
  it('measures reaction time within one frame', () => {
    const res = analyse(syntheticDive(0.3, 1.0, 0.8), 'shot-stopping', [1.0], 'Senior')
    const rep = res.reps[0]
    expect(rep.reactionMs).not.toBeNull()
    expect(Math.abs(rep.reactionMs! - 300)).toBeLessThanOrEqual(50)
    expect(rep.direction).toBe('right')
  })
  it('measures dive distance, landing and recovery', () => {
    const res = analyse(syntheticDive(0.3, 1.0, 0.8), 'shot-stopping', [1.0], 'Senior')
    const rep = res.reps[0]
    expect(rep.diveDisplacement!).toBeGreaterThan(0.9)
    expect(rep.diveDisplacement!).toBeLessThan(1.1)
    expect(rep.landingT).not.toBeNull()
    // Recovered = hips back within 12% BH of set height: 60% of the 800 ms get-up ≈ 480 ms
    expect(rep.recoveryMs!).toBeGreaterThan(400)
    expect(rep.recoveryMs!).toBeLessThan(600)
    expect(res.overall).not.toBeNull()
  })
  it('scores a faster, longer dive higher than a slow, short one', () => {
    const good = analyse(syntheticDive(0.24, 1.2, 0.6), 'shot-stopping', [1.0], 'Senior')
    const weak = analyse(syntheticDive(0.5, 0.5, 1.8), 'shot-stopping', [1.0], 'Senior')
    expect(good.overall!).toBeGreaterThan(weak.overall!)
    expect(weak.recommendations.length).toBeGreaterThan(0)
  })
  it('is fairer to younger goalkeepers', () => {
    const tr = syntheticDive(0.4, 0.8, 1.2)
    const u12 = analyse(tr, 'shot-stopping', [1.0], 'U12')
    const senior = analyse(tr, 'shot-stopping', [1.0], 'Senior')
    expect(u12.overall!).toBeGreaterThan(senior.overall!)
  })
  it('reports no reaction when the keeper never moves', () => {
    const still = syntheticDive(10, 1, 1)
    const res = analyse(still, 'shot-stopping', [1.0], 'Senior')
    expect(res.reps[0].reactionMs).toBeNull()
  })
})

describe('scoring', () => {
  it('maps benchmarks to the 35 / 70 / 95 anchors', () => {
    const b = BENCH.reactionMs
    expect(grade(b.poor, b)).toBe(35)
    expect(grade(b.good, b)).toBe(70)
    expect(grade(b.elite, b)).toBe(95)
    expect(grade(b.elite - 100, b)).toBeLessThanOrEqual(99)
  })
  it('band scoring rewards the ideal range', () => {
    expect(gradeBand(130, { lo: 115, hi: 150, tol: 25 })).toBe(92)
    expect(gradeBand(175, { lo: 115, hi: 150, tol: 25 })).toBeLessThan(50)
  })
  it('computes age groups', () => {
    const now = new Date('2026-12-01')
    expect(ageGroupFor('2016-06-01', now)).toBe('U12')
    expect(ageGroupFor('2010-06-01', now)).toBe('U17')
    expect(ageGroupFor('1999-01-01', now)).toBe('Senior')
  })
})
