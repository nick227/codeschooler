/**
 * Fills the LOCAL Community river with a varied demo set (posts, shared solutions, grouped activity,
 * a knowledge share, a video) so every card type and all three mid-feed breaks can be seen.
 *
 *   pnpm --filter server community:demo          add the demo set (replaces an earlier one)
 *   pnpm --filter server community:demo --clean  remove it
 *
 * Refuses to run against a Railway database or with NODE_ENV=production.
 */
import { db } from '@code-trainer/db'
import { syncCommunityAnnouncements } from '../src/services/communityActivity'

const EMAIL_DOMAIN = '@demo.codeschooler.test'
const ROLLUP_PREFIX = 'demo:'

const url = process.env.DATABASE_URL ?? ''
if (process.env.NODE_ENV === 'production' || /railway|rlwy/i.test(url)) {
  console.error('Refusing to seed demo content: this looks like a production database.')
  process.exit(1)
}

const people = ['maya', 'ola', 'kenji', 'priya', 'sam', 'lena', 'tomas', 'ines', 'yusuf', 'ana', 'alexandria_m'] as const
type Person = typeof people[number]
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000)

async function clean() {
  const users = await db.user.findMany({ where: { email: { endsWith: EMAIL_DOMAIN } }, select: { id: true } })
  const ids = users.map((user) => user.id)
  await db.communityEntry.deleteMany({ where: { OR: [{ authorId: { in: ids } }, { rollupKey: { startsWith: ROLLUP_PREFIX } }] } })
  await db.userFollow.deleteMany({ where: { OR: [{ followerId: { in: ids } }, { followingId: { in: ids } }] } })
  await db.session.deleteMany({ where: { userId: { in: ids } } })
  const { count } = await db.user.deleteMany({ where: { id: { in: ids } } })
  return count
}

