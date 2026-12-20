import { describe, expect, it } from 'vitest'
import { compactCount, parseCurriculumLink, parseYouTubeVideoId } from './riverFormat'

describe('river formatting', () => {
  it('extracts YouTube ids from watch, short, embed and shorts links only', () => {
    expect(parseYouTubeVideoId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeVideoId('https://youtu.be/dQw4w9WgXcQ?si=x')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeVideoId('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeVideoId('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ')
    expect(parseYouTubeVideoId('https://evil.example/watch?v=dQw4w9WgXcQ')).toBeNull()
    expect(parseYouTubeVideoId('javascript:alert(1)')).toBeNull()
    expect(parseYouTubeVideoId('https://youtube.com/watch?v=short')).toBeNull()
  })

  it('reads curriculum links from full URLs and paths', () => {
    expect(parseCurriculumLink('https://site.test/learn/js/basics/say-hello')).toEqual({ kind: 'challenge', id: 'say-hello' })
    expect(parseCurriculumLink('/projects/v2/ticket-inbox/workspace')).toEqual({ kind: 'project', id: 'ticket-inbox' })
    expect(parseCurriculumLink('/knowledge/lessons/closures')).toEqual({ kind: 'knowledge', id: 'closures' })
    expect(parseCurriculumLink('/learn/js/basics/complete')).toBeNull()
    expect(parseCurriculumLink('/community')).toBeNull()
  })

  it('compacts large counts', () => {
    expect(compactCount(999)).toBe('999')
    expect(compactCount(1204)).toBe('1.2K')
  })
})
