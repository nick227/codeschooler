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
  inScope,
  followUpProblems,
  missingTechnologyTags,
  promptTokens,
  similarity,
  DUPLICATE_PROMPT_SIMILARITY,
  toPublicInterviewItem,
  factualProblems,
  FACTUAL_MAX_WORDS,
  coachingProblems,
} from './index'

const options = { blueprintId: 'interview-frontend-javascript', seniority: 'mid', length: 'standard', mode: 'mock', hints: true } as const

function keysDeep(value: unknown, path = '', keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((entry, index) => keysDeep(entry, `${path}[${index}]`, keys))
  else if (value && typeof value === 'object') {
    for (const [key, entry] of Object.entries(value)) {
      const nextPath = path ? `${path}.${key}` : key
      if (!/(^|\.)item\.challenge\.examples\[\d+\]\.explanation$/.test(nextPath)) {
        keys.add(key)
      }
      keysDeep(entry, nextPath, keys)
    }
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
  it('marks JavaScript and TypeScript (compiled to JavaScript, docs/39) as executable', () => {
    const { taxonomy } = getInterviewContent()
    assert.deepEqual(taxonomy.languages.filter((language) => language.executable).map((language) => language.id), ['javascript', 'typescript'])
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
        for (const forbidden of ['answer', 'correctOptionIds', 'explanation', 'keyPoints', 'modelAnswer', 'misconceptions', 'hints', 'authoring', 'references', 'factual', 'accepted', 'incorrect', 'coaching', 'purpose', 'recommendations']) {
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

describe('interview relevance', () => {
  const { items, blueprints } = getInterviewContent()
  const LENGTHS = ['short', 'standard', 'long'] as const
  const SEEDS = Array.from({ length: 12 }, (_, index) => `relevance-${index}`)
  const item = (id: string) => items.get(id)!

  it('untagged items fit every scope; tagged items need a shared tag', () => {
    const scope = { languages: ['javascript'], technologies: ['react'] }
    assert.equal(inScope({ languages: [], technologies: [] }, scope), true)
    assert.equal(inScope({ languages: ['javascript'], technologies: [] }, scope), true)
    assert.equal(inScope({ languages: ['java'], technologies: [] }, scope), false)
    assert.equal(inScope({ languages: ['typescript'], technologies: ['angular'] }, { languages: ['typescript'], technologies: [] }), false)
    assert.equal(inScope({ languages: [], technologies: ['docker'] }, { languages: [], technologies: [] }), false)
  })

  it('never plans an item outside the interview scope, a retired item, or the wrong seniority', () => {
    for (const blueprint of blueprints) {
      const subjectSets = blueprint.customSubjects ? [...blueprint.customSubjects.map((subject) => [subject]), blueprint.customSubjects.slice(0, 3)] : [undefined]
      for (const seniority of blueprint.seniority) for (const length of LENGTHS) for (const subjects of subjectSets) for (const seed of SEEDS) {
        const plan = planInterview({ blueprintId: blueprint.id, seniority, length, mode: 'mock', hints: true, seed, ...(subjects ? { subjects } : {}) })
        const where = `${blueprint.id} ${seniority}/${length}/${subjects?.join('+') ?? '-'}/${seed}`
        assert.deepEqual(plan.shortfall, [], where)
        for (const step of plan.steps) {
          for (const id of [step.itemId, ...step.followUps.map((followUp) => followUp.itemId)]) {
            const planned = item(id)
            assert.ok(inScope(planned, blueprint.scope), `${where}: ${id} [${planned.languages}/${planned.technologies}] is outside ${JSON.stringify(blueprint.scope)}`)
            assert.ok(!planned.retired, `${where}: ${id} is retired`)
            assert.ok(planned.seniority.includes(seniority), `${where}: ${id} is not tagged ${seniority}`)
            if (subjects) assert.ok(planned.subjects.some((subject) => subjects.includes(subject)), `${where}: ${id} [${planned.subjects}] is not a chosen subject`)
          }
        }
      }
    }
  })

  it('keeps language and technology interviews to their own language and technology', () => {
    const only = (blueprintId: string, check: (planned: ReturnType<typeof item>) => boolean) => {
      const blueprint = blueprints.find((entry) => entry.id === blueprintId)!
      for (const seniority of blueprint.seniority) for (const seed of SEEDS) {
        const plan = planInterview({ blueprintId, seniority, length: 'long', mode: 'mock', hints: true, seed })
        for (const id of planItemIds(plan)) assert.ok(check(item(id)), `${blueprintId}: ${id} [${item(id).languages}/${item(id).technologies}]`)
      }
    }
    only('interview-language-java', (planned) => planned.languages.includes('java'))
    only('interview-language-python', (planned) => planned.languages.includes('python'))
    only('interview-language-typescript', (planned) => planned.languages.includes('typescript') && !planned.technologies.includes('angular'))
    only('interview-frontend-javascript', (planned) => !planned.technologies.length && planned.languages.every((language) => language === 'javascript'))
    only('interview-javascript-fundamentals', (planned) => !planned.technologies.length && planned.languages.every((language) => language === 'javascript'))
    only('interview-system-design-foundations', (planned) => !planned.languages.length && !planned.technologies.length)
    only('interview-cloud-devops', (planned) => planned.technologies.some((technology) => technology === 'docker' || technology === 'aws'))
    only('interview-technology-react', (planned) => !planned.technologies.some((technology) => technology !== 'react'))
  })

  it('every follow-up fits wherever its parent can be asked', () => {
    for (const parent of items.values()) for (const followUp of parent.followUps) {
      assert.deepEqual(followUpProblems(parent, item(followUp.itemId)), [], `${parent.id} → ${followUp.itemId}`)
    }
  })

  it('reports incompatible follow-ups, untagged framework code and repeated prompts', () => {
    const parent = item('iq-fe-event-loop-order')
    const child = { ...item('iq-fe-event-loop-await'), subjects: ['dom'], languages: ['python'], seniority: ['senior' as const] }
    const problems = followUpProblems(parent, child).join(' | ')
    assert.match(problems, /subjects async/)
    assert.match(problems, /seniority mid/)
    assert.match(problems, /languages \[python\]/)
    assert.deepEqual(missingTechnologyTags({ technologies: [], interviewer: 'Why?', code: { language: 'javascript', source: "app.get('/x', handler)" } }), ['nodejs'])
    assert.deepEqual(missingTechnologyTags({ technologies: [], interviewer: 'Why?', code: { language: 'javascript', source: 'const [n, setN] = useState(0)' } }), ['react'])
    assert.deepEqual(missingTechnologyTags({ technologies: ['react'], interviewer: 'Why?', code: { language: 'javascript', source: 'useEffect(() => {}, [])' } }), [])
    const a = promptTokens({ interviewer: 'Which HTTP method is a safe read?' })
    assert.ok(similarity(a, promptTokens({ interviewer: 'Which HTTP method is a safe read here?' })) >= DUPLICATE_PROMPT_SIMILARITY)
    assert.ok(similarity(a, promptTokens({ interviewer: 'How do you scale a Node API?' })) < DUPLICATE_PROMPT_SIMILARITY)
  })

  it('keeps retired items resolvable so saved interviews still open', () => {
    for (const id of ['knowledge:collections-concept-index-001', 'knowledge:functions-concept-noreturn-002', 'knowledge:http-method-intent-002', 'knowledge:loops-concept-sum-001', 'knowledge:objects-dot-003']) {
      assert.ok(items.get(id)?.retired, id)
      assert.ok(toPublicInterviewItem(item(id)).question, id)
    }
  })
})

describe('factual questions (docs/27 §3.2)', () => {
  const factualItems = [...getInterviewContent().items.values()].filter((item) => item.format === 'factual')

  it('ships bounded, unambiguous factual items', () => {
    assert.ok(factualItems.length >= 20, `only ${factualItems.length} factual items`)
    for (const item of factualItems) {
      assert.deepEqual(factualProblems(item.factual!), [], item.id)
      assert.ok(item.explanation, `${item.id} needs an explanation`)
    }
  })

  it('reports duplicate, overlapping and unbounded answers', () => {
    const match = { case: 'insensitive' as const, articles: true, wrappers: [], numeric: false }
    assert.match(factualProblems({ accepted: ['HAVING', 'having'], incorrect: [], match }).join(), /same after normalization/)
    assert.match(factualProblems({ accepted: ['the test', 'test'], incorrect: [], match }).join(), /same after normalization/)
    assert.match(factualProblems({ accepted: ['201'], incorrect: [{ value: '201' }], match }).join(), /both accepted and incorrect/)
    assert.match(factualProblems({ accepted: ['one two three four five six seven'], incorrect: [], match }).join(), new RegExp(`longer than ${FACTUAL_MAX_WORDS} words`))
  })

  it('plans factual items in concept sections, never in code review', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 40; i++) {
      const plan = planInterview({ ...options, length: 'long', seniority: 'junior', seed: `factual-${i}` })
      for (const step of plan.steps) {
        const item = getInterviewItem(step.itemId)!
        if (item.format === 'factual') {
          seen.add(item.id)
          assert.notEqual(step.sectionId, 'code-review')
          assert.ok(item.languages.every((language) => language === 'javascript'), item.id)
        }
      }
    }
    assert.ok(seen.size > 0, 'no factual items were planned for a junior frontend interview')
  })
})

describe('authored coaching (docs/27 §4)', () => {
  it('every live discussion question has coaching and unique criterion ids', () => {
    const discussion = [...getInterviewContent().items.values()].filter((item) => !item.retired && (item.format === 'short-response' || item.format === 'design'))
    assert.ok(discussion.length >= 40)
    for (const item of discussion) assert.deepEqual(coachingProblems(item), [], item.id)
  })

  it('reports missing coaching, missing ids and duplicate ids', () => {
    const base = { format: 'short-response' as const, retired: false, keyPoints: [{ id: 'a', point: 'A', terms: [] }, { point: 'B', terms: [] }] }
    assert.deepEqual(coachingProblems(base), ['no coaching', 'every key point needs an id'])
    const coaching = { purpose: 'p', recommendations: ['r'], concepts: [], mistakes: [], followUpQuestions: [], examples: [] }
    assert.deepEqual(coachingProblems({ ...base, coaching, keyPoints: [{ id: 'a', point: 'A', terms: [] }, { id: 'a', point: 'B', terms: [] }] }), ['duplicate key point id a'])
    assert.deepEqual(coachingProblems({ ...base, retired: true }), [])
  })

  it('offers a behavioral collection that opens with an introduction', () => {
    const plan = planInterview({ blueprintId: 'interview-behavioral-professional', seniority: 'junior', length: 'standard', mode: 'mock', hints: true, seed: 'beh' })
    const first = getInterviewItem(plan.steps[0]!.itemId)!
    assert.deepEqual(first.subjects, ['introductions'])
    assert.ok(plan.steps.every((step) => getInterviewItem(step.itemId)!.format === 'short-response'))
  })
})
