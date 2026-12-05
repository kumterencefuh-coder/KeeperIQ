import type { DrillId } from './types'

export interface Drill {
  id: DrillId
  name: string
  summary: string
  measures: string[]
  duration: string
  setup: string[]
  protocol: string[]
  markHelp: string
}

/**
 * Structured drills recorded from a controlled camera angle. Starting with these
 * (rather than match footage) is what makes the measurements valid and repeatable.
 */
export const DRILLS: Drill[] = [
  {
    id: 'shot-stopping',
    name: 'Shot-Stopping Assessment',
    summary: 'Set position, reaction, dive and recovery measured on 3–6 shots.',
    measures: ['Reflexes', 'Diving', 'Set Position', 'Agility', 'Recovery'],
    duration: '20–60 seconds of video',
    setup: [
      'Camera on a tripod or held still, about 6–8 m directly in front of the goalkeeper (behind the shooter is ideal).',
      'Landscape orientation. The whole goal width, with the keeper filling about half the frame height.',
      'Film at 60 fps if your phone allows it (Settings → Camera → Record video). 30 fps also works.',
      'Good light, and no one walking between the camera and the keeper.',
    ],
    protocol: [
      'The keeper starts in a set position in the middle of the goal.',
      'A shooter strikes 3–6 shots from 8–12 m, mixed left and right, at a height that forces a dive.',
      'After each save, the keeper gets up and resets before the next shot.',
    ],
    markHelp: 'For each shot, pause on the exact frame where the foot strikes the ball and press "Mark strike". Accurate marks give accurate reaction times.',
  },
  {
    id: 'footwork',
    name: 'Footwork & Agility Test',
    summary: 'Post-to-post lateral shuffles measuring speed, low body position and head stability.',
    measures: ['Agility', 'Set Position'],
    duration: '10–20 seconds of video',
    setup: [
      'Camera 6–8 m in front of the goal, centred, capturing both posts.',
      'Landscape orientation, keeper about half the frame height.',
      'Film at 60 fps if possible.',
    ],
    protocol: [
      'Start in a set position at one post.',
      'Shuffle sideways to the other post and back, 3 lengths, as fast as possible.',
      'Stay low, keep the head level and never cross the feet.',
    ],
    markHelp: 'Mark the first frame of movement as "Start" and the moment you finish the last length as "End".',
  },
]

export const drillById = (id: DrillId) => DRILLS.find((d) => d.id === id)!
