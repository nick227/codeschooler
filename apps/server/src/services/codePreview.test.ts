import { describe, expect, it } from 'vitest'
import { codePreview } from './CommunityService'

describe('codePreview', () => {
  const source = Array.from({ length: 12 }, (_, index) => `line ${index + 1}`).join('\n')

  it('keeps the first eight lines of a challenge solution and counts the rest', () => {
    expect(codePreview('CHALLENGE_SOLUTION', { source })).toEqual({
      source: Array.from({ length: 8 }, (_, index) => `line ${index + 1}`).join('\n'),
      lineCount: 12,
      path: null,
    })
  })

  it('previews the entry file of a project solution', () => {
    const snapshot = { entryFile: 'src/main.js', files: [{ path: 'src/util.js', content: 'util' }, { path: 'src/main.js', content: 'main()' }] }
    expect(codePreview('PROJECT_SOLUTION', snapshot)).toEqual({ source: 'main()', lineCount: 1, path: 'src/main.js' })
  })

  it('is null for posts, activity and unreadable snapshots', () => {
    expect(codePreview('POST', { source })).toBeNull()
    expect(codePreview('ACTIVITY', null)).toBeNull()
    expect(codePreview('CHALLENGE_SOLUTION', { files: 'nope' })).toBeNull()
  })
})
