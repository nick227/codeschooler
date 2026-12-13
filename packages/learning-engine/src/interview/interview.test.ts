import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { InterviewItemSchema, FollowUpConditionSchema, InterviewTaxonomySchema } from '@code-trainer/content-schema'
import {
  buildInterviewScript,
  getInterviewContent,
  planInterview,
  planItemIds,
  questionKeyProblems,
  runInterviewGate,
  seededRandom,
  getInterviewItem,
} from './index'

const options = { blueprintId: 'interview-frontend-javascript', seniority: 'mid', length: 'standard', mode: 'mock', hints: true } as const

function keysDeep(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((entry) => keysDeep(entry, keys))
  else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) { keys.add(key); keysDeep(entry, keys) }
  }
  return keys
}

describe('interview content (I02)', () => {
  it('resolves every bank reference without problems', () => {
    const content = getInterviewContent()
    assert.deepEqual(content.problems, [])
    assert.ok(content.items.size > 200)
  })

  it('references Knowledge and Learn content instead of copying it', () => {
    const { items } = getInterviewContent()
    const knowledge = [...items.values()].filter((item) => item.source === 'knowledge')
    const learn = [...items.values()].filter((item) => item.source === 'learn')
    assert.ok(knowledge.length > 50)
    assert.ok(learn.every((item) => item.format === 'coding' && item.challengeId && item.id === `learn:${item.challengeId}`))
  })

  it('passes the interview gate', () => {
    assert.deepEqual(runInterviewGate().filter((finding) => finding.severity === 'error'), [])
  })

  it('rejects malformed items at the schema boundary', () => {
    const base = { id: 'iq-x', subjects: ['async'], seniority: ['mid'], format: 'choice', interviewer: 'Q?' }
    assert.equal(InterviewItemSchema.safeParse(base).success, false, 'choice without question or ref')
    assert.equal(InterviewItemSchema.safeParse({ ...base, ref: 'knowledge:a', question: { type: 'true-false', prompt: 'p', answer: { value: true, explanation: 'e' } } }).success, false, 'both question and ref')
    assert.equal(InterviewItemSchema.safeParse({ ...base, format: 'coding', ref: 'knowledge:a' }).success, false, 'coding must reference Learn')
    assert.equal(InterviewItemSchema.safeParse({ ...base, format: 'short-response', keyPoints: [{ point: 'p', terms: ['ab'] }], modelAnswer: 'm' }).success, false, 'short response needs two key points')
    assert.equal(FollowUpConditionSchema.safeParse('sometimes').success, false)
    assert.equal(FollowUpConditionSchema.safeParse('selected:opt-a').success, true)
  })

  it('finds inconsistent answer keys', () => {
    assert.deepEqual(questionKeyProblems({ type: 'multiple-choice', prompt: 'p', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: { correctOptionIds: ['c'], explanation: 'e' } }), ['answer references unknown option c'])
    assert.ok(questionKeyProblems({ type: 'multiple-choice', prompt: 'p', options: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: { correctOptionIds: ['a', 'b'], explanation: 'e' } }).length === 1)
    assert.deepEqual(questionKeyProblems({ type: 'ordering', prompt: 'p', items: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], answer: { orderedItemIds: ['a', 'a'], explanation: 'e' } }), ['ordering answer must list every item exactly once'])
  })
})

describe('interview taxonomy (I03)', () => {
  it('marks only JavaScript as executable', () => {
    const { taxonomy } = getInterviewContent()
    assert.deepEqual(taxonomy.languages.filter((language) => language.executable).map((language) => language.id), ['javascript'])
  })

  it('requires every taxonomy group', () => {
    assert.equal(InterviewTaxonomySchema.safeParse({ roles: [], languages: [], technologies: [], subjects: [] }).success, false)
  })
})

