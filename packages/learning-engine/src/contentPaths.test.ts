import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'fs'
import { join } from 'path'
import { CONTENT_ROOT, NON_RUNTIME_CONTENT_TOP_LEVEL, RUNTIME_CONTENT_GLOBS } from './contentPaths'

describe('content path policy', () => {
  it('documents drafts and templates as non-runtime', () => {
    assert.ok(NON_RUNTIME_CONTENT_TOP_LEVEL.includes('drafts'))
    assert.ok(NON_RUNTIME_CONTENT_TOP_LEVEL.includes('_templates'))
  })

  it('keeps runtime globs outside drafts/', () => {
    for (const glob of RUNTIME_CONTENT_GLOBS) {
      assert.equal(glob.startsWith('drafts'), false, `${glob} must not be under drafts/`)
      assert.equal(glob.startsWith('_templates'), false, `${glob} must not be under _templates/`)
    }
  })

  it('loader only opens the allowlisted relative directories', () => {
    const loaderSource = readFileSync(join(__dirname, 'loader.ts'), 'utf8')
    assert.ok(loaderSource.includes("listYamlFiles('javascript/learn/tracks')"))
    assert.ok(loaderSource.includes("listYamlFiles('javascript/projects')"))
    assert.ok(loaderSource.includes("listYamlFiles('javascript/interview')"))
    assert.ok(loaderSource.includes("javascript/learn/leetcode"))
    assert.ok(loaderSource.includes("listYamlFiles('knowledge/javascript')"))
    assert.equal(loaderSource.includes("listYamlFiles('drafts"), false)
    assert.ok(CONTENT_ROOT.endsWith('content'))
  })
})
