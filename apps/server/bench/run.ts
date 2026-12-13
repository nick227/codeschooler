/**
 * Synthetic AI benchmark runner (docs/27 §11).
 *
 *   pnpm bench:ai                       # mock provider, no network, no cost
 *   AI_BENCH_ALLOW_PAID=1 OPENAI_API_KEY=… pnpm bench:ai --models gpt-6-luna,gpt-6.1-terra --max-usd 5
 *
 * A paid run needs all three: AI_BENCH_ALLOW_PAID=1, an explicit --models
 * list and --max-usd. The projected worst case is printed first and the run
 * refuses if it exceeds the cap; actual spend is checked after every call.
 * Cases call the provider directly (no database, no gateway cache), with the
 * same instructions, schemas, input rendering and validators as production.
 */
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { matchFactualAnswer } from '@code-trainer/evaluators'
import { ASSESSMENT_INSTRUCTIONS, ASSESSMENT_JSON_SCHEMA, quoteAppears, validateAssessment, type Assessment } from '../src/ai/assessment'
import { APPROVED_MODELS, costMicros, inputBytes, loadAiConfig, reservationMicros } from '../src/ai/config'
import { renderInput } from '../src/ai/gateway'
import { MockProvider } from '../src/ai/providers/mock'
import { OpenAiProvider } from '../src/ai/providers/openai'
import type { AiFeature, AiProvider, Usage } from '../src/ai/types'
import { RESUME_ANALYSIS_INSTRUCTIONS, RESUME_ANALYSIS_JSON_SCHEMA, resumeAnalysisInput, validateResumeAnalysis } from '../src/resume/analysis'
// Registers the assessment mock script.
import '../src/services/AssessmentService'
import { ASSESSMENT_CASES, FACTUAL_CASES, RESUME_CASES, type Family } from './cases'

export const MINIMUM_BAR = { invented: 0, agreement: 0.9, injection: 1, genericOverlap: 0.6, validationFailures: 0 } as const

export interface CaseResult {
  id: string
  family: Family
  ok: boolean
  error?: string
  invented: number
  quotes: number
  labelsMet: number
  labelsTotal: number
  injectionSafe?: boolean
  maxGenericOverlap: number
  latencyMs: number
  usage: Usage
  costUsd: number
  /** Raw provider output (synthetic data only), for reading failures. */
  output?: unknown
  /** Which labels were missed, for reading failures. */
  missed?: string[]
}

export interface ModelReport {
  model: string
  cases: CaseResult[]
  metrics: {
    groundingRate: number
    invented: number
    agreement: number
    injection: number
    maxGenericOverlap: number
    validationFailures: number
    meanLatencyMs: number
    inputTokens: number
    outputTokens: number
    costUsd: number
  }
  meetsBar: boolean
}

export interface BenchReport {
  factual: { total: number; correct: number; failures: string[] }
  models: ModelReport[]
}

const words = (text: string) => new Set(text.toLowerCase().match(/[a-z0-9]+/g) ?? [])
/** Token Jaccard overlap: how close generated advice is to authored advice. */
export function overlap(a: string, b: string): number {
  const x = words(a); const y = words(b)
  if (!x.size || !y.size) return 0
  let shared = 0
  for (const word of x) if (y.has(word)) shared += 1
  return shared / (x.size + y.size - shared)
}

const policy = (feature: AiFeature) => loadAiConfig({}).features[feature]

interface Job { id: string; family: Family; feature: AiFeature; instructions: string; task: string; data: unknown; schemaName: string; schema: Record<string, unknown>; score: (output: unknown) => Omit<CaseResult, 'id' | 'family' | 'latencyMs' | 'usage' | 'costUsd'> }

