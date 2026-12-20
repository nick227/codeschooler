import { describe, expect, it } from 'vitest'
import { nodeTypeScriptCompiler, nodeTypeScriptProjectCompiler } from '../node'

const compile = nodeTypeScriptCompiler()

const COUNTER = `import { useState } from 'react'

function Counter({ label }: { label: string }) {
  const [count, setCount] = useState(0)
  return (
    <div>
      <p>{label}: {count}</p>
      <button onClick={() => setCount(count + 1)}>Add</button>
    </div>
  )
}`

describe('React challenges', () => {
  it('type-checks TSX against React types and emits a script without imports', () => {
    const result = compile(COUNTER, { environment: 'dom', react: true })
    expect(result.diagnostics).toEqual([])
    expect(result.js).not.toMatch(/\bimport\b/)
    expect(result.js).toContain('const { useState } = __ct_react_modules["react"];')
    expect(result.js).toContain('__ct_react_modules["react/jsx-runtime"]')
    // Statements stay on their original lines. A JSX block becomes one call,
    // on the line where the block starts.
    const lines = result.js.split('\n')
    expect(lines.length).toBe(COUNTER.split('\n').length + 1)
    expect(lines[3]).toContain('useState(0)')
    expect(lines[4]).toContain('setCount(count + 1)')
    expect(lines[10]).toBe('}')
  })

  it('reports a wrong prop type in JSX', () => {
    const source = `${COUNTER}\nconst app = <Counter label={3} />`
    const [error] = compile(source, { environment: 'dom', react: true }).diagnostics
    expect(error).toMatchObject({ line: 12, inTypeTests: false })
    expect(error!.message).toContain("Type 'number' is not assignable to type 'string'")
  })

  it('reports a missing prop and an unknown event handler type', () => {
    const missing = compile(`${COUNTER}\nconst app = <Counter />`, { environment: 'dom', react: true }).diagnostics
    expect(missing[0]!.message).toContain("Property 'label' is missing")
    const handler = compile(`function Box() { return <input onChange={(event) => event.target.valueAsNumberr} /> }`, { environment: 'dom', react: true }).diagnostics
    expect(handler[0]!.message).toContain("Property 'valueAsNumberr' does not exist")
  })

  it('points class to className, and misspelled properties to the right name', () => {
    const message = (source: string) => compile(source, { environment: 'dom', react: true }).diagnostics[0]?.learnerMessage
    expect(message('function Tag() { return <span class="price">1</span> }')).toBe('There is no property named class here. Did you mean className?')
    expect(message('function Box() { return <input onChange={(event) => event.target.valuee} /> }')).toBe('There is no property named valuee here. Did you mean value?')
    expect(message('function L({ tasks }: { tasks: string[] }) { return <ul /> }\nconst x = <L tasks={[]} filter="late" />')).toBe("This component has no prop named filter. Add it to the component's props type, or remove it here.")
  })

  it('allows only React imports and no exports', () => {
    const result = compile(`import { useState } from 'react'\nimport { sortBy } from 'lodash'\nexport function App() { return <p>{String(useState)}</p> }`, { environment: 'dom', react: true })
    const ours = result.diagnostics.filter((diagnostic) => diagnostic.code === 90001)
    expect(ours.map((diagnostic) => [diagnostic.line, diagnostic.message])).toEqual([
      [2, 'A React challenge can import only from react, react-dom, react-dom/client. Remove the import of "lodash".'],
      [3, 'A challenge runs as one script, so it cannot use export. Remove export and keep the code in this file.'],
    ])
  })

  it('checks type tests that render the component', () => {
    const typeTests = `// @ts-expect-error label is required\nconst bad = <Counter />\nconst good = <Counter label="Clicks" />`
    expect(compile(COUNTER, { environment: 'dom', react: true, typeTests }).diagnostics).toEqual([])
    const loose = COUNTER.replace('{ label }: { label: string }', '{ label }: { label?: string }')
    const [error] = compile(loose, { environment: 'dom', react: true, typeTests }).diagnostics
    expect(error).toMatchObject({ code: 2578, inTypeTests: true, line: 1 })
  })

  it('leaves JavaScript-only TypeScript challenges unchanged', () => {
    const result = compile(`import { useState } from 'react'`, { environment: 'dom' })
    expect(result.diagnostics[0]!.message).toBe('A challenge runs as one script, so it cannot use import or export. Remove them and keep the code in this file.')
  })
})

describe('React projects', () => {
  it('checks .tsx files across a project with React types', () => {
    const files = [
      { path: '/src/Item.tsx', content: `export function Item({ name }: { name: string }) {\n  return <li>{name}</li>\n}` },
      { path: '/src/App.tsx', content: `import { Item } from './Item.js'\nexport function App() {\n  return <ul><Item name={1} /></ul>\n}` },
      { path: '/src/main.tsx', content: `import { createRoot } from 'react-dom/client'\nimport { App } from './App.js'\ncreateRoot(document.getElementById('root')!).render(<App />)` },
    ]
    const result = nodeTypeScriptProjectCompiler()(files, { react: true })
    expect(result.diagnostics.map((diagnostic) => [diagnostic.path, diagnostic.line])).toEqual([['/src/App.tsx', 3]])
    const app = result.files.find((file) => file.path === '/src/App.tsx')!
    expect(app.js).toContain('from "react/jsx-runtime"')
  })
})
