// UX01 evidence capture. Run from repo root with the isolated Vite server on 5178.
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
const require = createRequire(new URL('../../apps/web/package.json', import.meta.url))
const { chromium, firefox } = require('@playwright/test')
const output = process.env.PROJECT_UX_OUTPUT ?? 'docs/projects-ux'
mkdirSync(`${output}/assets`, {recursive:true})
const ids = ['tip-calculator','click-counter','form-builder','filtered-list','task-board','shopping-cart','expense-tracker','http-toolkit','auth-app','crud-app']
const fixtures = Object.fromEntries(ids.map(id => [id, JSON.parse(execFileSync('pnpm', ['exec','tsx','scripts/e2e-project-fixture.ts',`js-project-${id}`], {encoding:'utf8'}))]))
writeFileSync(`${output}/content-inventory.json`, JSON.stringify(Object.fromEntries(ids.map(id => { const f=fixtures[id]; return [id,{title:f.project.title,files:f.project.application.files?.map(f=>f.path),milestones:f.project.milestones.map(m=>({title:m.title,focusPaths:m.focusPaths,requirements:m.requirements,instruction:f.challenges[m.challengeId]?.instruction}))}] })),null,2)+'\n')
const results=[]
const engines = process.env.CHROME_EXECUTABLE ? [['chrome',chromium]] : process.env.PROJECT_UX_BROWSER === 'firefox' ? [['firefox',firefox]] : [['chromium',chromium],['firefox',firefox]]
for (const [name,engine] of engines) {
 const browser=await engine.launch(process.env.CHROME_EXECUTABLE ? {executablePath:process.env.CHROME_EXECUTABLE} : {})
 for (const id of ids.filter(id => !process.env.PROJECT_UX_APP || id === process.env.PROJECT_UX_APP)) {
  const f=fixtures[id]
  const priority = ['shopping-cart','crud-app','http-toolkit'].includes(id)
  const sizes = process.env.PROJECT_UX_PANELS ? [[390,844]] : process.env.PROJECT_UX_ALL_SIZES ? [[1440,900],[1024,768],[390,844], ...(priority ? [[1280,800],[1920,1080]] : [])] : priority ? [[1440,900],[1280,800],[1024,768],[390,844]] : [[1440,900]]
  for (const [width,height] of sizes) {
   const page=await browser.newPage({viewport:{width,height}})
   await page.route('**/auth/me',r=>r.fulfill({status:401,body:'{}'}))
   await page.route('**/telemetry**',r=>r.fulfill({status:204,body:''}))
   await page.route(`**/projects/${f.project.id}`,r=>r.fulfill({json:{data:f.project}}))
   await page.route('**/challenges/*',r=>{ const key=decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop()); return r.fulfill({json:{data:f.challenges[key]}}) })
   await page.goto(`http://127.0.0.1:5178/projects/v2/${f.project.id}`)
   await page.locator('.cm-content').waitFor()
   await page.locator('.project-preview__status.is-ready').waitFor({state:'attached'})
   await page.evaluate(()=>document.fonts.ready)
   const geometry=await page.evaluate(()=>Object.fromEntries(['.project-workspace-layout','.is-guide','.is-files','.is-editor','.is-preview','.project-action-dock'].map(s=>{const e=document.querySelector(s);if(!e)return [s,null];const r=e.getBoundingClientRect();return [s,{x:r.x,width:r.width,height:r.height,scrollWidth:e.scrollWidth,visible:!!r.width}]})))
   const file=`${name}-${id}-${width}.png`
   await page.screenshot({path:`${output}/assets/${file}`,fullPage:true})
   results.push({browser:name,version:browser.version(),id,width,height,file,geometry})
   if (process.env.PROJECT_UX_PANELS) {
     for (const panel of ['Guide','Preview']) {
       await page.getByRole('tab', {name:panel,exact:true}).click()
       await page.screenshot({path:`${output}/assets/${name}-${id}-${width}-${panel.toLowerCase()}.png`,fullPage:true})
     }
   }
   await page.close()
  }
 }
 await browser.close()
}
writeFileSync(`${output}/measurements${process.env.CHROME_EXECUTABLE ? '-chrome' : ''}${process.env.PROJECT_UX_PANELS ? '-panels' : ''}.json`,JSON.stringify(results,null,2)+'\n')
console.log(`Captured ${results.length * (process.env.PROJECT_UX_PANELS ? 3 : 1)} browser screenshots`)
