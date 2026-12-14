/* global process, console, fetch, setTimeout, URL, window, document, navigator */
/**
 * Verifies headed Chrome/Chromium and Firefox native page zoom (100% and 200%) across
 * Projects, Learn, Knowledge and Interview for Issue #8.
 *
 * Run from repo root via:
 *   DISPLAY=:98 CHROME_EXECUTABLE=/path/to/chrome ZOOM_JSON_OUT=native-zoom-results.json node docs/projects-ux/integration/verify-browser-zoom.mjs
 * Requires a dedicated X11 display (e.g. Xvfb), xwininfo, Python 3 with Pillow, libX11 and libXtst.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '../../..')
const requireFromWeb = createRequire(path.join(repoRoot, 'apps/web/package.json'))
const { chromium, firefox } = requireFromWeb('@playwright/test')
const assetsDir = path.join(here, 'assets/native-zoom')
mkdirSync(assetsDir, { recursive: true })

const webCheckout = path.join(repoRoot, 'apps/web/')
const port = 5200 + (createHash('sha256').update(webCheckout).digest().readUInt16BE(0) % 700)
const baseURL = `http://127.0.0.1:${port}`

const projectFixture = JSON.parse(
  execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-project-fixture.ts', 'js-project-tip-calculator'], { cwd: repoRoot, encoding: 'utf8' }),
)
const interviewFixture = JSON.parse(
  execFileSync('pnpm', ['exec', 'tsx', 'scripts/e2e-interview-fixture.ts', 'fixture', 'interview-frontend-javascript', 'mid', 'short', 'mock'], { cwd: repoRoot, encoding: 'utf8' }),
)

async function startVite() {
  const proc = spawn('pnpm', ['--filter', 'web', 'exec', 'vite', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
    cwd: repoRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      const res = await fetch(baseURL)
      if (res.ok) return proc
    } catch {
      /* Wait for Vite dev server startup. */
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  proc.kill('SIGTERM')
  throw new Error(`Vite server failed to become ready at ${baseURL}`)
}

async function stubPage(page) {
  await page.route('**/auth/me', (route) => route.fulfill({ status: 401, json: { error: 'Unauthorized' } }))
  await page.route('**/telemetry**', (route) => (
    ['fetch', 'xhr'].includes(route.request().resourceType())
      ? route.fulfill({ status: 204, body: '' })
      : route.fallback()
  ))
  await page.route('**/modes/*', (route) => route.fulfill({ json: { data: { items: [] } } }))
  await page.route(`**/projects/${projectFixture.project.id}`, (route) => route.fulfill({ json: { data: projectFixture.project } }))
  await page.route('**/challenges/*', (route) => {
    const id = decodeURIComponent(new URL(route.request().url()).pathname.split('/').pop() ?? '')
    if (id === 'js-create-variable-004') {
      return route.fulfill({
        json: {
          data: {
            id: 'js-create-variable-004',
            revision: 1,
            language: 'javascript',
            title: 'Create a Score',
            instruction: 'Create a variable named score and give it the value 10.',
            starterCode: 'const score = 0',
            skills: ['javascript.variables'],
            references: [],
            guidance: 'guided',
            requiresRun: false,
            checks: [{ type: 'variableExists', name: 'score' }, { type: 'variableEquals', name: 'score', value: 10 }],
            reward: { xp: 20 },
            runtime: { environment: 'worker', timeoutMs: 2000, maxOutputBytes: 16384, capabilities: { network: false, storage: false, timers: false, dom: false } },
          },
        },
      })
    }
    const ch = projectFixture.challenges[id]
    return ch ? route.fulfill({ json: { data: ch } }) : route.fulfill({ status: 404, json: { error: 'missing' } })
  })
  await page.route('**/sections/getting-started', (route) => route.fulfill({
    json: {
      data: {
        id: 'getting-started',
        title: 'Getting Started',
        description: 'Start here.',
        lessons: [{ id: 'variables', title: 'Variables', summary: 'Store a value.', challenges: [{ id: 'js-create-variable-004', title: 'Create a Score' }] }],
      },
    },
  }))
  await page.route('**/quiz-sets/variables-concept-check', (route) => route.fulfill({
    json: {
      data: {
        id: 'variables-concept-check',
        revision: 1,
        title: 'Variables Concept Check',
        description: 'Check your understanding.',
        purpose: 'concept-check',
        questions: [{
          id: 'q1',
          revision: 1,
          type: 'multiple-choice',
          prompt: 'What value is stored?',
          skills: ['javascript.variables'],
          options: [{ id: 'eight', label: '8' }, { id: 'six', label: '6' }],
        }],
      },
    },
  }))
  await page.route('**/interview/catalog', (route) => route.fulfill({ json: { data: interviewFixture.catalog } }))
  await page.route('**/interview/plans', (route) => route.fulfill({ status: 201, json: { data: interviewFixture.script } }))
}

