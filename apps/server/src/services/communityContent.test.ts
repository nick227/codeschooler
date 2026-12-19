import { describe, expect, it } from 'vitest'
import {
  defaultCommunityTitle,
  hashCommunityContent,
  hashProjectCommunityContent,
  matchesProjectReference,
  matchesReferenceSolution,
  normalizeCommunitySource,
} from './communityContent'

describe('community solution content', () => {
  it('normalizes only outer whitespace and line endings, preserving comments and internal formatting', () => {
    expect(normalizeCommunitySource(' \r\n// explanation\r\nconst answer = 1\r\n ')).toBe('// explanation\nconst answer = 1')
    expect(hashCommunityContent('const answer = 1')).toBe(hashCommunityContent('\nconst answer = 1\r\n'))
    expect(hashCommunityContent('// explanation\nconst answer = 1')).not.toBe(hashCommunityContent('const answer = 1'))
  })

  it('matches only the normalized authored reference source', () => {
    expect(matchesReferenceSolution('\r\nconst answer = 1\n', 'const answer = 1')).toBe(true)
    expect(matchesReferenceSolution('// my note\nconst answer = 1', 'const answer = 1')).toBe(false)
  })

  it('hashes sorted multi-file project content while preserving paths and comments', () => {
    const files = [
      { path: '/src/main.js', content: '// explanation\r\nrun();\r\n' },
      { path: '/index.html', content: '<main></main>' },
    ]
    const reordered = [...files].reverse().map((file) => ({ ...file, content: file.content.replace(/\r\n/g, '\n') }))

    expect(hashProjectCommunityContent(files)).toBe(hashProjectCommunityContent(reordered))
    expect(matchesProjectReference(files, reordered)).toBe(true)
    expect(matchesProjectReference(files, [{ ...reordered[0]!, path: '/different.html' }, reordered[1]!])).toBe(false)
    expect(matchesProjectReference(files, [{ ...files[0]!, content: 'run();' }, files[1]!])).toBe(false)
  })

  it('builds a stable item-and-date default title', () => {
    expect(defaultCommunityTitle('Add values', new Date('2026-12-19T23:00:00.000Z'))).toBe('Add values — Dec 19, 2026')
  })
})
