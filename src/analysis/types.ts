/** A single pose landmark in video pixel coordinates (x right, y down). v = visibility 0..1. */
export interface Pt {
  x: number
  y: number
  v: number
}

/** One sampled video frame. lm is null when no goalkeeper was detected. */
export interface PoseFrame {
  t: number // seconds from the start of the video
  lm: Pt[] | null // 33 MediaPipe Pose landmarks
}

export interface PoseTrack {
  fps: number
  width: number
  height: number
  duration: number
  frames: PoseFrame[]
}

export type DrillId = 'shot-stopping' | 'footwork'

export type AgeGroup = 'U12' | 'U15' | 'U17' | 'U20' | 'Senior'

export type CategoryId =
  | 'reflexes'
  | 'diving'
  | 'positioning'
  | 'agility'
  | 'recovery'
  | 'handling'
  | 'distribution'

/** Measured values for one shot repetition. null = could not be measured reliably. */
export interface RepMetrics {
  shotT: number
  onsetT: number | null
  landingT: number | null
  recoveredT: number | null
  reactionMs: number | null
  diveDisplacement: number | null // body heights travelled sideways by the hips
  reach: number | null // body heights covered by the furthest hand
  peakLateralSpeed: number | null // body heights per second
  recoveryMs: number | null
  direction: 'left' | 'right' | null // from the camera's point of view
  set: SetPosition | null
}

export interface SetPosition {
  kneeAngle: number // degrees, average of both knees (180 = straight)
  stanceRatio: number // ankle width / shoulder width
  handHeight: number // 0 = hip level, 1 = shoulder level
  stability: number // std of hip centre in body heights during the set window
  torsoLean: number // degrees forward from vertical
}

export interface FootworkMetrics {
  startT: number
  endT: number
  lateralRange: number // body heights
  meanSpeed: number // body heights / s while moving
  peakSpeed: number
  directionChanges: number
  headBob: number // std of head height, body heights
  bentKneeShare: number // share of frames with knees bent (<165 deg)
  crossovers: number // times the feet crossed
}

export interface Quality {
  detectedShare: number // share of frames where a pose was found
  meanVisibility: number
  bodyHeightShare: number // goalkeeper height / frame height
  warnings: string[]
  confidence: 'high' | 'medium' | 'low'
}

export interface MetricScore {
  key: string
  label: string
  value: number | null
  unit: string
  score: number | null
  benchmark: string
}

export interface CategoryScore {
  id: CategoryId
  label: string
  score: number | null
  source: 'measured' | 'coach' | 'none'
  metrics: MetricScore[]
}

export interface Recommendation {
  issue: string
  detail: string
  category: CategoryId
  priority: 1 | 2 | 3
  exercises: Exercise[]
}

export interface Exercise {
  name: string
  dose: string
  how: string
}

export interface AnalysisResult {
  drill: DrillId
  ageGroup: AgeGroup
  reps: RepMetrics[]
  footwork: FootworkMetrics | null
  quality: Quality
  categories: CategoryScore[]
  overall: number | null
  classification: string
  measuredCount: number
  strengths: string[]
  recommendations: Recommendation[]
  bodyHeightPx: number
}

export interface CoachRatings {
  handling?: number
  distribution?: number
}

export interface Assessment {
  id: string
  createdAt: number
  drill: DrillId
  ageGroup: AgeGroup
  title: string
  videoName: string
  marks: number[] // shot moments (shot-stopping) or [start, end] (footwork)
  track: PoseTrack
  result: AnalysisResult
  coach: CoachRatings
}

export interface Profile {
  name: string
  dateOfBirth: string
  country: string
  city: string
  club: string
  heightCm: number | null
  dominantHand: 'right' | 'left' | ''
  preferredFoot: 'right' | 'left' | 'both' | ''
  bio: string
  email: string
  phone: string
  discoverable: boolean
}