describe('interview planner (I05)', () => {
  it('is deterministic for a seed and varies across seeds', () => {
    const a = planInterview({ ...options, seed: 'one' })
    const b = planInterview({ ...options, seed: 'one' })
    const c = planInterview({ ...options, seed: 'two' })
    assert.deepEqual(a, b)
    assert.notDeepEqual(a.steps.map((step) => step.itemId), c.steps.map((step) => step.itemId))
  })

  it('fills every section, never repeats an item and pins revisions', () => {
    const plan = planInterview({ ...options, seed: 'fill' })
    assert.deepEqual(plan.shortfall, [])
    const ids = plan.steps.map((step) => step.itemId)
    assert.equal(new Set(ids).size, ids.length)
    assert.equal(plan.steps.length, 14)
    assert.ok(plan.steps.every((step) => step.itemRevision >= 1))
  })

  it('respects seniority', () => {
    const { items } = getInterviewContent()
    const plan = planInterview({ ...options, seniority: 'junior', seed: 'junior' })
    assert.ok(plan.steps.every((step) => items.get(step.itemId)!.seniority.includes('junior')))
  })

  it('prefers items the candidate has not seen recently', () => {
    const first = planInterview({ ...options, seed: 'recent' })
    const second = planInterview({ ...options, seed: 'recent', recentItemIds: first.steps.map((step) => step.itemId) })
    const overlap = second.steps.filter((step) => first.steps.some((prior) => prior.itemId === step.itemId))
    assert.ok(overlap.length < first.steps.length / 2)
  })

  it('rejects unsupported options', () => {
    assert.throws(() => planInterview({ ...options, seniority: 'staff', seed: 'x' }), /not offered/)
    assert.throws(() => planInterview({ ...options, blueprintId: 'nope', seed: 'x' }), /Unknown interview/)
  })

  it('lists follow-ups as respondable plan items', () => {
    for (let seed = 0; seed < 30; seed++) {
      const plan = planInterview({ ...options, seed: `f${seed}` })
      const withFollowUp = plan.steps.find((step) => step.followUps.length > 0)
      if (!withFollowUp) continue
      assert.ok(planItemIds(plan).has(withFollowUp.followUps[0]!.itemId))
      return
    }
    assert.fail('no plan contained a follow-up')
  })

  it('seededRandom is stable', () => {
    const random = seededRandom('stable')
    assert.deepEqual([random(), random()], (() => { const again = seededRandom('stable'); return [again(), again()] })())
  })
})

describe('learner-safe interview script (ADR 0002)', () => {
  it('never contains answers, explanations, key points, model answers or hints', () => {
    for (const seed of ['s1', 's2', 's3', 's4']) {
      for (const length of ['short', 'standard', 'long'] as const) {
        const script = buildInterviewScript(planInterview({ ...options, length, seed }))
        const keys = keysDeep(script.steps)
        for (const forbidden of ['answer', 'correctOptionIds', 'explanation', 'keyPoints', 'modelAnswer', 'misconceptions', 'hints', 'authoring']) {
          assert.ok(!keys.has(forbidden), `${forbidden} leaked into the script`)
        }
      }
    }
  })

  it('merges default clarifications and counts hints', () => {
    const script = buildInterviewScript(planInterview({ ...options, seed: 'clarify' }))
    for (const step of script.steps) {
      assert.ok(step.item.clarifications.clarify && step.item.clarifications.example && step.item.clarifications.constraints)
      if (step.item.format === 'coding') assert.ok(step.item.challenge?.checks.length)
    }
  })
})

describe('answer option order (projection)', () => {
  it('shuffles options per plan, deterministically, and never starts an ordering question solved', () => {
    const blueprints = [...getInterviewContent().blueprints.values()]
    let firstIsCorrect = 0
    let total = 0
    for (const blueprint of blueprints) {
      for (let seed = 0; seed < 4; seed++) {
        const { shortfall: _shortfall, ...plan } = planInterview({ blueprintId: blueprint.id, seniority: blueprint.seniority[0]!, length: 'long', mode: 'mock', hints: true, seed: `order-${seed}`, ...(blueprint.customSubjects ? { subjects: [blueprint.customSubjects[0]!] } : {}) })
        const script = buildInterviewScript(plan)
        assert.deepEqual(buildInterviewScript(plan), script, 'same plan, same order')
        for (const step of script.steps) {
          const authored = getInterviewItem(step.item.id)!
          const question = step.item.question as { options?: Array<{ id: string }>; items?: Array<{ id: string }> } | undefined
          const answer = authored.question?.answer as { correctOptionIds?: string[]; orderedItemIds?: string[] } | undefined
          if (question?.options && answer?.correctOptionIds && authored.question!.type !== 'true-false') {
            total++
            if (answer.correctOptionIds.includes(question.options[0]!.id)) firstIsCorrect++
            assert.deepEqual([...question.options.map((option) => option.id)].sort(), [...(authored.question as { options: Array<{ id: string }> }).options.map((option) => option.id)].sort())
          }
          if (question?.items && answer?.orderedItemIds) assert.notDeepEqual(question.items.map((entry) => entry.id), answer.orderedItemIds)
        }
      }
    }
    assert.ok(total > 100)
    assert.ok(firstIsCorrect / total < 0.6, `correct option first in ${firstIsCorrect} of ${total}`)
  })
})
