export type Note = { frequency: number; at: number; duration: number; endFrequency?: number; wave?: OscillatorType; level?: number }

export const sounds = {
  run: [{ frequency: 440, endFrequency: 620, at: 0, duration: .085, wave: 'triangle' }],
  submit: [{ frequency: 523.25, at: 0, duration: .085 }, { frequency: 659.25, at: .065, duration: .10 }],
  next: [{ frequency: 587.33, endFrequency: 783.99, at: 0, duration: .12 }],
  achievement: [
    { frequency: 523.25, at: 0, duration: .16 },
    { frequency: 659.25, at: .105, duration: .17 },
    { frequency: 783.99, at: .21, duration: .18 },
    { frequency: 1046.50, at: .32, duration: .30, level: .75 },
  ],
  correct: [{ frequency: 659.25, at: 0, duration: .12 }, { frequency: 880, at: .075, duration: .16 }],
  incorrect: [{ frequency: 349.23, at: 0, duration: .11 }, { frequency: 293.66, at: .075, duration: .14 }],
  complete: [{ frequency: 587, at: 0, duration: .14 }, { frequency: 740, at: .09, duration: .14 }, { frequency: 880, at: .18, duration: .27 }],
  discovery: [{ frequency: 880, at: 0, duration: .13 }, { frequency: 1175, at: .055, duration: .12 }],
  reset: [{ frequency: 660, endFrequency: 330, at: 0, duration: .12 }],
  'record-start': [{ frequency: 784, at: 0, duration: .1 }],
  'record-stop': [{ frequency: 523, at: 0, duration: .1 }],
  alert: [{ frequency: 587, at: 0, duration: .1 }, { frequency: 587, at: .15, duration: .1 }],
  save: [{ frequency: 784, at: 0, duration: .08 }],
  error: [{ frequency: 247, endFrequency: 196, at: 0, duration: .18 }],
} satisfies Record<string, readonly Note[]>

export type SoundId = keyof typeof sounds
export const soundEvents = {
  'challenge.run': 'run', 'challenge.submit': 'submit', 'challenge.passed': 'correct',
  'challenge.failed': 'incorrect', 'challenge.next': 'next', 'challenge.hint': 'discovery',
  'challenge.reset': 'reset', 'module.completed': 'achievement',
  'project.run': 'run', 'project.submit': 'submit', 'project.passed': 'correct',
  'project.failed': 'incorrect', 'project.milestone': 'complete', 'project.completed': 'achievement',
  'project.reset': 'reset', 'project.hint': 'discovery',
  'knowledge.correct': 'correct', 'knowledge.incorrect': 'incorrect', 'knowledge.next': 'next',
  'knowledge.completed': 'complete',
  'interview.started': 'submit', 'interview.next': 'next', 'interview.recordStart': 'record-start',
  'interview.recordStop': 'record-stop', 'interview.timeExpired': 'alert', 'interview.completed': 'complete',
  'system.saved': 'save', 'system.error': 'error', 'achievement.unlocked': 'achievement',
} as const satisfies Record<string, SoundId>
export type SoundEvent = keyof typeof soundEvents
