import { describe, expect, it } from 'vitest'
import {
  authoredCoach,
  conditionHolds,
  initialInterviewState,
  progressOf,
  reduceInterview,
  resumeInterviewState,
  type InterviewScriptLike,
  type InterviewState,
  type InterviewEvent,
} from '../index'

const clarifications = { clarify: 'Pick the best one.', example: 'No extra example.', constraints: 'Modern JS.' }
const choice = (id: string, interviewer: string) => ({
  id, format: 'choice' as const, interviewer, clarifications, hintCount: 1,
  question: { prompt: interviewer, type: 'multiple-choice', options: [{ id: 'a', label: 'Alpha' }, { id: 'b', label: 'Beta' }] },
})

function script(mode: 'guided' | 'mock'): InterviewScriptLike {
  return {
    plan: { seed: 'seed', options: { mode, hints: true } },
    blueprint: { title: 'Test', interviewer: { name: 'Alex', title: 'Engineer' }, intro: ['Hello.'], outro: ['Thanks.'] },
    sections: [{ id: 's1', title: 'One', intro: 'Section one.' }, { id: 's2', title: 'Two', intro: 'Section two.' }],
    conversation: {
      acknowledgements: { mock: ['Noted.'], correct: ['Right.'], partial: ['Partly.'], incorrect: ['Not quite.'], skipped: ['Skipping.'] },
      repeatPrefix: 'Again:', noMoreHints: 'No more hints.', hintsOff: 'Hints are off.',
    },
    steps: [
      { index: 0, sectionId: 's1', item: choice('q1', 'First?'), followUps: [{ when: 'incorrect', line: 'Follow-up:', item: choice('q1f', 'Why?') }] },
      { index: 1, sectionId: 's2', item: choice('q2', 'Second?'), followUps: [] },
    ],
  }
}

const at = '2026-12-13T00:00:00.000Z'
function run(s: InterviewScriptLike, events: Array<{ type: InterviewEvent['type'] } & Record<string, unknown>>, from: InterviewState = initialInterviewState()) {
  return events.reduce((state, event) => reduceInterview(s, state, { ...event, at } as InterviewEvent), from)
}
const evaluated = (itemId: string, result: 'correct' | 'incorrect' | 'skipped', coach?: object) => ({ type: 'evaluated' as const, evaluation: { itemId, result, score: result === 'correct' ? 1 : 0, ...(coach ? { coach } : {}) } })

