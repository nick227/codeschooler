import { availableParallelism } from 'node:os'
import { defineConfig } from 'vitest/config'
import { testDatabaseUrl } from './src/test/test-database'

const databaseUrl = testDatabaseUrl()

export default defineConfig({
  test: {
    globalSetup: ['./src/test/test-database.ts'],
    setupFiles: ['./src/test/isolate-ai-env.ts'],
    // On a many-core machine the default (one worker per core but one) starves
    // the compiler- and QuickJS-heavy files into timeouts, so cap it at eight.
    // A bare `maxWorkers: 8` is not a cap: it starts eight workers everywhere,
    // which on a 4-vCPU CI runner (default three) timed tests out from #111 on.
    maxWorkers: Math.max(1, Math.min(8, availableParallelism() - 1)),
    minWorkers: 1,
    ...(databaseUrl ? { env: { DATABASE_URL: databaseUrl } } : {}),
  },
})