async function measureOverflowAndNav(page) {
  return page.evaluate(() => {
    const doc = document.documentElement
    const header = document.querySelector('.site-header')
    const items = ['Brand', 'Learn', 'Projects', 'Interview', 'Knowledge', 'Profile', 'Save progress']
    const find = (label) => {
      if (label === 'Brand') return header?.querySelector('.brand')
      if (label === 'Save progress') return header?.querySelector('button.quiet-button')
      return Array.from(header?.querySelectorAll('a') ?? []).find((el) => el.textContent?.includes(label))
    }
    const headerChecks = items.map((label) => {
      const el = find(label)
      const r = el?.getBoundingClientRect()
      const visible = Boolean(r && r.width > 0 && r.height > 0 && r.left >= -1 && r.right <= window.innerWidth + 1)
      return { label, visible, left: r ? Math.round(r.left) : null, right: r ? Math.round(r.right) : null, bottom: r ? Math.round(r.bottom) : null }
    })
    return {
      dpr: window.devicePixelRatio,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
      horizontalOverflow: doc.scrollWidth > doc.clientWidth,
      headerHeight: header ? Math.round(header.getBoundingClientRect().height) : 0,
      headerChecks,
    }
  })
}

// Browser automation protocols mis-map pointer/screenshot coordinates at native
// page zoom. Use the dedicated X11 display for physical input and capture.
async function nativeClick(page, locator, atStart = false) {
  await locator.scrollIntoViewIfNeeded()
  const point = await locator.evaluate((el, start) => {
    const r = el.getBoundingClientRect()
    const scroller = el.closest('.cm-scroller')?.getBoundingClientRect()
    const x = start ? Math.max(r.left, (scroller?.left ?? r.left) + 60) + 10 : r.left + r.width / 2
    const y = start ? r.top + 8 : r.top + r.height / 2
    return { x, y, hit: el.contains(document.elementFromPoint(x, y)), target: document.elementFromPoint(x, y)?.outerHTML.slice(0, 200), dpr: window.devicePixelRatio, height: window.innerHeight }
  }, atStart)
  assert.ok(point.hit, `Native click target must be unobstructed in CSS coordinates: ${JSON.stringify(point)}`)
  const y = Math.round(1000 - point.height * point.dpr + point.y * point.dpr)
  execFileSync('python3', [path.join(here, 'native-zoom-key.py'), 'click', page.nativeWindowId, String(Math.round(point.x * point.dpr)), String(y)])
  await page.waitForTimeout(150)
}

async function nativeScreenshot(options) {
  execFileSync('python3', ['-c', 'from PIL import ImageGrab; import os,sys; ImageGrab.grab(xdisplay=os.environ["DISPLAY"]).save(sys.argv[1])', options.path])
}

async function testEditorTyping(page, selector, expectedText) {
  const frameBox = await page.locator('.editor-frame').first().boundingBox()
  const line = page.locator(`${selector} .cm-line`).first()
  // Click the visible start of a long source line, not its offscreen midpoint.
  await nativeClick(page, line, true)
  const editor = page.locator(selector).first()
  const before = await editor.innerText()
  const focused = await editor.evaluate((el) => el === document.activeElement || el.contains(document.activeElement))
  await page.keyboard.type(expectedText)
  await page.waitForTimeout(100)
  const after = await editor.innerText()
  const typedOk = after.includes(expectedText.trim())
  return {
    focused,
    frameHeight: frameBox ? Math.round(frameBox.height) : 0,
    beforeLen: before.length,
    afterLen: after.length,
    typedOk,
  }
}

