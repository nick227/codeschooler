import type { TypeScriptEnvironment } from './libFiles'

/**
 * TypeScript parity corpus (docs/39). Each case must produce the same compiler
 * error codes and the same check results in every host: Node (packages/evaluators),
 * the server's QuickJS (apps/server/src/services/typescript-parity.test.ts), and
 * real Chromium and Firefox through the workspace (apps/web/e2e/typescript-parity.spec.ts).
 * The compiler version is pinned, so compiler messages match exactly too.
 */
export interface TypeScriptParityCase {
  id: string
  environment: TypeScriptEnvironment
  source: string
  /** Check objects in content-schema form. */
  checks: Array<Record<string, unknown>>
  /** Compiler error codes in the learner's code, without type tests. */
  expectedCodes: number[]
  /** One status per check, in order. */
  expectedStatuses: Array<'passed' | 'failed'>
}

export const TYPESCRIPT_PARITY_CASES: TypeScriptParityCase[] = [
  {
    id: 'well-typed',
    environment: 'worker',
    source: [
      'type Shape = { kind: "circle"; radius: number } | { kind: "square"; side: number }',
      'function area(shape: Shape): number {',
      '  switch (shape.kind) {',
      '    case "circle": return Math.round(Math.PI * shape.radius ** 2)',
      '    case "square": return shape.side ** 2',
      '    default: { const unreachable: never = shape; return unreachable }',
      '  }',
      '}',
      'function firstOr<T>(items: T[], fallback: T): T { return items[0] ?? fallback }',
    ].join('\n'),
    checks: [
      { type: 'typeCheck' },
      { type: 'functionReturns', name: 'area', args: [{ kind: 'square', side: 3 }], value: 9 },
      { type: 'functionReturns', name: 'firstOr', args: [[], 'none'], value: 'none' },
    ],
    expectedCodes: [],
    expectedStatuses: ['passed', 'passed', 'passed'],
  },
  {
    id: 'type-error-still-runs',
    environment: 'worker',
    source: "function label(count: number): number {\n  return count + ' items'\n}",
    checks: [
      { type: 'typeCheck' },
      { type: 'functionReturns', name: 'label', args: [3], value: '3 items' },
    ],
    expectedCodes: [2322],
    expectedStatuses: ['failed', 'passed'],
  },
  {
    id: 'type-tests-reject-misuse',
    environment: 'worker',
    source: 'function formatPrice(cents: any): string {\n  return "$" + (cents / 100).toFixed(2)\n}',
    checks: [
      { type: 'typeCheck', typeTests: "// @ts-expect-error a price must be a number\nformatPrice('12')" },
      { type: 'functionReturns', name: 'formatPrice', args: [1250], value: '$12.50' },
    ],
    expectedCodes: [],
    expectedStatuses: ['failed', 'passed'],
  },
  {
    id: 'strict-null-checks',
    environment: 'worker',
    source: 'function initial(name?: string): string {\n  return name.charAt(0)\n}',
    checks: [
      { type: 'typeCheck' },
      { type: 'functionReturns', name: 'initial', args: ['Ada'], value: 'A' },
    ],
    expectedCodes: [18048],
    expectedStatuses: ['failed', 'passed'],
  },
  {
    id: 'emitted-runtime-features',
    environment: 'worker',
    source: [
      'enum Level { Low = 1, High = 3 }',
      'class Counter {',
      '  private count = 0',
      '  constructor(private readonly step: number) {}',
      '  next(): number { this.count += this.step; return this.count }',
      '}',
      'const COLORS = ["red", "green"] as const',
      'type Color = (typeof COLORS)[number]',
      'function twice(): number { const counter = new Counter(Level.High); counter.next(); return counter.next() }',
      'function isColor(value: string): value is Color { return (COLORS as readonly string[]).includes(value) }',
    ].join('\n'),
    checks: [
      { type: 'typeCheck' },
      { type: 'functionReturns', name: 'twice', value: 6 },
      { type: 'functionReturns', name: 'isColor', args: ['green'], value: true },
    ],
    expectedCodes: [],
    expectedStatuses: ['passed', 'passed', 'passed'],
  },
  {
    id: 'dom-environment',
    environment: 'dom',
    source: [
      'function badge(text: string): string {',
      '  const element: HTMLSpanElement = document.createElement("span")',
      '  element.textContent = text',
      '  return element.textContent ?? ""',
      '}',
    ].join('\n'),
    checks: [
      { type: 'typeCheck' },
      { type: 'functionReturns', name: 'badge', args: ['new'], value: 'new' },
    ],
    expectedCodes: [],
    expectedStatuses: ['passed', 'passed'],
  },
]

/** A challenge for a parity case, in the shape content-schema and the API use. */
export function typeScriptParityChallenge(parityCase: TypeScriptParityCase) {
  return {
    id: `ts-parity-${parityCase.id}`,
    revision: 1,
    language: 'typescript' as const,
    title: `TypeScript parity: ${parityCase.id}`,
    instruction: 'Run the TypeScript parity case.',
    starterCode: parityCase.source,
    skills: ['typescript.types'],
    guidance: 'independent',
    checks: parityCase.checks,
    hints: [],
    reward: { xp: 0 },
    requiresRun: false,
    runtime: {
      environment: parityCase.environment,
      timeoutMs: 4000,
      maxOutputBytes: 32768,
      capabilities: { network: false as const, storage: false as const, timers: false, dom: parityCase.environment === 'dom' },
    },
  }
}
