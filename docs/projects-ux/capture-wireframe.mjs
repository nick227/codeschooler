import { createRequire } from 'node:module'
const require=createRequire(new URL('../../apps/web/package.json',import.meta.url))
const {chromium,firefox}=require('@playwright/test')
for(const [name,engine] of [['chromium',chromium],['firefox',firefox]]){
const browser=await engine.launch();const page=await browser.newPage()
for(const width of [1440,1024,390]){
await page.setViewportSize({width,height:900});await page.goto(new URL('./wireframe.html',import.meta.url).href)
await page.screenshot({path:`docs/projects-ux/assets/proposal-${name}-${width}.png`,fullPage:true})
}
await page.setViewportSize({width:1440,height:900});await page.reload();await page.getByRole('button',{name:'Files ▾'}).click();await page.screenshot({path:`docs/projects-ux/assets/proposal-${name}-files.png`,fullPage:true})
await browser.close()
}
