import { describe, expect, it } from 'vitest'
import { diffLines, projectSolutionFiles } from './projectSolution'

describe('projectSolutionFiles', () => {
  it('extracts path-labelled code fences and ignores prose', () => {
    const files = projectSolutionFiles([
      'Worked solution',
      '',
      'Here is the updated calculation.',
      '',
      '```js /js/calc.js',
      'export function total(a) { return a }',
      '```',
    ].join('\n'))

    expect(files).toEqual([
      { path: '/js/calc.js', content: 'export function total(a) { return a }\n' },
    ])
  })

  it('rejects reserved check paths', () => {
    const files = projectSolutionFiles('```js /__checks__/test.js\nconsole.log(1)\n```')
    expect(files).toEqual([])
  })
})

describe('diffLines', () => {
  it('computes added, removed, and unchanged lines', () => {
    expect(diffLines('a\nb\nc', 'a\nd\nc')).toEqual([
      { kind: 'same', text: 'a' },
      { kind: 'remove', text: 'b' },
      { kind: 'add', text: 'd' },
      { kind: 'same', text: 'c' },
    ])
  })
})
