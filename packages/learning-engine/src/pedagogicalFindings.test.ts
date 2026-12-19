import { before, describe, it } from 'node:test'
import assert from 'node:assert/strict'
import type { InterviewProblem } from '@code-trainer/content-schema'
import {
  findingsForCatalog,
  findingsForInterviewCandidate,
} from './pedagogicalFindings'
import { loadAndValidateCatalog } from './validate'
import { resetContentCache } from './queries'
import { scoreInterviewProblem } from './qualityScorer'
import { runPedagogicalGate } from './gatePedagogy'

const mockProblem: InterviewProblem = {
  id: 'test-prob-001',
  revision: 1,
  title: 'Unique Two Sum Solution',
  summary: 'Distinct test problem summary',
  difficulty: 'easy',
  pattern: 'hash-maps',
  progression: 'intro',
  challenge: {
    id: 'test-prob-001-c',
    revision: 1,
    language: 'javascript',
    title: 'Unique Two Sum Solution',
    instruction: 'Find two unique numbers in an array that add up to target.',
    examples: [
      { input: 'nums = [2, 7, 11, 15], target = 9', output: '[0, 1]' },
    ],
    starterCode: 'function twoSum() {}',
    skills: ['javascript.algorithms_hash_maps'],
    references: [
      {
        title: 'Hash Map Lookup (`Map`)',
        summary: 'Stores previously seen values by key so complements can be checked in constant time.',
        relevance: 'Track each visited number and its index while scanning the input array once.',
      },
    ],
    guidance: 'guided',
    checks: [{ type: 'functionExists', name: 'twoSum' }],
    hints: [
      { level: 1, message: 'Understand what target pair you are searching for and how revisiting earlier numbers affects time complexity.' },
      { level: 2, message: 'Use a hash map to remember each element value and its index while scanning left to right.' },
      { level: 3, message: 'Check `seen.has(target - nums[i])` before inserting `nums[i]` into `seen`.' },
      {
        level: 4,
        message: [
          'Checking the complement before recording the current number avoids pairing an index with itself while running in linear time.',
          '',
          '```js',
          'function twoSum(nums, target) { return [0, 1]; }',
          '```',
        ].join('\n'),
      },
    ],
    reward: { xp: 50 },
    requiresRun: false,
    runtime: {
      environment: 'worker',
      timeoutMs: 2000,
      maxOutputBytes: 16384,
      capabilities: { network: false, storage: false, timers: false, dom: false },
    },
    authoring: {
      referenceSolution: 'function twoSum(nums, target) { return [0, 1]; }',
      acceptedSolutions: [{ name: 'standard', source: 'function twoSum(nums, target) { return [0, 1]; }' }],
      rejectedSolutions: [{ name: 'returns null', source: 'function twoSum() { return null; }' }],
    },
  },
}

