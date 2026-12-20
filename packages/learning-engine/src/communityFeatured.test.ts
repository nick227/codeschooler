import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { activeCommunityFeatured, resolveCurriculumLink, runCommunityAnnouncementsGate, runCommunityFeaturedGate } from './communityFeatured'

describe('community featured picks', () => {
  it('resolves each kind to a title, route and detail, and misses to null', () => {
    assert.match(resolveCurriculumLink('challenge', 'js-create-variable-004')?.href ?? '', /^\/learn\/.+\/js-create-variable-004$/)
    assert.equal(resolveCurriculumLink('project', 'js-project-react-task-board')?.href, '/projects/v2/js-project-react-task-board')
    assert.match(resolveCurriculumLink('knowledge', 'js-async-errors')?.detail ?? '', /min read$/)
    assert.equal(resolveCurriculumLink('interview', 'interview-javascript-fundamentals')?.href, '/interview/setup/interview-javascript-fundamentals')
    assert.equal(resolveCurriculumLink('challenge', 'no-such-challenge'), null)
  })

  it('shows picks inside their schedule and drops ones that no longer resolve', () => {
    const now = new Date('2026-12-20T12:00:00Z')
    const items = [
      { kind: 'challenge' as const, id: 'js-create-variable-004', endsAt: '2026-12-19' },
      { kind: 'project' as const, id: 'js-project-react-task-board', startsAt: '2026-12-20', endsAt: '2026-12-20' },
      { kind: 'knowledge' as const, id: 'js-async-errors', startsAt: '2026-12-21' },
      { kind: 'challenge' as const, id: 'no-such-challenge' },
    ]
    assert.deepEqual(activeCommunityFeatured(now, items).map((link) => link.id), ['js-project-react-task-board'])
  })

  it('passes for the shipped featured file', () => {
    assert.deepEqual(runCommunityFeaturedGate(), [])
    assert.deepEqual(runCommunityAnnouncementsGate(), [])
  })
})
