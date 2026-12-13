// Projects-only Chrome + Firefox acceptance; run with the isolated Vite server.
import { createRequire } from 'node:module'
const require = createRequire(new URL('../../apps/web/package.json', import.meta.url))
const { defineConfig } = require('@playwright/test')
export default defineConfig({
  testDir: '../../apps/web/e2e',
  testMatch: /project-(workspace|apps|security)\.spec\.ts/,
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: '../../apps/web/test-results/projects-ux-acceptance',
  use: { baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5178', screenshot: 'only-on-failure', trace: 'retain-on-failure' },
  projects: [
    { name: 'chrome', use: { browserName: 'chromium', launchOptions: process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : { channel: 'chrome' } } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
})
