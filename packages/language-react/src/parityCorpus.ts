/**
 * React parity set (docs/40). Each case must produce the same compiler error
 * codes, the same check results and the same first failure message in every
 * host: Node with the minimal document (packages/evaluators react.test.ts),
 * the server's QuickJS (apps/server/src/services/react-parity.test.ts), and
 * real Chromium and Firefox through the workspace
 * (apps/web/e2e/react-parity.spec.ts).
 */
export interface ReactParityCase {
  id: string
  source: string
  /** Check objects in content-schema form. */
  checks: Array<Record<string, unknown>>
  /** Compiler error codes in the learner's code, without type tests. */
  expectedCodes: number[]
  /** One status per check, in order. */
  expectedStatuses: Array<'passed' | 'failed'>
  /** The detail of each failed check, in order; null for checks that pass. */
  expectedDetails: Array<string | null>
}

const COUNTER = `import { useState } from 'react'

function Counter({ label, step = 1 }: { label: string; step?: number }) {
  const [count, setCount] = useState(0)
  return (
    <section>
      <h2>{label}</h2>
      <p>Count: {count}</p>
      <button onClick={() => setCount((current) => current + step)}>Add</button>
      <button onClick={() => setCount(0)} disabled={count === 0}>Reset</button>
    </section>
  )
}`

const COUNTER_CHECKS = [
  {
    type: 'typeCheck',
    label: 'Counter requires a label',
    typeTests: '// @ts-expect-error label is required\nconst missing = <Counter />\nconst ok = <Counter label="Clicks" step={2} />',
  },
  {
    type: 'renders',
    label: 'Add increases the count by the step',
    component: 'Counter',
    props: { label: 'Clicks', step: 2 },
    steps: [{ click: { role: 'button', name: 'Add' } }, { click: { role: 'button', name: 'Add' } }],
    expect: [{ hasText: { role: 'heading', equals: 'Clicks' } }, { hasText: { role: 'paragraph', equals: 'Count: 4' } }],
  },
  {
    type: 'renders',
    label: 'Reset is disabled at zero and resets the count',
    component: 'Counter',
    props: { label: 'Clicks' },
    steps: [
      { expect: [{ isDisabled: { role: 'button', name: 'Reset', equals: true } }] },
      { click: { role: 'button', name: 'Add' } },
      { click: { role: 'button', name: 'Reset' } },
    ],
    expect: [{ hasText: { role: 'paragraph', equals: 'Count: 0' } }],
  },
]

const TIMER = `import { useEffect, useState } from 'react'

function Timer({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    const id = setInterval(() => setLeft((current) => Math.max(0, current - 1)), 1000)
    return () => clearInterval(id)
  }, [])
  return <p>{left === 0 ? 'Done' : left + ' s left'}</p>
}`

const TIMER_CHECK = {
  type: 'renders',
  label: 'The timer counts down and stops its interval on unmount',
  component: 'Timer',
  props: { seconds: 3 },
  steps: [
    { wait: 2000 },
    { expect: [{ hasText: { role: 'paragraph', equals: '1 s left' } }] },
    { wait: 1000 },
    { expect: [{ hasText: { role: 'paragraph', equals: 'Done' } }] },
    { unmount: true },
  ],
  expect: [{ activeTimers: 0 }],
}

const ADD_ITEM = `import { useState, type FormEvent } from 'react'

function AddItem({ onAdd }: { onAdd: (name: string) => void }) {
  const [name, setName] = useState('')
  function submit(event: FormEvent) {
    event.preventDefault()
    if (name.trim() === '') return
    onAdd(name.trim())
    setName('')
  }
  return (
    <form onSubmit={submit}>
      <label htmlFor="item">Item</label>
      <input id="item" value={name} onChange={(event) => setName(event.target.value)} />
      <button type="submit">Add</button>
    </form>
  )
}`

const ADD_ITEM_CHECK = {
  type: 'renders',
  label: 'Submitting sends the trimmed name and clears the field',
  component: 'AddItem',
  props: { onAdd: { $spy: 'onAdd' } },
  steps: [{ submit: { role: 'form' } }, { type: { label: 'Item', value: '  Milk ' } }, { submit: { role: 'form' } }],
  expect: [{ called: { spy: 'onAdd', calls: [['Milk']] } }, { hasValue: { label: 'Item', equals: '' } }],
}