describe('MR06 shared pedagogical findings', () => {
  let loadedCatalog: ReturnType<typeof loadAndValidateCatalog>

  before(() => {
    resetContentCache()
    loadedCatalog = loadAndValidateCatalog()
  })

  it('catalog gate and findingsForCatalog agree on errors for current curriculum', () => {
    const { catalog, errors } = loadedCatalog
    assert.deepEqual(errors, [])
    const fromFindings = findingsForCatalog(catalog).filter((finding) => finding.severity === 'error')
    const fromGate = runPedagogicalGate(catalog).filter((finding) => finding.severity === 'error')
    assert.equal(fromFindings.length, fromGate.length)
    assert.deepEqual(fromFindings.map((f) => f.requirement).sort(), fromGate.map((f) => f.requirement).sort())
  })

  it('batch scorer and interview candidate findings share hint/progression codes', () => {
    const bad: InterviewProblem = {
      ...mockProblem,
      difficulty: 'hard',
      progression: 'intro',
      challenge: {
        ...mockProblem.challenge,
        hints: [{ level: 1, message: 'Only one hint' }],
      },
    }
    const findings = findingsForInterviewCandidate(bad, [])
    const scored = scoreInterviewProblem(bad, [])
    assert.ok(findings.some((finding) => finding.code === 'hint_quality' && finding.severity === 'error'))
    assert.ok(findings.some((finding) => finding.code === 'progression_mismatch' && finding.severity === 'error'))
    assert.equal(scored.passed, false)
    assert.ok(scored.issues.some((issue) => issue.code === 'hint_quality'))
    assert.ok(scored.issues.some((issue) => issue.code === 'progression_mismatch'))
  })

  it('flags missing interview progression and bare early hint dumps', () => {
    const missingProgression: InterviewProblem = {
      ...mockProblem,
      progression: undefined,
    }
    const bareHint: InterviewProblem = {
      ...mockProblem,
      challenge: {
        ...mockProblem.challenge,
        hints: [
          { level: 1, message: 'return nums.filter(Boolean)' },
          { level: 2, message: 'Approach: filter then map carefully.' },
          { level: 3, message: 'Implement: build the result array.' },
          { level: 4, message: 'return function solution()' },
        ],
      },
    }
    const missing = findingsForInterviewCandidate(missingProgression, [])
    const bare = findingsForInterviewCandidate(bareHint, [])
    assert.ok(missing.some((finding) => finding.code === 'missing_progression' && finding.severity === 'error'))
    assert.ok(bare.some((finding) => finding.code === 'teaching_hint_shape' && finding.severity === 'error'))
  })

  it('flags single-milestone projects as thin_project errors', () => {
    const { catalog, errors } = loadedCatalog
    assert.deepEqual(errors, [])
    const withThin = {
      ...catalog,
      projects: [
        ...catalog.projects,
        {
          id: 'js-project-thin-test',
          revision: 1,
          category: 'javascript.fundamentals',
          title: 'Thin Test Project',
          description: 'Single milestone stub',
          skills: ['javascript.functions'],
          milestones: [catalog.projects[0]!.milestones[0]!],
        },
      ],
    }
    const findings = findingsForCatalog(withThin)
    assert.ok(findings.some((finding) => finding.code === 'thin_project' && finding.itemId === 'js-project-thin-test'))
  })

  it('requires typeCheck on TypeScript challenges and only there', () => {
    const { catalog } = loadedCatalog
    const firstSection = catalog.sections[0]!
    const firstLesson = firstSection.lessons[0]!
    const firstChallenge = firstLesson.challenges[0]!
    const typeCheck = { type: 'typeCheck' as const }
    const mixed = {
      ...catalog,
      sections: [
        {
          ...firstSection,
          lessons: [
            {
              ...firstLesson,
              challenges: [
                { ...firstChallenge, id: 'ts-without-typecheck', language: 'typescript' as const },
                { ...firstChallenge, id: 'js-with-typecheck', checks: [...firstChallenge.checks, typeCheck] },
                { ...firstChallenge, id: 'ts-with-typecheck', language: 'typescript' as const, checks: [...firstChallenge.checks, typeCheck] },
              ],
            },
          ],
        },
        ...catalog.sections.slice(1),
      ],
    }
    const flagged = findingsForCatalog(mixed).filter((finding) => finding.code === 'language_checks').map((finding) => finding.itemId)
    assert.deepEqual(flagged.sort(), ['js-with-typecheck', 'ts-without-typecheck'])
  })

  it('flags React challenges set up incorrectly as react_runtime errors', () => {
    const { catalog, errors } = loadedCatalog
    assert.deepEqual(errors, [])
    const firstSection = catalog.sections[0]!
    const firstLesson = firstSection.lessons[0]!
    const firstChallenge = firstLesson.challenges[0]!
    const typeCheck = { type: 'typeCheck' as const }
    const renders = { type: 'renders' as const, component: 'App', expect: [{ hasText: { text: 'Hi', equals: 'Hi' } }] }
    const reactRuntime = { ...firstChallenge.runtime, environment: 'dom' as const, capabilities: { ...firstChallenge.runtime.capabilities, timers: true, dom: true }, libraries: ['react' as const] }
    const mixed = {
      ...catalog,
      sections: [
        {
          ...firstSection,
          lessons: [
            {
              ...firstLesson,
              challenges: [
                { ...firstChallenge, id: 'react-ok', language: 'typescript' as const, runtime: reactRuntime, checks: [typeCheck, renders] },
                { ...firstChallenge, id: 'react-in-javascript', runtime: reactRuntime, checks: [renders] },
                { ...firstChallenge, id: 'react-without-timers', language: 'typescript' as const, runtime: { ...reactRuntime, capabilities: { ...reactRuntime.capabilities, timers: false } }, checks: [typeCheck, renders] },
                { ...firstChallenge, id: 'renders-without-react', checks: [...firstChallenge.checks, renders] },
              ],
            },
          ],
        },
        ...catalog.sections.slice(1),
      ],
    }
    const flagged = findingsForCatalog(mixed as never).filter((finding) => finding.code === 'react_runtime').map((finding) => finding.itemId)
    assert.deepEqual(flagged.sort(), ['react-in-javascript', 'react-without-timers', 'renders-without-react'])
  })

  it('flags Learn challenges without references or relevance as missing_references errors', () => {
    const { catalog, errors } = loadedCatalog
    assert.deepEqual(errors, [])
    const firstSection = catalog.sections[0]!
    const firstLesson = firstSection.lessons[0]!
    const firstChallenge = firstLesson.challenges[0]!
    const withoutRefs = {
      ...catalog,
      sections: [
        {
          ...firstSection,
          lessons: [
            {
              ...firstLesson,
              challenges: [
                { ...firstChallenge, id: 'js-missing-refs-test', references: undefined },
                {
                  ...firstChallenge,
                  id: 'js-missing-relevance-test',
                  references: [{ title: 'Variables', summary: 'Store values.', relevance: '   ' }],
                },
              ],
            },
          ],
        },
        ...catalog.sections.slice(1),
      ],
    }
    const findings = findingsForCatalog(withoutRefs)
    assert.ok(findings.some((finding) => finding.code === 'missing_references' && finding.itemId === 'js-missing-refs-test'))
    assert.ok(findings.some((finding) => finding.code === 'missing_references' && finding.itemId === 'js-missing-relevance-test'))
  })

  it('flags Learn challenges with short early hints, bare code dumps, or explanation-free level 4 hints', () => {
    const { catalog, errors } = loadedCatalog
    assert.deepEqual(errors, [])
    const firstSection = catalog.sections[0]!
    const firstLesson = firstSection.lessons[0]!
    const firstChallenge = firstLesson.challenges[0]!
    const weakHintsCatalog = {
      ...catalog,
      sections: [
        {
          ...firstSection,
          lessons: [
            {
              ...firstLesson,
              challenges: [
                {
                  ...firstChallenge,
                  id: 'js-weak-hints-test',
                  hints: [
                    { level: 1 as const, message: 'Understand: const x = 1' },
                    { level: 2 as const, message: 'Too short.' },
                    { level: 3 as const, message: 'Write a variable declaration using const score = ___.' },
                    { level: 4 as const, message: 'This function explains if the input is valid for all cases without code.' },
                  ],
                },
              ],
            },
          ],
        },
        ...catalog.sections.slice(1),
      ],
    }
    const findings = findingsForCatalog(weakHintsCatalog).filter((finding) => finding.itemId === 'js-weak-hints-test')
    const shapeFindings = findings.filter((finding) => finding.code === 'teaching_hint_shape')
    assert.equal(shapeFindings.length, 1)
    assert.equal(shapeFindings[0]?.severity, 'error')
    assert.ok(findings.some((finding) => finding.code === 'hint_quality' && finding.severity === 'error' && finding.detail?.includes('level 2')))
    assert.ok(findings.some((finding) => finding.code === 'hint_quality' && finding.severity === 'error' && finding.detail?.includes('level 4 missing code')))
  })

  it('allows wrapped prose lines starting with JS keyword prefixes and flags verbatim reference leaks', () => {
    const { catalog, errors } = loadedCatalog
    assert.deepEqual(errors, [])
    const firstSection = catalog.sections[0]!
    const firstLesson = firstSection.lessons[0]!
    const firstChallenge = firstLesson.challenges[0]!
    const probeCatalog = {
      ...catalog,
      sections: [
        {
          ...firstSection,
          lessons: [
            {
              ...firstLesson,
              challenges: [
                {
                  ...firstChallenge,
                  id: 'js-wrapped-prose-test',
                  references: [
                    {
                      title: 'Clean Concept',
                      summary: 'Explains how to sum arrays.',
                      relevance: `Quote full answer: ${firstChallenge.authoring.referenceSolution}`,
                    },
                  ],
                  hints: [
                    { level: 1 as const, message: 'Variables store values in memory so your function can read them later in the program.' },
                    { level: 2 as const, message: 'Compare values cleanly so that\nreturning the result handles all edge cases reliably.' },
                    { level: 3 as const, message: 'Write a function returning `a + b` for both parameters.' },
                    {
                      level: 4 as const,
                      message: 'Calling `double(n)` computes `n * 2` before\nreturning the final result cleanly.\n\n```js\nfunction f(n) { return n * 2; }\n```',
                    },
                  ],
                },
              ],
            },
          ],
        },
        ...catalog.sections.slice(1),
      ],
    }
    const findings = findingsForCatalog(probeCatalog).filter((finding) => finding.itemId === 'js-wrapped-prose-test')
    assert.equal(findings.some((finding) => finding.code === 'hint_quality' || finding.code === 'teaching_hint_shape'), false)
    assert.ok(findings.some((finding) => finding.code === 'hint_leak' && finding.severity === 'error'))
  })

  it('flags Learn challenges missing examples, duplicating Examples: in instruction, or leaking referenceSolution in examples', () => {
    const { catalog, errors } = loadedCatalog
    assert.deepEqual(errors, [])
    const firstSection = catalog.sections[0]!
    const firstLesson = firstSection.lessons[0]!
    const firstChallenge = firstLesson.challenges[0]!
    const badExamplesCatalog = {
      ...catalog,
      sections: [
        {
          ...firstSection,
          lessons: [
            {
              ...firstLesson,
              challenges: [
                { ...firstChallenge, id: 'js-missing-examples-test', examples: undefined },
                {
                  ...firstChallenge,
                  id: 'js-dup-examples-test',
                  instruction: `${firstChallenge.instruction}\n\nExamples:\n- hello -> world`,
                },
                {
                  ...firstChallenge,
                  id: 'js-leak-examples-test',
                  examples: [
                    {
                      output: 'ok',
                      explanation: `Use ${firstChallenge.authoring.referenceSolution} directly.`,
                    },
                  ],
                },
              ],
            },
          ],
        },
        ...catalog.sections.slice(1),
      ],
    }
    const findings = findingsForCatalog(badExamplesCatalog)
    assert.ok(findings.some((f) => f.code === 'missing_examples' && f.itemId === 'js-missing-examples-test'))
    assert.ok(findings.some((f) => f.code === 'duplicate_examples_in_instruction' && f.itemId === 'js-dup-examples-test'))
    assert.ok(findings.some((f) => f.code === 'hint_leak' && f.itemId === 'js-leak-examples-test'))
  })
})