async function checkScrollability(page, containerSelector) {
  return page.evaluate((sel) => {
    if (sel) {
      const el = document.querySelector(sel)
      if (el && el.scrollHeight > el.clientHeight) {
        const before = el.scrollTop
        el.scrollTop = 120
        const after = el.scrollTop
        el.scrollTop = before
        return { target: sel, scrollable: true, movedPx: after - before }
      }
    }
    const root = document.scrollingElement ?? document.documentElement
    const before = root.scrollTop
    window.scrollTo(0, 120)
    const after = root.scrollTop
    window.scrollTo(0, before)
    return { target: 'document', scrollable: root.scrollHeight > root.clientHeight, movedPx: after - before }
  }, containerSelector)
}

async function checkBoxInViewport(locator) {
  const box = await locator.boundingBox()
  return box ? { visible: true, x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) } : { visible: false }
}

async function launchBrowserAtZoom(kind, zoomFactor) {
  assert.ok(process.env.DISPLAY, 'A dedicated DISPLAY is required for native keyboard zoom')
  const env = { ...process.env, MOZ_ENABLE_WAYLAND: '0', GDK_BACKEND: 'x11' }
  delete env.MOZ_HEADLESS
  const browser = await (kind === 'chromium' ? chromium : firefox).launch({
    headless: false,
    env,
    ...(kind === 'chromium' && process.env.CHROME_EXECUTABLE ? { executablePath: process.env.CHROME_EXECUTABLE } : {}),
  })
  try {
    const context = await browser.newContext({ viewport: null })
    const page = await context.newPage()
    page.setDefaultTimeout(15_000)
    await stubPage(page)
    await page.goto(`${baseURL}/projects/v2/${projectFixture.project.id}`)
    await page.locator('.cm-content').first().waitFor()
    await page.bringToFront()
    await page.waitForTimeout(400)
    const tree = execFileSync('xwininfo', ['-root', '-tree'], { encoding: 'utf8', env })
    const line = tree.split('\n').find((entry) => kind === 'chromium' ? /"(Google-chrome|Chromium)"/.test(entry) : entry.includes('"Navigator"'))
    const windowId = line?.trim().split(' ')[0]
    assert.match(windowId ?? '', /^0x[0-9a-f]+$/i, `Cannot identify ${kind} window on dedicated display`)
    page.nativeWindowId = windowId
    const shortcut = (key, resize = false) => execFileSync('python3', [path.join(here, 'native-zoom-key.py'), key, windowId, ...(resize ? ['1440', '1000'] : [])], { env })
    shortcut('0', true)
    await page.waitForTimeout(300)
    const dimensions = async () => {
      const pixels = execFileSync('xwininfo', ['-id', windowId], { encoding: 'utf8', env })
      return { ...await page.evaluate(() => ({ dpr: window.devicePixelRatio, width: window.innerWidth, height: window.innerHeight, outerWidth: window.outerWidth, outerHeight: window.outerHeight })), windowPixels: { width: Number(pixels.match(/Width: (\d+)/)?.[1]), height: Number(pixels.match(/Height: (\d+)/)?.[1]) } }
    }
    const baseline = await dimensions()
    assert.equal(baseline.dpr, 1, 'Baseline must use ordinary 100% browser scaling')
    let presses = 0
    while ((await dimensions()).dpr < zoomFactor - 0.01 && presses < 20) {
      shortcut('equal')
      presses++
      await page.waitForTimeout(150)
    }
    const zoomed = await dimensions()
    assert.ok(Math.abs(zoomed.dpr - zoomFactor) < 0.01, 'Native keyboard shortcut did not reach requested page zoom')
    assert.deepEqual(zoomed.windowPixels, baseline.windowPixels, 'Native X11 browser window must keep its physical size')
    assert.ok(Math.abs(zoomed.width * zoomFactor - baseline.width) <= 2, 'Page zoom must reflow CSS width in the unchanged browser window')
    return { browser, page, nativeZoom: { method: 'X11/XTest Ctrl+0, then Ctrl+=', presses, baseline, zoomed } }
  } catch (error) {
    await browser.close()
    throw error
  }
}

