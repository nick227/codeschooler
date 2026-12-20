import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profileUsername, publicProfile, profileHtml, avatarFile } from './profile-preview.mjs'
const html = '<html><head><title>CodeSchooler</title><meta name="description" content="Learn JavaScript" /></head></html>'
const profile = { username: 'maya', displayName: 'Maya <Chen>', bio: 'React "developer"', avatarKey: 'wave', isPublic: true }
test('public metadata is escaped, has an absolute image and no cookie-bearing fetch', async () => {
  const p = await publicProfile('maya', 'https://api.example', async (url, options) => {
    assert.equal(url, 'https://api.example/users/maya')
    assert.equal(options.headers.Cookie, undefined)
    return { ok: true, json: async () => ({ data: profile }) }
  })
  const result = profileHtml(html, p, 'https://example.com')
  assert.match(result, /maya · CodeSchooler/)
  assert.doesNotMatch(result, /Maya &lt;Chen&gt;/)
  assert.match(result, /React &quot;developer&quot;/)
  assert.match(result, /https:\/\/example.com\/profile-preview\/maya.png/)
  assert.equal(avatarFile(p, '/dist'), '/dist/profile-avatars/wave.png')
})
test('private, missing, suspended, mismatched or failed responses have no personal metadata', async () => {
  for (const response of [
    { ok: true, json: async () => ({ data: { ...profile, isPublic: false } }) },
    { ok: true, json: async () => ({ data: { ...profile, username: 'other' } }) },
    { ok: false },
  ]) {
    const p = await publicProfile('maya', 'https://api.example', async () => response)
    assert.equal(p, null)
    assert.equal(profileHtml(html, p, 'https://example.com'), html)
  }
  assert.equal(await publicProfile('maya', 'https://api.example', async () => { throw Error('offline') }), null)
  assert.equal(await publicProfile('maya', undefined), null)
})
test('only single profile paths are matched and avatar paths use an allowlist', () => {
  assert.equal(profileUsername('/Maya'), 'maya')
  assert.equal(profileUsername('/learn/javascript'), null)
  assert.equal(profileUsername('/<script>'), null)
  assert.equal(avatarFile({ username: 'maya', avatarKey: '../../secret' }, '/dist'), '/dist/profile-avatars/M.png')
})
