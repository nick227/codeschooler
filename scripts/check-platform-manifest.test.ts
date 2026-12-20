import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { load as parseYaml } from 'js-yaml'
import { checkManifest, diffSets } from './check-platform-manifest'

describe('platform manifest drift check', () => {
  it('passes for the committed manifest', () => {
    const manifest = parseYaml(readFileSync(resolve(__dirname, '../architecture/platform.yaml'), 'utf8'))
    assert.deepEqual(checkManifest(manifest as never), [])
  })

  it('reports names missing from either side', () => {
    const errors = diffSets('evaluators', ['a', 'stale'], ['a', 'new'])
    assert.equal(errors.length, 2)
    assert.ok(errors.some((e) => e.includes('"new"') && e.includes('missing from')))
    assert.ok(errors.some((e) => e.includes('"stale"') && e.includes('not in code')))
  })

  it('reports an empty manifest as drift', () => {
    assert.ok(checkManifest({}).length > 0)
  })
})
