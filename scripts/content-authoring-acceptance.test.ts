import assert from 'node:assert/strict'
import { spawnSync } from 'child_process'
import { existsSync, rmSync, unlinkSync } from 'fs'
import { join, resolve } from 'path'
import test from 'node:test'
import { load as parseYaml } from 'js-yaml'
import { readFileSync } from 'fs'
import {
  InterviewProblemSchema,
  ProjectSchema,
  QuizSetSchema,
  SectionSchema,
} from '@code-trainer/content-schema'
import { prepareApplicationProjectRaw, validateApplicationProject } from '@code-trainer/learning-engine'

const ROOT = resolve(__dirname, '..')

function runNew(args: string[]) {
  const result = spawnSync('pnpm', ['content:new', ...args, '--force'], {
    cwd: ROOT,
    encoding: 'utf8',
  })
  assert.equal(result.status, 0, result.stderr || result.stdout)
}

function readYaml(path: string): unknown {
  return parseYaml(readFileSync(path, 'utf8'))
}

test('content:new scaffolds parse for all four pillars', () => {
  const learnPath = join(ROOT, 'content/javascript/learn/sections/zz-e2e-learn.yaml')
  const projectPath = join(ROOT, 'content/javascript/projects/zz-e2e-project.yaml')
  const interviewPath = join(ROOT, 'content/javascript/learn/leetcode/zz-e2e-interview.yaml')
  const knowledgePath = join(ROOT, 'content/knowledge/javascript/zz-e2e-knowledge.yaml')

  try {
    runNew(['learn', '--archetype', 'implementation', '--id', 'zz-e2e-lesson', '--module', 'zz-e2e-learn', '--title', 'E2E Learn'])
    runNew(['projects', '--archetype', 'greenfield', '--id', 'zz-e2e-project', '--module', 'javascript.fundamentals', '--title', 'E2E Project'])
    runNew(['interview', '--archetype', 'coding-problem', '--id', 'zz-e2e-interview', '--module', 'hash-map', '--title', 'E2E Interview'])
    runNew(['knowledge', '--archetype', 'concept-assessment', '--id', 'zz-e2e-knowledge', '--module', 'javascript.fundamentals', '--title', 'E2E Knowledge'])

    SectionSchema.parse(readYaml(learnPath))
    // Projects scaffold as a complete multi-file application that already
    // passes structural validation (tree, overlays, checks, hint ladder).
    const project = ProjectSchema.parse(prepareApplicationProjectRaw(readYaml(projectPath)))
    assert.equal(project.application?.kind, 'application')
    assert.deepEqual(validateApplicationProject(project), [])
    InterviewProblemSchema.parse(readYaml(interviewPath))
    QuizSetSchema.parse(readYaml(knowledgePath))
  } finally {
    for (const path of [learnPath, projectPath, interviewPath, knowledgePath]) {
      if (existsSync(path)) unlinkSync(path)
    }
    rmSync(join(ROOT, 'content/javascript/projects/trees/zz-e2e-project'), { recursive: true, force: true })
  }
})