export const REACT_PARITY_CASES: ReactParityCase[] = [
  {
    id: 'counter',
    source: COUNTER,
    checks: COUNTER_CHECKS,
    expectedCodes: [],
    expectedStatuses: ['passed', 'passed', 'passed'],
    expectedDetails: [null, null, null],
  },
  {
    // Adding the step as repeated +1 updates: both read the count from the
    // same render, so each click adds 1 instead of 2.
    id: 'stale-state',
    source: COUNTER.replace('setCount((current) => current + step)', '{ for (let i = 0; i < step; i++) setCount(count + 1) }'),
    checks: [COUNTER_CHECKS[1]!],
    expectedCodes: [],
    expectedStatuses: ['failed'],
    expectedDetails: ['Expected the paragraph to read "Count: 4", but it reads "Count: 2".'],
  },
  {
    id: 'optional-label',
    source: COUNTER.replace('label: string;', 'label?: string;'),
    checks: [COUNTER_CHECKS[0]!, COUNTER_CHECKS[1]!],
    expectedCodes: [],
    expectedStatuses: ['failed', 'passed'],
    expectedDetails: [
      'Type tests: Your types accept something they should reject: `const missing = <Counter />` should be a type error (label is required).',
      null,
    ],
  },
  {
    id: 'timer',
    source: TIMER,
    checks: [TIMER_CHECK],
    expectedCodes: [],
    expectedStatuses: ['passed'],
    expectedDetails: [null],
  },
  {
    id: 'timer-without-cleanup',
    source: TIMER.replace('    return () => clearInterval(id)\n', '    console.log(id)\n'),
    checks: [TIMER_CHECK],
    expectedCodes: [],
    expectedStatuses: ['failed'],
    expectedDetails: ['Expected 0 timers to be running, but 1 is.'],
  },
  {
    id: 'add-item',
    source: ADD_ITEM,
    checks: [ADD_ITEM_CHECK],
    expectedCodes: [],
    expectedStatuses: ['passed'],
    expectedDetails: [null],
  },
  {
    id: 'add-item-keeps-text',
    source: ADD_ITEM.replace("    setName('')\n", ''),
    checks: [ADD_ITEM_CHECK],
    expectedCodes: [],
    expectedStatuses: ['failed'],
    expectedDetails: ['Expected the field labelled "Item" to contain "", but it contains "  Milk ".'],
  },
  {
    id: 'wrong-prop-type',
    source: `${COUNTER}\nconst preview = <Counter label={42} />`,
    checks: [{ type: 'typeCheck' }],
    expectedCodes: [2322],
    expectedStatuses: ['failed'],
    expectedDetails: [null],
  },
  {
    id: 'missing-component',
    source: COUNTER.replace('function Counter', 'function Clicker'),
    checks: [COUNTER_CHECKS[1]!],
    expectedCodes: [],
    expectedStatuses: ['failed'],
    expectedDetails: ['Define a component named Counter.'],
  },
]

/** A Challenge-shaped object for a parity case: TSX, the DOM, the deterministic clock and React. */
export function reactParityChallenge(parityCase: ReactParityCase) {
  return {
    id: `react-parity-${parityCase.id}`,
    revision: 1,
    language: 'typescript' as const,
    title: `React parity: ${parityCase.id}`,
    instruction: 'Run the React parity case.',
    starterCode: parityCase.source,
    skills: ['typescript.types'],
    guidance: 'independent',
    checks: parityCase.checks,
    hints: [],
    reward: { xp: 0 },
    requiresRun: false,
    runtime: {
      environment: 'dom' as const,
      timeoutMs: 4000,
      maxOutputBytes: 32768,
      capabilities: { network: false as const, storage: false as const, timers: true, dom: true },
      libraries: ['react' as const],
    },
  }
}

const TASK_LIST = [
  "export interface Task {",
  "  id: string",
  "  title: string",
  "  done: boolean",
  "}",
  "",
  "export function TaskList({ tasks, onToggle }: { tasks: Task[]; onToggle: (id: string) => void }) {",
  "  return (",
  "    <ul>",
  "      {tasks.map((task) => (",
  "        <li key={task.id}>",
  "          <button aria-pressed={task.done} onClick={() => onToggle(task.id)}>{task.title}</button>",
  "        </li>",
  "      ))}",
  "    </ul>",
  "  )",
  "}",
  "",
].join('\n')

