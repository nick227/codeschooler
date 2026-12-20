import { defineConfig } from 'vitest/config'
import { testDatabaseUrl } from './src/test/test-database'

const databaseUrl = testDatabaseUrl()

export default defineConfig({
  test: {
    globalSetup: ['./src/test/test-database.ts'],
    setupFiles: ['./src/test/isolate-ai-env.ts'],
    // On a many-core machine the default (one worker per core) starves the
    // compiler- and QuickJS-heavy files into timeouts. Small CI runners are
    // already below this cap.
    maxWorkers: 8,
    minWorkers: 1,
    ...(databaseUrl ? { env: { DATABASE_URL: databaseUrl } } : {}),
  },
})