describe('interview orchestrator', () => {
  it('opens with the intro, the section transition and the first question', () => {
    const state = run(script('mock'), [{ type: 'start' }])
    expect(state.phase).toBe('asking')
    expect(state.transcript.map((entry) => [entry.speaker, entry.kind, entry.text])).toEqual([
      ['interviewer', 'intro', 'Hello.'],
      ['interviewer', 'transition', 'Section one.'],
      ['interviewer', 'question', 'First?'],
    ])
  })

  it('answers clarification requests and records hints', () => {
    const state = run(script('mock'), [{ type: 'start' }, { type: 'request', request: 'clarify' }, { type: 'request', request: 'repeat' }, { type: 'hint', hint: { text: 'Think.', remaining: 0 } }, { type: 'hint', hint: 'none' }])
    const lines = state.transcript.slice(3).map((entry) => `${entry.speaker}:${entry.text}`)
    expect(lines).toEqual([
      'candidate:Could you clarify what you are looking for?', 'interviewer:Pick the best one.',
      'candidate:Could you repeat the question?', 'interviewer:Again: First?',
      'candidate:Could I have a hint?', 'interviewer:Think.',
      'candidate:Could I have a hint?', 'interviewer:No more hints.',
    ])
    expect(state.hintsUsed.q1).toBe(1)
  })

  it('keeps mock acknowledgements neutral and defers coaching', () => {
    const state = run(script('mock'), [{ type: 'start' }, { type: 'submit', answer: { selected: ['b'] } }, evaluated('q1', 'correct', { explanation: 'Because.' })])
    expect(state.transcript.slice(-2).map((entry) => `${entry.speaker}:${entry.text}`)).toEqual(['candidate:Beta', 'interviewer:Noted.'])
  })

  it('coaches during guided interviews without duplicating detailed explanations', () => {
    const state = run(script('guided'), [{ type: 'start' }, { type: 'submit', answer: { selected: ['a'] } }, evaluated('q1', 'incorrect', { explanation: 'Because B', correctAnswer: ['Beta'] })])
    expect(state.transcript.slice(-2).map((entry) => `${entry.speaker}:${entry.text}`)).toEqual(['interviewer:Not quite.', 'coach:Not quite. Review the explanation in the activity panel.'])
  })

  it('branches deterministically into follow-ups, then moves on with transitions', () => {
    let state = run(script('mock'), [{ type: 'start' }, { type: 'submit', answer: { selected: ['a'] } }, evaluated('q1', 'incorrect'), { type: 'next' }])
    expect(state.current).toEqual({ itemId: 'q1f', stepIndex: 0, followUp: true })
    expect(state.transcript.at(-1)?.text).toBe('Follow-up: Why?')
    expect(progressOf(script('mock'), state)).toEqual({ number: 1, total: 2, followUp: true })
    state = run(script('mock'), [{ type: 'skip' }, evaluated('q1f', 'skipped'), { type: 'next' }], state)
    expect(state.current?.itemId).toBe('q2')
    expect(state.transcript.slice(-2).map((entry) => entry.text)).toEqual(['Section two.', 'Second?'])
    state = run(script('mock'), [{ type: 'submit', answer: { selected: ['a'] } }, evaluated('q2', 'correct'), { type: 'next' }], state)
    expect(state.phase).toBe('complete')
    expect(state.transcript.at(-1)).toMatchObject({ kind: 'outro', text: 'Thanks.' })
  })

  it('does not follow up when the condition fails', () => {
    const state = run(script('mock'), [{ type: 'start' }, { type: 'submit', answer: { selected: ['b'] } }, evaluated('q1', 'correct'), { type: 'next' }])
    expect(state.current?.itemId).toBe('q2')
  })

  it('ignores out-of-turn events', () => {
    const start = run(script('mock'), [{ type: 'start' }])
    expect(reduceInterview(script('mock'), start, { type: 'next', at })).toBe(start)
    expect(reduceInterview(script('mock'), start, { ...evaluated('q1', 'correct'), at } as InterviewEvent)).toBe(start)
  })

  it('returns to asking when evaluation fails without adding transcript errors or duplicating answers', () => {
    const failed = run(script('mock'), [{ type: 'start' }, { type: 'submit', answer: { selected: ['a'] } }, { type: 'evaluation-failed', message: 'Network error' }])
    expect(failed.phase).toBe('asking')
    expect(failed.transcript.some((entry) => entry.kind === 'error')).toBe(false)
    expect(failed.transcript.filter((entry) => entry.speaker === 'candidate')).toHaveLength(0)

    const retried = run(script('mock'), [
      { type: 'start' },
      { type: 'submit', answer: { selected: ['a'] } },
      { type: 'evaluation-failed', message: 'Network error' },
      { type: 'submit', answer: { selected: ['b'] } },
      evaluated('q1', 'correct'),
    ])
    expect(retried.phase).toBe('answered')
    expect(retried.transcript.filter((entry) => entry.speaker === 'candidate')).toHaveLength(1)
  })

  it('evaluates follow-up conditions', () => {
    const evaluation = { itemId: 'x', result: 'partial' as const, score: 0.5 }
    expect(conditionHolds('partial', evaluation, {})).toBe(true)
    expect(conditionHolds('failed', evaluation, {})).toBe(true)
    expect(conditionHolds('answered', evaluation, {})).toBe(true)
    expect(conditionHolds('selected:b', evaluation, { selected: ['b'] })).toBe(true)
    expect(conditionHolds('passed', evaluation, {})).toBe(false)
  })

  it('resumes from a saved session on the right item', () => {
    const s = script('mock')
    const live = run(s, [{ type: 'start' }, { type: 'submit', answer: { selected: ['a'] } }, evaluated('q1', 'incorrect'), { type: 'next' }])
    const resumed = resumeInterviewState(s, { transcript: live.transcript, responses: [{ itemId: 'q1', answer: { selected: ['a'] }, hintsUsed: 0, evaluation: { itemId: 'q1', result: 'incorrect', score: 0 } }], currentIndex: 0, completed: false })
    expect(resumed.current).toEqual({ itemId: 'q1f', stepIndex: 0, followUp: true })
    expect(resumed.phase).toBe('asking')
  })

  it('coach discussion answers why, stronger and study requests from authored material', () => {
    const item = script('mock').steps[0]!.item
    const evaluation = { itemId: 'q1', result: 'partial' as const, score: 0.5, coach: { keyPoints: [{ point: 'Bubbling', covered: true }], modelAnswer: 'Model.', misconceptions: [{ statement: 'Myth', correction: 'Fact' }] } }
    expect(authoredCoach.discuss(item, evaluation, 'why')).toBe('A strong answer covers: Bubbling.')
    expect(authoredCoach.discuss(item, evaluation, 'stronger')).toBe('Model.')
    expect(authoredCoach.discuss(item, evaluation, 'study')).toMatch(/Myth\. Fact\./)
  })

  it('omits coding submission notifications from transcript while recording answer and handling failure', () => {
    const codingScript: InterviewScriptLike = {
      ...script('mock'),
      steps: [{ index: 0, sectionId: 's1', item: { id: 'c1', format: 'coding', interviewer: 'Solve it.', clarifications, hintCount: 1 }, followUps: [] }],
    }
    const submitted = run(codingScript, [{ type: 'start' }, { type: 'submit', answer: { source: 'function f() { return 1 }' } }])
    expect(submitted.phase).toBe('evaluating')
    expect(submitted.answers.c1).toEqual({ source: 'function f() { return 1 }' })
    expect(submitted.transcript.some((entry) => entry.speaker === 'candidate')).toBe(false)

    const failed = run(codingScript, [{ type: 'evaluation-failed', message: 'Server error' }], submitted)
    expect(failed.phase).toBe('asking')
    expect(failed.transcript).toEqual(submitted.transcript)
  })
})

describe('ending early', () => {
  it('completes the interview with the outro and keeps answers so far', () => {
    const state = run(script('mock'), [{ type: 'start' }, { type: 'submit', answer: { selected: ['b'] } }, evaluated('q1', 'correct'), { type: 'end' }])
    expect(state.phase).toBe('complete')
    expect(state.evaluations.q1?.result).toBe('correct')
    expect(state.transcript.at(-2)).toMatchObject({ speaker: 'event', kind: 'ended' })
  })
})
