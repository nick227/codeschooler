import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

/**
 * Each checkout tests its own build. The default port is derived from this
 * checkout's path, so separate worktrees (and a dev server on 5173) never
 * share a server; Vite runs with --strictPort and a port that is taken fails
 * the run instead of testing someone else's code. Reusing a running server is
 * opt-in: PLAYWRIGHT_REUSE_SERVER=1 with PLAYWRIGHT_BASE_URL pointing at it.
 */
const checkout = fileURLToPath(new URL('.', import.meta.url))
const checkoutPort = 5200 + (createHash('sha256').update(checkout).digest().readUInt16BE(0) % 700)
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${checkoutPort}`
const webURL = new URL(baseURL)

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: 'list',

  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // Projects run learner apps in an opaque iframe; prove the preview, sandbox
    // and editor behave the same in Gecko.
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, testMatch: /(project-(workspace|apps|security|probe-parity)|abort-parity|editor-alignment|typescript-parity|react-parity|nav-and-zoom|interview|resume|consultation|assessment|knowledge-lessons)\.spec\.ts/ },
  ],

  // The smoke test stubs API responses, so it proves the anonymous web flow
  // without requiring a database-backed server process.
  webServer: {
    command: `pnpm --filter web exec vite --host ${webURL.hostname} --port ${webURL.port || checkoutPort} --strictPort`,
    url: baseURL,
    reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === '1',
    stdout: 'ignore',
    stderr: 'pipe',
  },
})
