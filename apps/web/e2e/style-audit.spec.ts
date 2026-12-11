import { test } from '@playwright/test'
import { readFileSync } from 'node:fs'

for (const width of [1440, 390]) {
  test(`temporary CSS audit ${width}`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 })
    await page.route('**/auth/me', route => route.fulfill({ status: 401, body: '{}' }))
    await page.route('**/admin/**', route => route.request().resourceType() === 'fetch' ? route.fulfill({ json: { data: [], total: 0 } }) : route.continue())
    await page.route('**/quiz-sets/style-audit', route => route.fulfill({ json: { data: { id: 'style-audit', title: 'Variables', questions: [{ id: 'q', type: 'multiple-choice', prompt: 'Choose a value', options: [{ id: 'a', label: 'One' }] }] } } }))
    await page.route('**/challenges/style-audit', route => route.fulfill({ json: { data: { id: 'style-audit', revision: 1, language: 'javascript', title: 'Create a Score', instruction: 'Create a variable.', starterCode: '', skills: [], guidance: 'guided', checks: [], reward: { xp: 20 } } } }))
    await page.route('**/sections/getting-started', route => route.fulfill({ json: { data: { title: 'Getting Started', lessons: [] } } }))
    for (const url of ['/', '/profile', '/admin/content', '/admin/content/new', '/knowledge/quiz/style-audit', '/learn/javascript-fundamentals/getting-started/style-audit']) {
      await page.goto(url)
      await page.waitForTimeout(500)
      await page.evaluate(() => document.fonts.ready)
      const result = await page.evaluate(async (oldCSS) => {
        const props = ['display', 'color', 'backgroundColor', 'fontSize', 'fontWeight', 'lineHeight', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'gap', 'borderRadius', 'borderTopWidth', 'borderTopColor', 'alignItems', 'flexDirection']
        const nodes = Array.from(document.querySelectorAll('main *, .workspace-page *, .site-header *')).filter(n=> n instanceof HTMLElement && n.getBoundingClientRect().width > 0)
        const snapshot = () => nodes.map(n=> { const style=getComputedStyle(n); const b=n.getBoundingClientRect();return { styles: Object.fromEntries(props.map(p=>[p,style[p as keyof CSSStyleDeclaration]])), box:[b.x,b.y,b.width,b.height].map(v=>Math.round(v*100)/100) } })
        const before=snapshot()
        const classes=nodes.map(n=>n.getAttribute('class'))
        const aliases: Record<string,string>={'item-title':'section-name','item-copy':'lesson-copy','item-status':'lesson-status','catalog-items':'lesson-list','sr-only':'catalog-sr-only','page-frame':'catalog-page','studio-heading':'catalog-heading','studio-columns':'lesson-map','studio-context':'section-intro','studio-eyebrow':'section-index','studio-content':'catalog-main','studio-nav-label':'catalog-filter-label','studio-navigation':'catalog-section-nav','studio-section-link':'catalog-section-link','studio-nav-icon':'section-num'}
        for(const n of nodes){for(const [now,old] of Object.entries(aliases))if(n.classList.contains(now))n.classList.add(old);if(n.classList.contains('ui-field'))n.classList.add(n.tagName==='SELECT'?'admin-select':n.tagName==='TEXTAREA'?'admin-textarea':'admin-input')}
        const sheets=Array.from(document.styleSheets).filter(sheet=>(sheet.ownerNode as HTMLElement)?.dataset?.viteDevId?.endsWith('/src/index.css'))
        sheets.forEach(s=>s.disabled=true)
        const style=document.createElement('style');style.textContent=oldCSS;document.head.append(style)
        await new Promise(requestAnimationFrame)
        const after=snapshot()
        const changes=before.flatMap((a,i)=> JSON.stringify(a)!==JSON.stringify(after[i])?[{node:nodes[i].tagName+'.'+classes[i], current:a, original:after[i]}]:[])
        style.remove();sheets.forEach(s=>s.disabled=false);nodes.forEach((n,i)=>{if(classes[i]!==null)n.setAttribute('class',classes[i]!);else n.removeAttribute('class')})
        return changes
      },readFileSync('/tmp/codeschooled-index-before.css','utf8'))
      console.log(JSON.stringify({url,width,changes:result.map(c=>({node:c.node,styles:Object.fromEntries(Object.entries(c.current.styles).filter(([k,v])=>v!==c.original.styles[k]).map(([k,v])=>[k,[v,c.original.styles[k]]])),boxes:JSON.stringify(c.current.box)!==JSON.stringify(c.original.box)?[c.current.box,c.original.box]:null}))}))
    }
  })
}
