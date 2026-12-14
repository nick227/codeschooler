import { describe, expect, it } from 'vitest'
import { compactDiffHunks, diffLines, projectSolutionFiles } from './projectSolution'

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

describe('compactDiffHunks', () => {
  it('groups distant changes into separate context hunks', () => {
    const draft = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'].join('\n')
    const solution = ['1', 'TWO', '3', '4', '5', '6', '7', '8', 'NINE', '10'].join('\n')
    const hunks = compactDiffHunks(draft, solution, 1)
    expect(hunks).toHaveLength(2)
    expect(hunks[0]!.map((l) => l.text)).toEqual(['1', '2', 'TWO', '3'])
    expect(hunks[1]!.map((l) => l.text)).toEqual(['8', '9', 'NINE', '10'])
  })
})
