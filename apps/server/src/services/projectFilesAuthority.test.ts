import { describe, expect, it } from 'vitest'
import { getChallenge } from '@code-trainer/learning-engine'
import {
  resolveProjectEvaluationSource,
  TIP_CALCULATOR_PROJECT_ID,
} from '@code-trainer/project-runtime'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'

const solvedCalc = `export function calculateTotal(bill, tipRate) {
  return bill + bill * tipRate;
}

export function validateTipInputs(bill, tipRate) {
  if (!Number.isFinite(bill) || bill < 0) return { ok: false, error: "invalid-bill" };
  if (!Number.isFinite(tipRate) || tipRate < 0 || tipRate > 1) return { ok: false, error: "invalid-rate" };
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

describe('Projects V2 authoritative file linking', () => {
  const files = [{ path: '/js/calc.js', content: solvedCalc }]
  const service = new AuthoritativeEvaluationService()

  it('QuickJS Judgment passes tip total checks from linked project files', async () => {
    const challenge = getChallenge('js-project-tip-total-001')
    expect(challenge).toBeTruthy()
    const linked = resolveProjectEvaluationSource(TIP_CALCULATOR_PROJECT_ID, challenge!.id, files)
    const result = await service.check(linked.source, challenge!)
    expect(result.complete).toBe(true)
    expect(result.outcomes.every((outcome) => outcome.passed)).toBe(true)
  })

  it('QuickJS + minimal DOM passes receipt checks for the supported pilot subset', async () => {
    const challenge = getChallenge('js-project-tip-receipt-004')
    expect(challenge).toBeTruthy()
    const linked = resolveProjectEvaluationSource(TIP_CALCULATOR_PROJECT_ID, challenge!.id, files)
    const result = await service.check(linked.source, challenge!, linked.source)
    expect(result.complete).toBe(true)
    expect(result.outcomes.every((outcome) => outcome.passed)).toBe(true)
  })
})
