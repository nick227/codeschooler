import { describe, expect, it } from 'vitest'
import { arrangeRiver, diversifyRiver, joinDraftCode, parsePostSegments, splitDraftCode, breakPositions, compactCount, detectMedia, parseCurriculumLink, parseYouTubeVideoId, stripMediaUrls, isQuietRiver, pickRediscovery } from './riverFormat'

describe('code in posts', () => {
  it('splits prose and fenced blocks in order', () => {
    expect(parsePostSegments('Intro\n\n```ts\nconst a = 1\n```\nAfter')).toEqual([
      { type: 'text', text: 'Intro' },
      { type: 'code', language: 'ts', source: 'const a = 1' },
      { type: 'text', text: 'After' },
    ])
    expect(parsePostSegments('no code here')).toEqual([{ type: 'text', text: 'no code here' }])
  })

  it('round-trips the composer draft between prose and one trailing code block', () => {
    const draft = joinDraftCode('Look at this  ', { language: 'py', source: 'print(1)' })
    expect(draft).toBe('Look at this\n\n```py\nprint(1)\n```')
    expect(splitDraftCode(draft)).toEqual({ text: 'Look at this', code: { language: 'py', source: 'print(1)' } })
    expect(splitDraftCode('just text')).toEqual({ text: 'just text', code: null })
    expect(joinDraftCode('', { language: 'js', source: '' })).toBe('```js\n\n```')
  })
})

describe('river breaks', () => {
  it('waits for three entries, spaces breaks five apart, caps them at three and never ends the river on one', () => {
    expect(breakPositions(0, 3)).toEqual([])
    expect(breakPositions(3, 3)).toEqual([])
    expect(breakPositions(4, 3)).toEqual([3])
    expect(breakPositions(9, 3)).toEqual([3, 8])
    expect(breakPositions(40, 3)).toEqual([3, 8, 13])
    expect(breakPositions(40, 5)).toEqual([3, 8, 13])
    expect(breakPositions(40, 1)).toEqual([3])
    expect(breakPositions(40, 0)).toEqual([])
  })
})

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

  it('detects YouTube and https image links in typed order and strips them from the shipped text', () => {
    const text = 'Look: https://youtu.be/dQw4w9WgXcQ, then https://img.example.test/a.PNG and http://img.example.test/b.png https://example.test/page'
    const media = detectMedia(text)
    expect(media).toEqual([
      { type: 'youtube', url: 'https://youtu.be/dQw4w9WgXcQ', videoId: 'dQw4w9WgXcQ' },
      { type: 'image', url: 'https://img.example.test/a.PNG' },
    ])
    expect(stripMediaUrls(text, media)).toBe('Look: , then  and http://img.example.test/b.png https://example.test/page')
    expect(detectMedia('https://youtu.be/dQw4w9WgXcQ https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toHaveLength(1)
  })
})

describe('diversifyRiver', () => {
  const by = (id: string, username: string | null, kind = 'POST') => ({ id, kind, author: username ? { username } : null })
  const ids = (items: Array<{ id: string }>) => items.map((item) => item.id).join(' ')

  it('breaks a run of three from one author with the nearest other entry', () => {
    expect(ids(diversifyRiver([by('a1', 'ana'), by('a2', 'ana'), by('a3', 'ana'), by('b1', 'ben')]))).toBe('a1 a2 b1 a3')
  })

  it('treats activity rollups as one voice', () => {
    const items = [by('r1', null, 'ACTIVITY'), by('r2', null, 'ACTIVITY'), by('r3', null, 'ACTIVITY'), by('p1', 'ana')]
    expect(ids(diversifyRiver(items))).toBe('r1 r2 p1 r3')
  })

  it('keeps order when there is nothing to swap in, and never moves the first entry', () => {
    expect(ids(diversifyRiver([by('a1', 'ana'), by('a2', 'ana'), by('a3', 'ana')]))).toBe('a1 a2 a3')
    expect(ids(diversifyRiver([by('a1', 'ana'), by('b1', 'ben'), by('a2', 'ana')]))).toBe('a1 b1 a2')
  })
})

describe('arrangeRiver', () => {
  const by = (id: string, username: string | null, kind = 'POST') => ({ id, kind, author: username ? { username } : null })
  const ids = (items: Array<{ id: string }>) => items.map((item) => item.id).join(' ')
  const page1 = [by('a1', 'ana'), by('a2', 'ana'), by('b1', 'ben'), by('a3', 'ana'), by('a4', 'ana')]
  const page2 = [by('a5', 'ana'), by('c1', 'cy'), by('a6', 'ana')]

  it('never moves a card that is already shown when the next page loads', () => {
    const before = arrangeRiver([page1])
    const after = arrangeRiver([page1, page2])
    expect(ids(after.slice(0, before.length))).toBe(ids(before))
  })

  it('still breaks a run that crosses into the new page, using only new cards', () => {
    // page 1 ends with two from @ana, so page 2 cannot start with a third
    expect(ids(arrangeRiver([page1, page2]))).toBe('a1 a2 b1 a3 a4 c1 a5 a6')
  })

  it('drops an entry that appears again on a later page', () => {
    expect(ids(arrangeRiver([[by('x', 'ana'), by('y', 'ben')], [by('x', 'ana'), by('z', 'cy')]]))).toBe('x y z')
  })
})

describe('rediscovery', () => {
  const now = Date.parse('2026-12-20T12:00:00.000Z')
  const daysAgo = (days: number) => new Date(now - days * 86_400_000).toISOString()
  const post = (id: string, days: number, likeCount = 1, commentCount = 0) => ({ id, createdAt: daysAgo(days), likeCount, commentCount })

  it('calls the river quiet only after a day without new activity', () => {
    expect(isQuietRiver(daysAgo(0.5), now)).toBe(false)
    expect(isQuietRiver(daysAgo(1.5), now)).toBe(true)
    expect(isQuietRiver(undefined, now)).toBe(false)
  })

  it('picks the best-ranked older post that was liked or discussed and is not already shown', () => {
    const candidates = [post('recent', 1), post('shown', 10), post('ignored', 10, 0, 0), post('pick', 5, 0, 2), post('later', 9)]
    expect(pickRediscovery(candidates, new Set(['shown']), now)?.id).toBe('pick')
    expect(pickRediscovery([post('recent', 1)], new Set(), now)).toBeNull()
  })
})