async function runSuite() {
  const report = { generatedAt: new Date().toISOString(), baseURL, browsers: {} }

  for (const kind of ['chromium', 'firefox']) {
    report.browsers[kind] = { zoomLevels: {} }

    for (const zoomFactor of [1, 2]) {
      const { browser, page, nativeZoom } = await launchBrowserAtZoom(kind, zoomFactor)
      try {
        const version = browser.version()
        const ua = await page.evaluate(() => navigator.userAgent)
        const workspaces = {}

        console.log(`${kind} ${zoomFactor * 100}%: Projects`)
        // 1. Projects
        await page.goto(`${baseURL}/projects/v2/${projectFixture.project.id}`, { waitUntil: 'domcontentloaded' })
        await page.locator('.cm-content').first().waitFor({ state: 'visible', timeout: 20_000 })
        await page.waitForTimeout(300)
        const projLayout = await measureOverflowAndNav(page)
        const projActions = {
          run: await checkBoxInViewport(page.getByRole('button', { name: 'Run', exact: true })),
          submit: await checkBoxInViewport(page.getByRole('button', { name: 'Submit', exact: true })),
          files: await checkBoxInViewport(page.getByRole('button', { name: 'Files', exact: true })),
        }
        const projEditor = await testEditorTyping(page, '.cm-content', '/* zoom */')
        const projScroll = await checkScrollability(page, '.project-guide')

        let filesOverlay = null
        let authOverlay = null
        if (zoomFactor === 2) {
          await nativeScreenshot({ path: path.join(assetsDir, `${kind}-200-projects.png`) })
          await nativeClick(page, page.getByRole('button', { name: 'Files', exact: true }))
          const drawer = page.locator('.project-files-drawer, [role="dialog"], .project-files').first()
          await drawer.waitFor({ state: 'visible', timeout: 5000 })
          const drawerBox = await checkBoxInViewport(drawer)
          await nativeScreenshot({ path: path.join(assetsDir, `${kind}-200-files-drawer.png`) })
          await page.keyboard.press('Escape')
          filesOverlay = { opened: true, box: drawerBox }
        }
        workspaces.projects = { layout: projLayout, actions: projActions, editor: projEditor, scroll: projScroll, filesOverlay }

        console.log(`${kind} ${zoomFactor * 100}%: Learn`)
        // 2. Learn
        await page.goto(`${baseURL}/learn/javascript-fundamentals/getting-started/js-create-variable-004`, { waitUntil: 'domcontentloaded' })
        await page.locator('.cm-content').first().waitFor({ state: 'visible', timeout: 20_000 })
        await page.waitForTimeout(250)
        const learnLayout = await measureOverflowAndNav(page)
        const learnActions = {
          run: await checkBoxInViewport(page.getByRole('button', { name: 'Run', exact: true })),
          submit: await checkBoxInViewport(page.getByRole('button', { name: 'Submit', exact: true })),
        }
        const learnEditor = await testEditorTyping(page, '.cm-content', '; /* z */')
        const learnScroll = await checkScrollability(page, '.instruction-rail, .workspace-rail')
        if (zoomFactor === 2) {
          await nativeScreenshot({ path: path.join(assetsDir, `${kind}-200-learn.png`) })
          // Test AuthDialog overlay at 200% zoom
          await nativeClick(page, page.locator('.site-header').getByRole('button', { name: 'Save progress', exact: true }))
          const dialog = page.locator('.auth-dialog')
          await dialog.waitFor({ state: 'visible', timeout: 5000 })
          const dialogMetrics = await page.evaluate(() => {
            const dlg = document.querySelector('.auth-dialog')
            const close = dlg?.querySelector('.auth-close')
            const submit = dlg?.querySelector('form button.primary-button')
            const dr = dlg?.getBoundingClientRect()
            const sr = submit?.getBoundingClientRect()
            return {
              dialogRect: dr ? { top: Math.round(dr.top), bottom: Math.round(dr.bottom), height: Math.round(dr.height), scrollHeight: dlg.scrollHeight, clientHeight: dlg.clientHeight } : null,
              closeVisible: Boolean(close),
              submitReachable: Boolean(sr && sr.height > 0),
              submitTop: sr ? Math.round(sr.top) : null,
              viewportH: window.innerHeight,
            }
          })
          await nativeScreenshot({ path: path.join(assetsDir, `${kind}-200-auth-dialog.png`) })
          await nativeClick(page, page.locator('.auth-close'))
          await dialog.waitFor({ state: 'hidden', timeout: 5000 })
          authOverlay = { opened: true, closed: true, metrics: dialogMetrics }
        }
        workspaces.learn = { layout: learnLayout, actions: learnActions, editor: learnEditor, scroll: learnScroll, authOverlay }

        console.log(`${kind} ${zoomFactor * 100}%: Knowledge`)
        // 3. Knowledge
        await page.goto(`${baseURL}/knowledge/quiz/variables-concept-check`, { waitUntil: 'domcontentloaded' })
        await page.getByRole('button', { name: 'Check answers' }).waitFor({ state: 'visible', timeout: 20_000 })
        await page.waitForTimeout(200)
        const knowledgeLayout = await measureOverflowAndNav(page)
        const knowledgeActions = { checkAnswers: await checkBoxInViewport(page.getByRole('button', { name: 'Check answers' })) }
        const knowledgeScroll = await checkScrollability(page, null)
        if (zoomFactor === 2) await nativeScreenshot({ path: path.join(assetsDir, `${kind}-200-knowledge.png`) })
        workspaces.knowledge = { layout: knowledgeLayout, actions: knowledgeActions, scroll: knowledgeScroll }

        console.log(`${kind} ${zoomFactor * 100}%: Interview`)
        // 4. Interview
        await page.goto(`${baseURL}/interview`, { waitUntil: 'domcontentloaded' })
        await page.locator('.interview-catalog, .catalog-layout').first().waitFor({ state: 'visible', timeout: 20_000 })
        await page.waitForTimeout(200)
        const interviewLayout = await measureOverflowAndNav(page)
        const firstSessionLink = page.locator('.catalog-item-link').first()
        const interviewActions = { startTopicLink: await checkBoxInViewport(firstSessionLink) }
        const interviewScroll = await checkScrollability(page, null)
        if (zoomFactor === 2) await nativeScreenshot({ path: path.join(assetsDir, `${kind}-200-interview.png`) })
        workspaces.interview = { layout: interviewLayout, actions: interviewActions, scroll: interviewScroll }

        report.browsers[kind].version = version
        report.browsers[kind].userAgent = ua
        report.browsers[kind].zoomLevels[`${zoomFactor * 100}%`] = { ...workspaces, nativeZoom }

        // Assertions for strict acceptance
        for (const [wsName, ws] of Object.entries(workspaces)) {
          assert.equal(ws.layout.dpr, zoomFactor, `${kind} ${zoomFactor * 100}% ${wsName}: expected dpr=${zoomFactor}`)
          assert.equal(ws.layout.horizontalOverflow, false, `${kind} ${zoomFactor * 100}% ${wsName}: horizontal overflow detected (${ws.layout.scrollWidth} > ${ws.layout.clientWidth})`)
          for (const item of ws.layout.headerChecks) {
            assert.equal(item.visible, true, `${kind} ${zoomFactor * 100}% ${wsName}: header item ${item.label} clipped/hidden (${JSON.stringify(item)})`)
          }
          if (ws.editor) {
            assert.equal(ws.editor.focused, true, `${kind} ${zoomFactor * 100}% ${wsName}: editor not focused`)
            assert.equal(ws.editor.typedOk, true, `${kind} ${zoomFactor * 100}% ${wsName}: editor typing failed`)
          }
        }
      } finally {
        await browser.close()
      }
    }
  }

  if (process.env.ZOOM_JSON_OUT) {
    writeFileSync(path.resolve(here, process.env.ZOOM_JSON_OUT), JSON.stringify(report, null, 2))
  }
  console.log('ZOOM ACCEPTANCE PASSED:')
  for (const [kind, data] of Object.entries(report.browsers)) {
    const z200 = data.zoomLevels['200%']
    console.log(`- ${kind} v${data.version}:`)
    for (const [ws, m] of Object.entries(z200)) {
      if (ws === 'nativeZoom') continue
      console.log(`  * ${ws}: dpr=${m.layout.dpr}, viewport=${m.layout.innerWidth}x${m.layout.innerHeight}, overflow=${m.layout.horizontalOverflow}, headerH=${m.layout.headerHeight}px, scroll=${JSON.stringify(m.scroll)}`)
    }
  }
}

const vite = await startVite()
try {
  await runSuite()
} finally {
  vite.kill('SIGTERM')
}
