/**
 * MR03 — QuickJS Execution uses the shared minimal-DOM prelude from
 * packages/language-javascript (same factory as Vitest installMinimalDom).
 */
import { describe, expect, it } from 'vitest'
import type { Challenge } from '@code-trainer/content-schema'
import { MINIMAL_DOM_FACTORY, minimalDomPrelude } from '@code-trainer/language-javascript'
import { AuthoritativeEvaluationService } from './AuthoritativeEvaluationService'

const domChallenge = {
  id: 'mr03-dom-parity',
  revision: 1,
  language: 'javascript',
  title: 'Status',
  instruction: 'status',
  starterCode: '',
  skills: ['javascript.dom_selection'],
  guidance: 'supported',
  hints: [],
  reward: { xp: 10 },
  requiresRun: true,
  runtime: {
    environment: 'dom',
    timeoutMs: 2000,
    maxOutputBytes: 16384,
    capabilities: { network: false, storage: false, dom: true, timers: false },
  },
  checks: [{ type: 'outputEquals', value: 'idle' }],
  authoring: {
    referenceSolution: 'console.log("idle")',
    acceptedSolutions: [{ name: 'ok', source: 'console.log("idle")' }],
    rejectedSolutions: [{ name: 'bad', source: 'console.log("ready")' }],
  },
} as Challenge

describe('MR03 minimal-DOM QuickJS parity', () => {
  const service = new AuthoritativeEvaluationService()

  it('prelude embeds the shared factory', () => {
    expect(minimalDomPrelude()).toContain(MINIMAL_DOM_FACTORY)
  })

  it('grades a DOM Challenge that creates #status under #preview-root', async () => {
    const source = `
      const root = document.getElementById("preview-root");
      const status = document.createElement("p");
      status.id = "status";
      status.textContent = "idle";
      root.appendChild(status);
      console.log(status.textContent);
    `
    const result = await service.check(source, domChallenge, source)
    expect(result.complete).toBe(true)
    expect(result.execution.logs).toEqual(['idle'])
  })

  it('grades className via setAttribute("class") from the shared factory', async () => {
    const challenge = {
      ...domChallenge,
      id: 'mr03-classname',
      checks: [{ type: 'outputEquals', value: 'panel' }],
    } as Challenge
    const source = `
      const root = document.getElementById("preview-root");
      const card = document.createElement("div");
      card.id = "card";
      card.setAttribute("class", "panel");
      root.appendChild(card);
      console.log(card.className);
    `
    const result = await service.check(source, challenge, source)
    expect(result.complete).toBe(true)
  })
})