async function seed() {
  const user: Record<string, string> = {}
  for (const name of people) {
    const created = await db.user.create({
      data: { email: `${name}${EMAIL_DOMAIN}`, passwordHash: 'demo', displayName: name, username: `demo-${name}`.slice(0, 20), isPublic: true },
    })
    user[name] = created.id
  }
  const id = (name: Person) => user[name]!

  const post = (author: Person, hours: number, body: string, meta?: object) => db.communityEntry.create({
    data: { kind: 'POST', authorId: id(author), body, meta, showInFeed: true, createdAt: hoursAgo(hours), activityAt: hoursAgo(hours) },
  })
  const solution = (author: Person, hours: number, curriculumId: string, title: string, source: string) => db.communityEntry.create({
    data: {
      kind: 'CHALLENGE_SOLUTION', authorId: id(author), curriculumId, title, hasCustomTitle: true,
      snapshot: { source }, showInFeed: true, createdAt: hoursAgo(hours), activityAt: hoursAgo(hours),
    },
  })
  const activity = (hours: number, event: 'challenge_solved' | 'project_completed', kind: 'challenge' | 'project', subjectId: string, count: number, actors: Person[]) =>
    db.communityEntry.create({
      data: {
        kind: 'ACTIVITY', curriculumId: subjectId, rollupKey: `${ROLLUP_PREFIX}${event}:${subjectId}`, eventCount: count,
        meta: { event, subject: { kind, id: subjectId }, actorIds: actors.map(id) },
        showInFeed: true, createdAt: hoursAgo(hours), activityAt: hoursAgo(hours),
      },
    })

  await solution('maya', 1, 'js-data-kv-089', 'Mini KV Store on a Map', [
    '// get/set/delete over a Map, with a size getter',
    'function createStore() {',
    '  const data = new Map()',
    '  return {',
    '    get: (key) => data.get(key),',
    '    set: (key, value) => { data.set(key, value); return value },',
    '    delete: (key) => data.delete(key),',
    '    get size() { return data.size },',
    '  }',
    '}',
  ].join('\n'))
  await post('ola', 2, 'Spent an hour on a React effect that kept firing twice. It was StrictMode doing its job: my cleanup never cancelled the fetch. An AbortController in the cleanup fixed it.')
  await activity(3, 'challenge_solved', 'challenge', 'js-create-variable-004', 12, ['maya', 'kenji', 'priya'])
  await post('kenji', 4, 'Good refresher on why try/catch has to wrap the await, not the promise.', { link: { kind: 'knowledge', id: 'js-async-errors' } })
  await post('priya', 5, 'Still the clearest explanation of the event loop I have found.', {
    media: [{ type: 'youtube', url: 'https://www.youtube.com/watch?v=8aGhZQkoFbQ', videoId: '8aGhZQkoFbQ' }],
  })
  await activity(7, 'project_completed', 'project', 'js-project-react-task-board', 4, ['sam', 'lena'])
  await solution('kenji', 9, 'js-db-102', 'Group rows with one reduce', [
    'function groupBy(rows, key) {',
    '  return rows.reduce((groups, row) => {',
    '    (groups[row[key]] ??= []).push(row)',
    '    return groups',
    '  }, {})',
    '}',
  ].join('\n'))
  await post('alexandria_m', 11, [
    'Notes from rebuilding the Delivery Tracker with injected classes:',
    '',
    '1. Pass the clock in. Tests stop sleeping.',
    '2. Give every timer an AbortSignal so a cancelled order really stops.',
    '3. Keep fetch behind one small client so the virtual server is easy to swap.',
    '',
    'Longest line I wrote this week: const nextDeliveryWindowStartsAtMillisecondsSinceEpochForTheCurrentCourierRoute = clock.now() + windowLength',
    'Write-up: https://example.com/notes/delivery-tracker-classes',
  ].join('\n'))
  await solution('tomas', 14, 'js-map-lookup-119', 'Map lookup with a default', [
    'function getOrDefault(map, key, fallback) {',
    '  return map.has(key) ? map.get(key) : fallback',
    '}',
  ].join('\n'))
  await post('ines', 18, 'Milestone 2 of Team Task Board done: optimistic moves with rollback. Undoing a failed move felt great once it worked.', { link: { kind: 'project', id: 'js-project-react-task-board' } })
  await activity(22, 'challenge_solved', 'challenge', 'js-async-101', 3, ['ines', 'yusuf', 'ana'])
  await post('yusuf', 26, 'Finally get why a Map beats an object for counting: keys of any type and no prototype surprises.')
  await post('ana', 30, 'First week here. Finished Getting Started and the first concept check.')
  await post('sam', 34, 'Pairing tip: say the edge cases out loud before writing the loop.')
  // Shared without a custom title, so it is not a river card; the split code card features it.
  await db.communityEntry.create({
    data: {
      kind: 'CHALLENGE_SOLUTION', authorId: id('ana'), curriculumId: 'js-async-101', title: 'Async Map Results',
      snapshot: { source: [
        'async function mapResults(items, fn) {',
        '  const results = await Promise.allSettled(items.map(fn))',
        "  return results.map((result) => result.status === 'fulfilled'",
        '    ? { ok: true, value: result.value }',
        '    : { ok: false, error: result.reason.message })',
        '}',
      ].join('\n') },
      showInFeed: false, createdAt: hoursAgo(20), activityAt: hoursAgo(20),
    },
  })
  await post('lena', 40, 'Rewrote my debounce three times before the tests passed. The trick was clearing the timer on every call, not just the last one.')
}

async function main() {
  const removed = await clean()
  if (process.argv.includes('--clean')) {
    console.log(`Removed the demo set (${removed} users).`)
  } else {
    await seed()
    await syncCommunityAnnouncements()
    console.log(`Seeded the demo river: ${people.length} demo users, 16 entries (one shown only in the code card), plus the announcements.`)
  }
  await db.$disconnect()
}

main().catch(async (error) => {
  console.error(error)
  await db.$disconnect()
  process.exit(1)
})
