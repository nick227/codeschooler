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

/**
 * A small TypeScript project, judged the same way in Node and in the server's
 * QuickJS isolate. The check file is JavaScript and imports `../js/client.js`,
 * which the linker resolves to client.ts once it is compiled.
 */
export const TYPESCRIPT_PROJECT_PARITY = {
  definition: {
    projectId: 'ts-project-parity',
    entry: { html: '/index.html', js: '/js/main.ts', css: [] as string[] },
    capabilities: { virtualApi: false, storage: false as const, timers: false, network: false as const },
    checkFiles: [
      {
        path: '/__checks__/app.js',
        content: [
          "import { loadTickets } from '../js/client.js';",
          "import { openCount } from '../js/store.js';",
          'const respond = (status, body) => async () => ({ ok: status < 400, status, json: async () => body });',
          'export async function validTickets() {',
          "  const result = await loadTickets(respond(200, [{ id: 'T-1', status: 'open' }, { id: 'T-2', status: 'resolved' }]));",
          '  return result.ok ? openCount(result.value) : result.error;',
          '}',
          'export async function rejectsBadData() {',
          "  const result = await loadTickets(respond(200, [{ id: 3, status: 'open' }]));",
          "  return result.ok ? 'accepted' : result.error;",
          '}',
          '',
        ].join('\n'),
      },
    ],
  },
  files: [
    { path: '/index.html', content: '<!doctype html><html><body><p id="count"></p><script type="module" src="/js/main.ts"></script></body></html>\n' },
    { path: '/js/types.ts', content: "export type Status = 'open' | 'resolved'\n\nexport interface Ticket {\n  id: string\n  status: Status\n}\n\nexport type Result<T> = { ok: true; value: T } | { ok: false; error: string }\n" },
    {
      path: '/js/client.ts',
      content: [
        "import type { Result, Ticket } from './types.js'",
        '',
        'type FetchTickets = () => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>',
        '',
        'function isTicket(value: unknown): value is Ticket {',
        "  return typeof value === 'object' && value !== null",
        "    && 'id' in value && typeof value.id === 'string'",
        "    && 'status' in value && (value.status === 'open' || value.status === 'resolved')",
        '}',
        '',
        'export async function loadTickets(fetchTickets: FetchTickets): Promise<Result<Ticket[]>> {',
        '  const response = await fetchTickets()',
        "  if (!response.ok) return { ok: false, error: `Request failed with status ${response.status}` }",
        '  const data: unknown = await response.json()',
        "  if (!Array.isArray(data) || !data.every(isTicket)) return { ok: false, error: 'Ticket data is invalid' }",
        '  return { ok: true, value: data }',
        '}',
        '',
      ].join('\n'),
    },
    { path: '/js/store.ts', content: "import type { Ticket } from './types.js'\n\nexport function openCount(tickets: readonly Ticket[]): number {\n  return tickets.filter((ticket) => ticket.status === 'open').length\n}\n" },
    { path: '/js/main.ts', content: "import { openCount } from './store.js'\n\nconst count = document.querySelector('#count')\nif (count) count.textContent = String(openCount([]))\n" },
  ],
  challenge: {
    language: 'typescript' as const,
    requiresRun: false,
    runtime: { environment: 'dom' as const, timeoutMs: 2000, maxOutputBytes: 16384, capabilities: { network: false as const, storage: false as const, timers: false, dom: true } },
    checks: [
      { type: 'typeCheck' as const, typeTests: "import { loadTickets } from '/js/client.js'\n// @ts-expect-error loadTickets needs a fetch function\nloadTickets('nope')\n" },
      { type: 'functionReturns' as const, name: 'validTickets', args: [], value: 1 },
      { type: 'functionReturns' as const, name: 'rejectsBadData', args: [], value: 'Ticket data is invalid' },
    ],
  },
  /** Each wrong version replaces one file and fails exactly one check. */
  wrong: {
    looseTypes: { path: '/js/client.ts', failedCheck: 0, content: "export async function loadTickets(fetchTickets: any): Promise<any> {\n  const response = await fetchTickets()\n  const data = await response.json()\n  if (!Array.isArray(data) || data.some((item) => typeof item.id !== 'string')) return { ok: false, error: 'Ticket data is invalid' }\n  return { ok: true, value: data }\n}\n" },
    trustsData: { path: '/js/client.ts', failedCheck: 2, content: "import type { Result, Ticket } from './types.js'\n\nexport async function loadTickets(fetchTickets: () => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>): Promise<Result<Ticket[]>> {\n  const response = await fetchTickets()\n  if (!response.ok) return { ok: false, error: `Request failed with status ${response.status}` }\n  return { ok: true, value: (await response.json()) as Ticket[] }\n}\n" },
  },
}
