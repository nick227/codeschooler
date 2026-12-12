import { describe, expect, it } from 'vitest'
import { linkProjectModules } from '../linker'
import { TIP_CALCULATOR_PROJECT_ID, tipCalculatorEntryForChallenge } from '../tipCalculatorStarter'
import { resolveProjectEvaluationSource } from '../resolveSource'
import { VirtualFileSystem, type ProjectFileEntry } from '../vfs'

const solvedCalc = `export function calculateTotal(bill, tipRate) {
  return bill + bill * tipRate;
}

export function validateTipInputs(bill, tipRate) {
  if (!Number.isFinite(bill) || bill < 0) {
    return { ok: false, error: "invalid-bill" };
  }
  if (!Number.isFinite(tipRate) || tipRate < 0 || tipRate > 1) {
    return { ok: false, error: "invalid-rate" };
  }
  return { ok: true };
}

export function tipBreakdown(bill, tipRate) {
  const tip = bill * tipRate;
  return { tip, total: bill + tip };
}

export function demoBreakdown() {
  return tipBreakdown(40, 0.25);
}

export function renderTipReceipt(bill, tipRate) {
  const tip = bill * tipRate;
  const total = bill + tip;
  const root = document.getElementById("preview-root");
  const receipt = document.createElement("p");
  receipt.id = "tip-receipt";
  receipt.textContent = "Tip: $" + tip + " / Total: $" + total;
  root.appendChild(receipt);
  return receipt.textContent;
}

export function demoTipReceipt() {
  renderTipReceipt(20, 0.2);
  const el = document.getElementById("tip-receipt");
  return el ? el.textContent : null;
}
`

function solvedFiles(): ProjectFileEntry[] {
  return [
    { path: '/index.html', content: '<!doctype html><body><div id="preview-root"></div></body>' },
    { path: '/styles.css', content: 'body{}' },
    { path: '/js/calc.js', content: solvedCalc },
    {
      path: '/js/main.js',
      content: `import { validateTipInputs, tipBreakdown, renderTipReceipt } from './calc.js';
export function boot() { return typeof validateTipInputs + typeof tipBreakdown + typeof renderTipReceipt; }
`,
    },
  ]
}

describe('Tip Calculator pilot parity', () => {
  it('exposes module exports for worker Judgment after linking', () => {
    const vfs = new VirtualFileSystem(solvedFiles())
    const entry = tipCalculatorEntryForChallenge('js-project-tip-total-001')
    const linked = linkProjectModules(vfs, entry.entryPath)
    const total = new Function(`${linked.source}; return calculateTotal(20, 0.2);`)()
    const validation = new Function(`${linked.source}; return validateTipInputs(20, 0.2);`)()
    const breakdown = new Function(`${linked.source}; return tipBreakdown(20, 0.2);`)()
    expect(total).toBe(24)
    expect(validation).toEqual({ ok: true })
    expect(breakdown).toEqual({ tip: 4, total: 24 })
  })

  it('resolveProjectEvaluationSource is stable for the pilot project id', () => {
    const linked = resolveProjectEvaluationSource(
      TIP_CALCULATOR_PROJECT_ID,
      'js-project-tip-validate-002',
      solvedFiles(),
    )
    expect(linked.entryPath).toBe('/js/calc.js')
    expect(linked.modulePaths).toContain('/js/calc.js')
  })
})
