import type { CategoryId, CategoryScore, Exercise, Recommendation } from './types'

interface Rule {
  issue: string
  detail: (value: number | null) => string
  category: CategoryId
  exercises: Exercise[]
}

/** Coaching library keyed by metric. A rule fires when that metric scores below 65. */
const RULES: Record<string, Rule> = {
  reactionMs: {
    issue: 'Slow first movement after the strike',
    detail: (v) => `Your hips started moving ${v ?? '?'} ms after the ball was struck. Faster reading of the shooter and a lighter, active set position will cut this down.`,
    category: 'reflexes',
    exercises: [
      { name: 'Reaction-ball drops', dose: '4 × 10 catches', how: 'Partner drops a six-sided reaction ball from shoulder height; react from your set position and catch before the second bounce.' },
      { name: 'Coach-point dives', dose: '3 × 6 each side', how: 'Coach stands behind the shooter and points left or right at the last moment; push off the near foot immediately.' },
      { name: 'Pre-shot set timing', dose: '20 reps', how: 'Practise landing your small "set" hop exactly as the shooter plants their standing foot. Being still at the strike is what speeds you up.' },
    ],
  },
  diveDisplacement: {
    issue: 'Dives cover too little ground',
    detail: (v) => `Your hips travelled ${v ?? '?'} body heights sideways. A stronger power step and push-off from the near leg will add distance.`,
    category: 'diving',
    exercises: [
      { name: 'Power-step dives onto a mat', dose: '3 × 5 each side', how: 'Take a short power step towards the ball with the near foot, then drive off it diagonally forward. Land on the side, not the stomach.' },
      { name: 'Lateral bounds', dose: '3 × 8 each leg', how: 'Bound sideways off one leg and stick the landing for two seconds. Builds the single-leg power used in dives.' },
      { name: 'Kneeling-to-standing dive progression', dose: '3 × 6', how: 'Dive from kneeling, then half-kneeling, then standing, keeping the same diagonal-forward line.' },
    ],
  },
  reach: {
    issue: 'Limited hand reach in the dive',
    detail: (v) => `Your furthest hand reached ${v ?? '?'} body heights from your start position. Full arm extension and leading with the top hand increases how much goal you cover.`,
    category: 'diving',
    exercises: [
      { name: 'Extension dives to a held ball', dose: '3 × 5 each side', how: 'Partner holds a ball at the edge of your reach; dive and touch it with both hands, top hand leading, arms fully extended.' },
      { name: 'Shoulder mobility circuit', dose: 'Daily, 5 minutes', how: 'Band pull-aparts, wall slides and thoracic rotations to free up overhead reach.' },
    ],
  },
  peakLateralSpeed: {
    issue: 'Low explosive speed to the side',
    detail: (v) => `Your peak sideways hip speed was ${v ?? '?'} body heights per second. Explosive lower-body power drives this.`,
    category: 'agility',
    exercises: [
      { name: 'Skater jumps', dose: '4 × 10', how: 'Leap side to side off one leg, landing softly on the other. Maximal intent on every push.' },
      { name: 'Banded lateral shuffles into dive', dose: '3 × 6 each side', how: 'Shuffle two steps against a resistance band, then release and dive.' },
      { name: 'Box jumps', dose: '4 × 5', how: 'Jump onto a knee-height box focusing on fast hip extension; step down.' },
    ],
  },
  recoveryMs: {
    issue: 'Slow to get back up after landing',
    detail: (v) => `It took ${v ?? '?'} ms to get from the ground back into a set position. Second saves depend on this.`,
    category: 'recovery',
    exercises: [
      { name: 'Dive-and-recover doubles', dose: '3 × 6', how: 'Make a dive save, then immediately recover to face a second ball from the coach. Use the bottom leg and hand to spring up, not your knees.' },
      { name: 'Get-up races', dose: '6 × 3', how: 'Lie on your side and on a whistle get into a set position as fast as possible. Time every rep.' },
    ],
  },
  kneeAngle: {
    issue: 'Set position too upright or too deep',
    detail: (v) => `Your knee angle in the set position was ${v ?? '?'}°. The ideal is 115–150°: bent enough to push off, not so deep you sink.`,
    category: 'positioning',
    exercises: [
      { name: 'Set-position holds', dose: '5 × 20 s', how: 'Feet just wider than shoulders, weight on the balls of the feet, knees bent, chest forward. Check it in a mirror or on video.' },
      { name: 'Set → dive on whistle', dose: '3 × 6', how: 'Hold the correct set, then dive on the whistle. Feel how the bent knees let you push off immediately.' },
    ],
  },
  stanceRatio: {
    issue: 'Feet too narrow or too wide in the set position',
    detail: (v) => `Your feet were ${v ?? '?'}× shoulder width apart. About 1.0–1.5× gives balance in both directions.`,
    category: 'positioning',
    exercises: [
      { name: 'Taped-stance drill', dose: '3 × 10 sets', how: 'Mark your ideal foot width with tape; repeatedly jump into the set position, landing on the marks.' },
    ],
  },
  handHeight: {
    issue: 'Hands held in a poor starting position',
    detail: () => 'Your hands were too low or too high before the strike. Keep them relaxed between waist and chest, slightly in front of you, ready to go high or low.',
    category: 'positioning',
    exercises: [
      { name: 'Ready-hands catching', dose: '3 × 15', how: 'Partner volleys at different heights; return your hands to the waist-to-chest "ready" zone between every catch.' },
    ],
  },
  stability: {
    issue: 'Still moving when the ball is struck',
    detail: () => 'Your hips were still moving at the moment of the strike. Being set and balanced when the shooter strikes the ball is the base of every save.',
    category: 'positioning',
    exercises: [
      { name: 'Set-on-plant drill', dose: '20 reps', how: 'Shooter approaches; you take a small set hop timed so you land just before they strike.' },
    ],
  },
  fwMeanSpeed: {
    issue: 'Slow footwork across the goal',
    detail: (v) => `Your average shuffle speed was ${v ?? '?'} body heights per second.`,
    category: 'agility',
    exercises: [
      { name: 'Speed-ladder lateral shuffles', dose: '6 × ladder length', how: 'Two feet in each square moving sideways, staying low with the head level.' },
      { name: 'Post-to-post shuffles', dose: '5 × 3 lengths', how: 'Shuffle across the goal line touching each post; time each set and try to beat it.' },
    ],
  },
  fwPeakSpeed: {
    issue: 'Limited top speed when moving across goal',
    detail: (v) => `Your peak shuffle speed was ${v ?? '?'} body heights per second.`,
    category: 'agility',
    exercises: [{ name: 'Reactive mirror drill', dose: '4 × 20 s', how: 'Mirror a partner moving side to side across a 5 m channel; never cross your feet.' }],
  },
  crossovers: {
    issue: 'Crossing the feet while shuffling',
    detail: (v) => `Your feet crossed ${v ?? '?'} time(s). Crossing leaves you unable to push off if the ball comes the other way.`,
    category: 'agility',
    exercises: [{ name: 'Cone shuffles with a ball in hands', dose: '4 × 5 m each way', how: 'Hold a ball to stay square and shuffle between cones, feet never closer than hip width.' }],
  },
  headBob: {
    issue: 'Head bobbing while moving',
    detail: () => 'Your head moved up and down a lot while shuffling. A level head keeps your eyes steady on the ball.',
    category: 'positioning',
    exercises: [{ name: 'Ball-on-head shuffle (light ball)', dose: '4 × 10 m', how: 'Shuffle with a light ball or beanbag balanced on your head; it falls if you bob.' }],
  },
  bentKneeShare: {
    issue: 'Standing up tall while moving',
    detail: (v) => `Your knees were bent only ${v ?? '?'}% of the time while moving. Staying low keeps you ready to dive.`,
    category: 'positioning',
    exercises: [{ name: 'Low-hurdle shuffles', dose: '4 × 6 hurdles', how: 'Shuffle under a band or rope set at chest height so you must stay low.' }],
  },
}

/** All exercises in the library, grouped by category (used by KeeperIQ Academy). */
export function exerciseLibrary(): Record<CategoryId, { issue: string; exercises: Exercise[] }[]> {
  const out = {} as Record<CategoryId, { issue: string; exercises: Exercise[] }[]>
  for (const r of Object.values(RULES)) (out[r.category] ??= []).push({ issue: r.issue, exercises: r.exercises })
  return out
}

export function buildRecommendations(cats: CategoryScore[]): Recommendation[] {
  const recs: Recommendation[] = []
  for (const c of cats) {
    for (const mt of c.metrics) {
      const rule = RULES[mt.key]
      if (!rule || mt.score == null || mt.score >= 65) continue
      recs.push({
        issue: rule.issue,
        detail: rule.detail(mt.value),
        category: rule.category,
        priority: mt.score < 40 ? 1 : mt.score < 55 ? 2 : 3,
        exercises: rule.exercises,
      })
    }
  }
  return recs.sort((a, b) => a.priority - b.priority).slice(0, 6)
}

export function buildStrengths(cats: CategoryScore[]): string[] {
  return cats
    .filter((c) => c.score != null && c.score >= 78)
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .map((c) => `${c.label} (${c.score})`)
}
