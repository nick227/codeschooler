import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { QuizSet } from '@code-trainer/content-schema'
import { QuestionSchema } from '@code-trainer/content-schema'
import { runInlineCodeGate } from './inlineCodeFindings'
import { loadAndValidateCatalog, type ContentCatalog } from './validate'
import { getQuizSetPublic } from './queries'
import { getInterviewItem, toPublicInterviewItem } from './interview'
import { cumulativeSolutionFiles } from './projectApplications'

const { catalog } = loadAndValidateCatalog()

function quizWith(question: Record<string, unknown>): ContentCatalog {
  const quiz = {
    id: 'inline-code-fixture', revision: 1, category: 'javascript', title: 'Fixture', description: 'Fixture', mode: 'practice', purpose: 'knowledge',
    questions: [QuestionSchema.parse({ id: 'fixture-001', revision: 1, skills: ['javascript.functions'], type: 'predict-output', options: [{ id: 'a', label: '5' }, { id: 'b', label: '23' }], answer: { correctOptionIds: ['a'], explanation: 'It adds.' }, ...question })],
  } as QuizSet
  return { ...catalog, sections: [], projects: [], interviewProblems: [], quizSets: [quiz] }
}

const errorsFor = (fixture: ContentCatalog) => runInlineCodeGate(fixture).filter((finding) => finding.severity === 'error' && finding.itemId === 'fixture-001')

describe('code presentation gate', () => {
  it('passes the current Knowledge and Interview content', () => {
    const errors = runInlineCodeGate(catalog).filter((finding) => finding.severity === 'error')
    assert.deepEqual(errors, [])
  })

  it('rejects a program written inline in a Knowledge prompt and says where it belongs', () => {
    const [finding, ...rest] = errorsFor(quizWith({ prompt: 'What does this print? `function add(a, b) { return a + b; } console.log(add(2, 3));`' }))
    assert.equal(rest.length, 0)
    assert.match(finding!.action, /code field/)
    assert.match(finding!.detail!, /prompt: inline program/)
  })

  it('rejects a fenced block in a prompt, which is captioned and spoken', () => {
    assert.equal(errorsFor(quizWith({ prompt: 'What does this print?\n```js\nconsole.log(1)\n```' })).length, 1)
  })

  it('rejects a bare program as an answer option', () => {
    const errors = errorsFor(quizWith({ prompt: 'Which is right?', options: [{ id: 'a', label: 'let timer; return (...args) => { clearTimeout(timer); timer = setTimeout(fn, ms) }' }, { id: 'b', label: 'Neither' }] }))
    assert.equal(errors.length, 1)
    assert.match(errors[0]!.detail!, /bare program/)
  })

  it('accepts short inline expressions, code fields and fenced options', () => {
    assert.deepEqual(errorsFor(quizWith({ prompt: 'What does `console.log(7 >= 7)` print? Is `{ ok: false, error }` an object?' })), [])
    assert.deepEqual(errorsFor(quizWith({ prompt: 'What does this print?', code: { language: 'javascript', source: 'function add(a, b) {\n  return a + b;\n}\nconsole.log(add(2, 3));' } })), [])
    assert.deepEqual(errorsFor(quizWith({ prompt: 'Which is right?', options: [{ id: 'a', label: '```js\nlet timer\nreturn () => {\n  clearTimeout(timer)\n}\n```' }, { id: 'b', label: 'Neither' }] })), [])
  })

  it('fails a program written inline in a Projects hint or a Learn hint', () => {
    const program = '`const a = items.length; const b = a * 2; return b;`'
    const project = catalog.projects[0]!
    const milestone = project.milestones[0]!
    const brokenMilestone = { ...milestone, challenge: { ...milestone.challenge, hints: [...milestone.challenge.hints, { level: 2 as const, message: `Implement: ${program}` }] } }
    const projectFindings = runInlineCodeGate({ ...catalog, quizSets: [], sections: [], interviewProblems: [], projects: [{ ...project, milestones: [brokenMilestone] }] })
    assert.deepEqual(projectFindings.filter((finding) => finding.itemId === milestone.challenge.id).map((finding) => finding.severity), ['error'])

    const section = catalog.sections.find((entry) => entry.lessons.some((lesson) => lesson.challenges.length > 0))!
    const lesson = section.lessons.find((entry) => entry.challenges.length > 0)!
    const challenge = lesson.challenges[0]!
    const brokenChallenge = {
      ...challenge,
      hints: [...challenge.hints, { level: 2 as const, message: `Approach: ${program}` }],
    }
    const learn = runInlineCodeGate({ ...catalog, quizSets: [], projects: [], interviewProblems: [], sections: [{ ...section, lessons: [{ ...lesson, challenges: [brokenChallenge] }] }] })
      .filter((finding) => finding.itemId === challenge.id)
    assert.deepEqual(learn.map((finding) => finding.severity), ['error'])
  })
})

describe('Knowledge code in Interview', () => {
  it('shows the Knowledge code field on the public quiz and keeps the prompt conversational', () => {
    const question = getQuizSetPublic('functions-scope-check')!.questions.find((entry) => entry.id === 'functions-return-001')!
    assert.equal(question.prompt, 'What does this print?')
    assert.equal(question.code?.language, 'javascript')
    assert.match(question.code!.source, /^function add\(a, b\) \{\n {2}return a \+ b;\n\}/)
  })

  it('carries the code onto the interview item, not into the interviewer line or the question', () => {
    const item = getInterviewItem('knowledge:functions-return-001')!
    assert.equal(item.interviewer, 'What does this print?')
    assert.equal(item.code?.source, getQuizSetPublic('functions-scope-check')!.questions[0]!.code?.source)
    assert.equal('code' in item.question!, false)
    const projected = toPublicInterviewItem(item)
    assert.deepEqual(projected.code, item.code)
    assert.equal('code' in (projected.question as object), false)
  })
})

describe('Projects hints and worked solutions', () => {
  it('show every solution file as a fenced block labelled with its path, content unchanged', () => {
    for (const project of catalog.projects) {
      project.milestones.forEach((milestone, index) => {
        const level4 = milestone.challenge.hints.find((hint) => hint.level === 4)
        if (!level4) return
        const fences = [...level4.message.matchAll(/```(\w+) (\S+)\n([\s\S]*?)\n```/g)].map((match) => ({ path: match[2]!, content: match[3]! }))
        assert.ok(fences.length > 0, `${milestone.challenge.id} worked solution has no code blocks`)
        const files = new Map(cumulativeSolutionFiles(project, index).map((file) => [file.path, file.content.trimEnd()]))
        for (const fence of fences) assert.equal(fence.content, files.get(fence.path), `${milestone.challenge.id} ${fence.path}`)
      })
    }
  })
})
