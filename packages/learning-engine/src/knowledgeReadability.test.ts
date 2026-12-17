import assert from 'node:assert/strict'
import test from 'node:test'
import { KnowledgeLessonSchema } from '@code-trainer/content-schema'
import { runKnowledgeReadabilityGate } from './knowledgeReadability'
import { loadAndValidateCatalog, validateCatalog } from './validate'

function lesson(text: string) {
  return KnowledgeLessonSchema.parse({
    id: 'readability-fixture', revision: 1, status: 'published', title: 'Variables', summary: 'A value has a name.',
    objectives: ['Read a variable.'], difficulty: 'beginner', skills: ['javascript.variables'],
    sections: [{ id: 'main', title: 'Variables', blocks: [{ kind: 'prose', text }] }],
  })
}

test('clear prose needs no warning and has no minimum word count', () => {
  assert.deepEqual(runKnowledgeReadabilityGate([lesson('A variable is a name for a value. Read the value by using its name.')]), [])
})
test('dense writing and filler yield advisory findings only', () => {
  const findings = runKnowledgeReadabilityGate([lesson('Obviously, ' + Array(150).fill('another word').join(' ') + '.')])
  assert.ok(findings.some((f) => f.requirement.includes('long sentence')))
  assert.ok(findings.some((f) => f.requirement.includes('dense paragraph')))
  assert.ok(findings.some((f) => f.requirement.includes('filler')))
  assert.ok(findings.every((f) => f.severity === 'warning' && f.itemId === 'readability-fixture'))
})
test('inline and fenced code are not treated as prose or filler', () => {
  assert.deepEqual(runKnowledgeReadabilityGate([lesson('Call `obviously()` to read the result.\n\n```js\n' + Array(150).fill('obviously()').join(' ') + '\n```')]), [])
})
test('the existing catalog stays structurally valid; expanded lessons are accepted', () => {
  const loaded = loadAndValidateCatalog()
  assert.deepEqual(loaded.errors, [])
  const catalog = structuredClone(loaded.catalog)
  const target = catalog.knowledgeLessons?.find((item) => item.id === 'js-variables')
  assert.ok(target)
  const example = { kind: 'example' as const, title: 'Read a value', code: { language: 'javascript', source: Array(20).fill('console.log(1)').join('\n') }, walkthrough: 'Each line prints the value one.' }
  target.sections = Array.from({ length: 3 }, (_, index) => ({
    id: `part-${index}`, title: `Part ${index + 1}`,
    blocks: [{ kind: 'prose' as const, text: 'A name refers to a value.\n\nRead the name to obtain that value.' }, { ...example }],
  }))
  assert.deepEqual(validateCatalog(catalog), [])
  target.takeaways.push('Hidden teaching content')
  assert.ok(validateCatalog(catalog).some((error) => error.includes('has takeaways')))
  target.takeaways = []
  target.reinforcement.push('nonexistent-question')
  assert.ok(validateCatalog(catalog).some((error) => error.includes('references missing question')))
})

test('long lessons and examples remain advisory, even above the guidance', () => {
  const value = lesson(Array(50).fill('A variable has a name. Read the name to access the value.').join('\n\n'))
  value.sections[0]!.blocks.push({
    kind: 'example', title: 'Long example', code: { language: 'javascript', source: Array(41).fill('console.log(1)').join('\n') },
    walkthrough: 'Every line prints one.',
  })
  const findings = runKnowledgeReadabilityGate([value])
  assert.ok(findings.some((f) => f.requirement.includes('lesson focus')))
  assert.ok(findings.some((f) => f.requirement.includes('long worked example')))
  assert.ok(findings.every((f) => f.severity === 'warning'))
})