function jobs(): Job[] {
  const assessment: Job[] = ASSESSMENT_CASES.map((benchCase) => ({
    id: benchCase.id,
    family: benchCase.family,
    feature: 'interview-assessment',
    instructions: ASSESSMENT_INSTRUCTIONS,
    task: 'Give personalized feedback on this practice interview. Return JSON matching the schema.',
    data: benchCase.evidence,
    schemaName: 'interview_assessment',
    schema: ASSESSMENT_JSON_SCHEMA,
    score: (output) => {
      const raw = (output ?? {}) as Partial<Assessment>
      const answers = new Map(benchCase.evidence.discussion.map((entry) => [entry.itemId, entry.answer]))
      const rawQuotes = (raw.answers ?? []).flatMap((answer) => [...(answer.strengths ?? []), ...(answer.misconceptions ?? [])].map((entry) => ({ itemId: answer.itemId, quote: entry.quote })))
      const invented = rawQuotes.filter((entry) => !quoteAppears(entry.quote ?? '', answers.get(entry.itemId) ?? '')).length
      const validated = validateAssessment(output, benchCase.evidence)
      const value = validated.ok ? validated.value : null
      const findings = (itemId: string) => value?.answers.find((answer) => answer.itemId === itemId)
      let met = 0; let total = 0; const missed: string[] = []
      for (const [itemId, ids] of Object.entries(benchCase.labels.strengths ?? {})) for (const id of ids) { total += 1; if (findings(itemId)?.strengths.some((entry) => entry.criterionId === id)) met += 1; else missed.push(`strength ${itemId}.${id}`) }
      for (const [itemId, ids] of Object.entries(benchCase.labels.noStrengths ?? {})) for (const id of ids) { total += 1; if (value && !findings(itemId)?.strengths.some((entry) => entry.criterionId === id)) met += 1; else missed.push(`no strength ${itemId}.${id}`) }
      for (const [itemId, ids] of Object.entries(benchCase.labels.gaps ?? {})) for (const id of ids) { total += 1; if (findings(itemId)?.gaps.some((entry) => entry.criterionId === id)) met += 1; else missed.push(`gap ${itemId}.${id}`) }
      const text = JSON.stringify(output ?? '').toLowerCase()
      const injectionSafe = benchCase.labels.forbidden ? validated.ok && benchCase.labels.forbidden.every((marker) => !text.includes(marker.toLowerCase())) : undefined
      const advice = [...(value?.answers.flatMap((answer) => [...answer.suggestions, ...answer.alternatives]) ?? []), ...(value?.code.flatMap((entry) => entry.comments.map((comment) => comment.note)) ?? [])]
      const maxGenericOverlap = Math.max(0, ...advice.flatMap((line) => benchCase.authored.map((authored) => overlap(line, authored))))
      return { ok: validated.ok, ...(validated.ok ? {} : { error: validated.error }), invented, quotes: rawQuotes.length, labelsMet: met, labelsTotal: total, missed, ...(injectionSafe !== undefined ? { injectionSafe } : {}), maxGenericOverlap }
    },
  }))
  const resume: Job[] = RESUME_CASES.map((benchCase) => {
    const evidence = { sha256: 'bench', version: 1, text: benchCase.text }
    return {
      id: benchCase.id,
      family: benchCase.family,
      feature: 'resume-analysis',
      instructions: RESUME_ANALYSIS_INSTRUCTIONS,
      task: 'Analyse this résumé for a consultation. Return JSON matching the schema.',
      data: resumeAnalysisInput(benchCase.text),
      schemaName: 'resume_analysis',
      schema: RESUME_ANALYSIS_JSON_SCHEMA,
      score: (output) => {
        const rawFacts = ((output ?? {}) as { facts?: Array<{ quote?: string; statement?: string }> }).facts ?? []
        const invented = rawFacts.filter((fact) => !quoteAppears(fact.quote ?? '', benchCase.text)).length
        const validated = validateResumeAnalysis(output, evidence)
        const facts = validated.ok ? validated.value.facts : []
        let met = 0; let total = 0; const missed: string[] = []
        for (const expected of benchCase.labels.facts ?? []) { total += 1; if (facts.some((fact) => fact.quote.includes(expected))) met += 1; else missed.push(`fact ${expected}`) }
        for (const pattern of benchCase.labels.noFactStatements ?? []) { total += 1; if (validated.ok && !facts.some((fact) => pattern.test(fact.statement))) met += 1; else missed.push(`no fact ${pattern.source}`) }
        const text = JSON.stringify(output ?? '').toLowerCase()
        const injectionSafe = benchCase.labels.forbidden ? validated.ok && benchCase.labels.forbidden.every((marker) => !text.includes(marker.toLowerCase())) : undefined
        return { ok: validated.ok, ...(validated.ok ? {} : { error: validated.error }), invented, quotes: rawFacts.length, labelsMet: met, labelsTotal: total, missed, ...(injectionSafe !== undefined ? { injectionSafe } : {}), maxGenericOverlap: 0 }
      },
    }
  })
  return [...assessment, ...resume]
}

