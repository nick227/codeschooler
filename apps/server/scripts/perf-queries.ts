// Counts database queries, time and size per Community endpoint against a local API and database.
// Usage: pnpm --filter server perf:queries [--clean]
//   Uses MySQL's global Questions counter, so run it while nothing else uses the local database.
//   --clean only deletes the throwaway @perf.test accounts this and perf:community --signin create.
import { db } from '@code-trainer/db'

const API = process.env.PERF_API ?? 'http://localhost:3001'
if (/railway|rlwy/i.test(process.env.DATABASE_URL ?? '') || process.env.NODE_ENV === 'production') {
  console.error('perf:queries only runs against a local database.')
  process.exit(1)
}

async function questions() {
  const [row] = await db.$queryRawUnsafe<Array<{ Value: string }>>("SHOW GLOBAL STATUS LIKE 'Questions'")
  return Number(row!.Value)
}

async function measure(label: string, path: string, headers: Record<string, string> = {}) {
  await fetch(API + path, { headers }) // warm caches first: these are warm-request numbers
  const before = await questions()
  const started = performance.now()
  const response = await fetch(API + path, { headers })
  const ms = performance.now() - started
  const body = await response.text()
  const queries = (await questions()) - before - 1 // the second SHOW STATUS counts itself
  console.log(`${label.padEnd(36)} ${response.status}  ${String(queries).padStart(3)} queries  ${ms.toFixed(0).padStart(4)} ms  ${(body.length / 1024).toFixed(1)} KB`)
}

async function clean() {
  const users = await db.user.findMany({ where: { email: { endsWith: '@perf.test' } }, select: { id: true } })
  const ids = users.map((user) => user.id)
  await db.communityLike.deleteMany({ where: { userId: { in: ids } } })
  await db.communityEntry.deleteMany({ where: { authorId: { in: ids } } })
  await db.session.deleteMany({ where: { userId: { in: ids } } })
  const { count } = await db.user.deleteMany({ where: { id: { in: ids } } })
  console.log(`removed ${count} @perf.test accounts`)
}

async function main() {
  if (process.argv.includes('--clean')) return clean()
  const suffix = Math.random().toString(36).slice(2, 8)
  const registered = await fetch(`${API}/auth/register`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: `perf-${suffix}@perf.test`, password: 'long-enough-password', displayName: 'Perf', username: `perf-${suffix}` }),
  })
  const cookie = registered.headers.get('set-cookie')?.split(';')[0] ?? ''
  await measure('GET /auth/me (signed out)', '/auth/me')
  await measure('GET /auth/me (signed in)', '/auth/me', { cookie })
  await measure('GET /community/entries (signed out)', '/community/entries?feed=true&sort=recent&limit=20')
  await measure('GET /community/entries (signed in)', '/community/entries?feed=true&sort=recent&limit=20', { cookie })
  await measure('GET /community/entries limit=1', '/community/entries?feed=true&sort=recent&limit=1')
  await measure('GET /community/rails (cached)', '/community/rails')
  await measure('GET /community/me/rails', '/community/me/rails', { cookie })
  await clean()
}

main().finally(() => db.$disconnect())
