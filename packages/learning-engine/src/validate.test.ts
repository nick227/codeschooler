import assert from 'node:assert/strict'
import test from 'node:test'
import { loadAllInterviewProblems, loadAllProjects, loadAllQuizSets, loadAllSections, loadAllTracks, loadCategories, loadSkills } from './loader'
import { validateCatalog } from './validate'
import { getQuestionPrivate, getQuizSetPublic, listModeItems, resetContentCache } from './queries'

function catalog() {
  return structuredClone({
    skills: loadSkills(),
    categories: loadCategories(),
    tracks: loadAllTracks(),
    sections: loadAllSections(),
    projects: loadAllProjects(),
    interviewProblems: loadAllInterviewProblems(),
    quizSets: loadAllQuizSets(),
  })
}

test('current authored curriculum satisfies cross-document validation', () => {
  assert.deepEqual(validateCatalog(catalog()), [])
})

test('publishes learn/projects/knowledge without leaking quiz answers', () => {
  resetContentCache()
  for (const mode of ['learn', 'projects', 'knowledge'] as const) {
    assert(listModeItems(mode).items.length > 0)
  }
  // Interview coding catalog cleared for mock-interview V2; mode still publishes.
  assert.equal(listModeItems('interview').items.length, 0)
  const publicQuiz = getQuizSetPublic('variables-concept-check')
  assert(publicQuiz)
  assert.equal('answer' in publicQuiz.questions[0]!, false)
  const privateQuestion = getQuestionPrivate('variables-concept-value-001')
  assert(privateQuestion)
  assert.equal('answer' in privateQuestion.question, true)
})

test('projects and knowledge catalog topics use authored category', () => {
  resetContentCache()
  const tip = listModeItems('projects').items.find((item) => item.id === 'js-project-tip-calculator')
  assert.equal(tip?.topic, 'javascript.fundamentals')
  // The variables checkpoint is taught by a module now, so the module carries the topic.
  const knowledge = listModeItems('knowledge').items
  assert.equal(knowledge.find((item) => item.id === 'js-variables')?.topic, 'javascript.fundamentals')
  assert.equal(knowledge.some((item) => item.id === 'variables-concept-check'), false)
  const leetcode = loadAllSections().find((section) => section.id === 'leetcode-challenges')
  const matrix = leetcode?.lessons.flatMap((lesson) => lesson.challenges).find((challenge) => challenge.id === 'js-interview-01-matrix-001')
  assert(matrix)
  assert.equal(matrix.tags?.includes('pattern:bfs'), true)
})

test('reports duplicate ids and unresolved skill references', () => {
  const content = catalog()
  const firstSkill = content.skills[0]
  const firstChallenge = content.sections[0]?.lessons[0]?.challenges[0]
  assert(firstSkill)
  assert(firstChallenge)
  content.skills.push(structuredClone(firstSkill))
  firstChallenge.skills.push('javascript.missing')

  const errors = validateCatalog(content)
  assert(errors.includes('Duplicate skill id "javascript.output"'))
  assert(errors.some((error) => error.includes('references missing skill "javascript.missing"')))
})

test('reports prerequisite cycles and unordered hint ladders', () => {
  const content = catalog()
  const firstSkill = content.skills[0]
  const secondSkill = content.skills[1]
  const firstChallenge = content.sections[0]?.lessons[0]?.challenges[0]
  assert(firstSkill)
  assert(secondSkill)
  assert(firstChallenge)
  firstSkill.prerequisites = [secondSkill.id]
  secondSkill.prerequisites = [firstSkill.id]
  firstChallenge.hints.reverse()
  firstChallenge.authoring.rejectedSolutions[0]!.source = firstChallenge.authoring.referenceSolution

  const errors = validateCatalog(content)
  assert(errors.some((error) => error.startsWith('Skill prerequisite cycle:')))
  assert(errors.some((error) => error.includes('hints must have unique ascending levels')))
  assert(errors.some((error) => error.includes('is both accepted and rejected')))
})

test('keeps guided, transfer, and concept-check skills aligned', () => {
  const content = catalog()
  const transfer = content.sections
    .flatMap((section) => section.lessons)
    .flatMap((lesson) => lesson.challenges)
    .find((challenge) => challenge.evidence?.role === 'transfer')
  assert(transfer)
  transfer.skills.push('javascript.output')

  const errors = validateCatalog(content)
  assert(errors.some((error) => error.includes('must measure the same canonical skills')))
})