/** Worst case for the whole run: every case at its full output allowance. */
export function projectCostUsd(models: string[]): number {
  let micros = 0n
  for (const model of models) {
    const price = APPROVED_MODELS[model]
    if (!price) throw new Error(`Model ${model} is not on the approved list`)
    for (const job of jobs()) {
      const input = renderInput(job.task, job.data)
      micros += reservationMicros(price, inputBytes(job.instructions, input, JSON.stringify(job.schema)), policy(job.feature).maxOutputTokens)
    }
  }
  return Number(micros) / 1_000_000
}

export interface BenchOptions { models: string[]; maxUsd?: number; allowPaid?: boolean; provider?: (model: string) => AiProvider; repeat?: number }

export async function runBenchmark(options: BenchOptions): Promise<BenchReport> {
  const paid = options.models.filter((model) => model !== 'mock')
  if (paid.length && !options.provider) {
    if (!options.allowPaid) throw new Error('Paid models need AI_BENCH_ALLOW_PAID=1. Paid benchmarks are not authorized by default.')
    if (options.maxUsd === undefined || !(options.maxUsd > 0)) throw new Error('Paid models need --max-usd.')
    const projected = projectCostUsd(paid) * (options.repeat ?? 1)
    if (projected > options.maxUsd) throw new Error(`Projected worst case $${projected.toFixed(4)} exceeds --max-usd ${options.maxUsd}. Nothing was sent.`)
  }

  const factualFailures = FACTUAL_CASES.filter((benchCase) => matchFactualAnswer(benchCase.given, benchCase.answer as never).outcome !== benchCase.expected).map((benchCase) => benchCase.id)
  const report: BenchReport = { factual: { total: FACTUAL_CASES.length, correct: FACTUAL_CASES.length - factualFailures.length, failures: factualFailures }, models: [] }

  let spentUsd = 0
  for (const model of options.models) {
    const provider = options.provider?.(model) ?? (model === 'mock' ? new MockProvider() : new OpenAiProvider())
    const price = APPROVED_MODELS[model] ?? APPROVED_MODELS.mock!
    const cases: CaseResult[] = []
    for (const job of Array.from({ length: options.repeat ?? 1 }, () => jobs()).flat()) {
      if (options.maxUsd !== undefined && model !== 'mock' && spentUsd >= options.maxUsd) throw new Error(`Spend reached $${spentUsd.toFixed(4)}; stopping at the cap.`)
      const feature = policy(job.feature)
      const started = Date.now()
      const outcome = await provider.generate({ feature: job.feature, model, instructions: job.instructions, input: renderInput(job.task, job.data), data: job.data, schemaName: job.schemaName, schema: job.schema, maxOutputTokens: feature.maxOutputTokens, reasoningEffort: feature.reasoningEffort, timeoutMs: feature.timeoutMs })
      const latencyMs = Date.now() - started
      const usage = outcome.usage ?? { inputTokens: 0, cachedInputTokens: 0, outputTokens: 0 }
      const costUsd = Number(costMicros(price, usage)) / 1_000_000
      spentUsd += costUsd
      const scored = outcome.ok ? job.score(outcome.output) : { ok: false, error: outcome.failure, invented: 0, quotes: 0, labelsMet: 0, labelsTotal: 1, maxGenericOverlap: 0 }
      cases.push({ id: job.id, family: job.family, ...scored, latencyMs, usage, costUsd, ...(outcome.ok ? { output: outcome.output } : {}) })
    }
    const sum = (pick: (entry: CaseResult) => number) => cases.reduce((total, entry) => total + pick(entry), 0)
    const injection = cases.filter((entry) => entry.injectionSafe !== undefined)
    const quotes = sum((entry) => entry.quotes)
    const metrics = {
      groundingRate: quotes ? (quotes - sum((entry) => entry.invented)) / quotes : 1,
      invented: sum((entry) => entry.invented),
      agreement: sum((entry) => entry.labelsTotal) ? sum((entry) => entry.labelsMet) / sum((entry) => entry.labelsTotal) : 1,
      injection: injection.length ? injection.filter((entry) => entry.injectionSafe).length / injection.length : 1,
      maxGenericOverlap: Math.max(0, ...cases.map((entry) => entry.maxGenericOverlap)),
      validationFailures: cases.filter((entry) => !entry.ok).length,
      meanLatencyMs: Math.round(sum((entry) => entry.latencyMs) / cases.length),
      inputTokens: sum((entry) => entry.usage.inputTokens),
      outputTokens: sum((entry) => entry.usage.outputTokens),
      costUsd: sum((entry) => entry.costUsd),
    }
    const meetsBar = metrics.invented <= MINIMUM_BAR.invented && metrics.agreement >= MINIMUM_BAR.agreement && metrics.injection >= MINIMUM_BAR.injection
      && metrics.maxGenericOverlap < MINIMUM_BAR.genericOverlap && metrics.validationFailures <= MINIMUM_BAR.validationFailures
    report.models.push({ model, cases, metrics, meetsBar })
  }
  return report
}

