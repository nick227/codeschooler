import { execFileSync } from 'node:child_process'

// Locally, server tests share MySQL with the running dev API unless
// TEST_DATABASE_URL names a database of their own. With it set, the tests use
// that database and this setup pushes the current Prisma schema to it first.
// Unset (as in CI, which has its own testdb), DATABASE_URL is used unchanged.

/** The test database URL, refusing anything that could be a shared or remote database. */
export function testDatabaseUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const url = env.TEST_DATABASE_URL?.trim()
  if (!url) return undefined
  const test = new URL(url)
  if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(test.hostname)) {
    throw new Error(`TEST_DATABASE_URL must point at a local database, not ${test.hostname}`)
  }
  if (!/_test$/.test(test.pathname)) {
    throw new Error(`TEST_DATABASE_URL must name a database ending in _test, not ${test.pathname.slice(1)}`)
  }
  const dev = env.DATABASE_URL ? new URL(env.DATABASE_URL) : undefined
  if (dev && dev.host === test.host && dev.pathname === test.pathname) {
    throw new Error('TEST_DATABASE_URL must name a different database from DATABASE_URL')
  }
  return url
}

export default function setup() {
  const url = testDatabaseUrl()
  if (!url) return
  execFileSync('pnpm', ['--filter', '@code-trainer/db', 'exec', 'prisma', 'db', 'push', '--skip-generate', '--accept-data-loss'], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: ['ignore', 'ignore', 'inherit'],
  })
}