const APP = [
  "import { useState } from 'react'",
  "import { TaskList, type Task } from './TaskList.js'",
  "",
  "const START: Task[] = [",
  "  { id: 't1', title: 'Write tests', done: false },",
  "  { id: 't2', title: 'Ship it', done: false },",
  "]",
  "",
  "export function App() {",
  "  const [tasks, setTasks] = useState(START)",
  "  const toggle = (id: string) => setTasks((current) => current.map((task) => (task.id === id ? { ...task, done: !task.done } : task)))",
  "  const left = tasks.filter((task) => !task.done).length",
  "  return (",
  "    <main>",
  "      <h1>{left} left</h1>",
  "      <TaskList tasks={tasks} onToggle={toggle} />",
  "    </main>",
  "  )",
  "}",
  "",
].join('\n')

/**
 * A small React project, judged the same way in Node and in the server's
 * QuickJS isolate. The check file re-exports the components, so renders
 * checks can mount them; ./App.js resolves to App.tsx once it is compiled.
 */
export const REACT_PROJECT_PARITY = {
  definition: {
    projectId: 'react-project-parity',
    entry: { html: '/index.html', js: '/src/main.tsx', css: [] as string[] },
    capabilities: { virtualApi: false, storage: false as const, timers: true, network: false as const, libraries: ['react' as const] },
    checkFiles: [
      {
        path: '/__checks__/app.js',
        content: "import { App } from '../src/App.js';\nimport { TaskList } from '../src/TaskList.js';\nexport { App, TaskList };\n",
      },
    ],
  },
  files: [
    { path: '/index.html', content: '<!doctype html><html><body><div id="root"></div><script type="module" src="/src/main.tsx"></script></body></html>\n' },
    { path: '/src/TaskList.tsx', content: TASK_LIST },
    { path: '/src/App.tsx', content: APP },
    { path: '/src/main.tsx', content: "import { createRoot } from 'react-dom/client'\nimport { App } from './App.js'\n\ncreateRoot(document.getElementById('root')!).render(<App />)\n" },
  ],
  challenge: {
    language: 'typescript' as const,
    requiresRun: false,
    runtime: {
      environment: 'dom' as const,
      timeoutMs: 3000,
      maxOutputBytes: 16384,
      capabilities: { network: false as const, storage: false as const, timers: true, dom: true },
      libraries: ['react' as const],
    },
    checks: [
      { type: 'typeCheck' as const, typeTests: "import { TaskList } from '/src/TaskList.js'\n// @ts-expect-error tasks are required\nconst list = <TaskList onToggle={() => {}} />\n" },
      {
        type: 'renders' as const,
        component: 'App',
        steps: [{ click: { role: 'button' as const, name: 'Ship it' } }],
        expect: [{ hasText: { role: 'heading' as const, equals: '1 left' } }, { hasAttribute: { role: 'button' as const, name: 'Ship it', attribute: 'aria-pressed', equals: 'true' } }],
      },
      {
        type: 'renders' as const,
        component: 'TaskList',
        props: { tasks: [{ id: 'a', title: 'Read', done: false }], onToggle: { $spy: 'onToggle' } },
        steps: [{ click: { role: 'button' as const, name: 'Read' } }],
        expect: [{ called: { spy: 'onToggle', calls: [['a']] } }],
      },
    ],
  },
  /** Each wrong version replaces one file and fails exactly one check. */
  wrong: {
    looseProps: { path: '/src/TaskList.tsx', failedCheck: 0, content: TASK_LIST.replace('{ tasks, onToggle }: { tasks: Task[]; onToggle: (id: string) => void }', '{ tasks, onToggle }: any') .replace('{tasks.map((task) =>', '{tasks.map((task: Task) =>') },
    mutatesState: {
      path: '/src/App.tsx',
      failedCheck: 1,
      content: APP.replace(
        '  const toggle = (id: string) => setTasks((current) => current.map((task) => (task.id === id ? { ...task, done: !task.done } : task)))',
        '  const toggle = (id: string) => {\n    const task = tasks.find((item) => item.id === id)!\n    task.done = !task.done\n    setTasks(tasks)\n  }',
      ),
    },
  },
}