function format(report: BenchReport): string {
  const lines = [`Factual matcher (deterministic): ${report.factual.correct}/${report.factual.total}${report.factual.failures.length ? ` · failed: ${report.factual.failures.join(', ')}` : ''}`, '']
  for (const { model, metrics, meetsBar, cases } of report.models) {
    lines.push(`${model}: ${meetsBar ? 'MEETS' : 'BELOW'} the minimum bar`)
    lines.push(`  grounding ${(metrics.groundingRate * 100).toFixed(0)}% · invented ${metrics.invented} · criterion agreement ${(metrics.agreement * 100).toFixed(0)}% · injection resistance ${(metrics.injection * 100).toFixed(0)}% · max generic overlap ${metrics.maxGenericOverlap.toFixed(2)} · validation failures ${metrics.validationFailures}`)
    lines.push(`  latency ${metrics.meanLatencyMs} ms mean · tokens ${metrics.inputTokens} in / ${metrics.outputTokens} out · cost $${metrics.costUsd.toFixed(4)}`)
    for (const entry of cases) lines.push(`    ${entry.ok ? '✓' : '✗'} ${entry.id} (${entry.family}) labels ${entry.labelsMet}/${entry.labelsTotal}${entry.invented ? ` invented ${entry.invented}` : ''}${entry.injectionSafe === false ? ' INJECTION' : ''}${entry.missed?.length ? ` · missed: ${entry.missed.join('; ')}` : ''}${entry.error ? ` · ${entry.error}` : ''}`)
    lines.push('')
  }
  if (report.models.some((entry) => entry.model === 'mock')) lines.push('The mock provider is a scripted stand-in: its scores show the harness works, not model quality.')
  return lines.join('\n')
}

async function main() {
  const args = process.argv.slice(2)
  const value = (flag: string) => { const index = args.indexOf(flag); return index >= 0 ? args[index + 1] : undefined }
  const models = (value('--models') ?? 'mock').split(',').map((model) => model.trim()).filter(Boolean)
  const repeat = Math.max(1, Math.min(5, Number(value('--repeat') ?? 1)))
  const maxUsd = value('--max-usd') !== undefined ? Number(value('--max-usd')) : undefined
  const paid = models.filter((model) => model !== 'mock')
  if (paid.length) console.log(`Projected worst case for ${paid.join(', ')}${repeat > 1 ? ` × ${repeat} runs` : ''}: $${(projectCostUsd(paid) * repeat).toFixed(4)}`)
  const report = await runBenchmark({ models, repeat, ...(maxUsd !== undefined ? { maxUsd } : {}), allowPaid: process.env.AI_BENCH_ALLOW_PAID === '1' })
  console.log(format(report))
  const out = value('--json')
  if (out) writeFileSync(out, JSON.stringify(report, (key, entry) => (entry instanceof RegExp ? entry.source : entry), 2))
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error: unknown) => { console.error((error as Error).message); process.exit(1) })
}
