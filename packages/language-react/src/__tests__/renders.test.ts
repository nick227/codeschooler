import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { deterministicTimersPrelude, installMinimalDom } from '@code-trainer/language-javascript'
import { nodeReactPrelude } from '../node'

/**
 * The renders helper on the minimal document with the deterministic clock,
 * the way Node fixture tests and the server run it. The browser and QuickJS
 * run the same script (see the parity suites).
 */
let restore: () => void
beforeEach(() => {
  restore = installMinimalDom()
})
afterEach(() => {
  restore()
  for (const name of ['React', 'ReactDOM', '__ct_react_modules', '__ct_renders', '__ct_timers']) Reflect.deleteProperty(globalThis, name)
})

/** Runs component code (plain JavaScript with React in scope), then one renders call. */
async function renders(code: string, component: string, spec: unknown): Promise<{ failures: string[]; missing?: boolean }> {
  const program = `${deterministicTimersPrelude()}${nodeReactPrelude()}
var React = globalThis.React; var h = React.createElement;
${code}
return __ct_renders(typeof ${component} === "undefined" ? undefined : ${component}, ${JSON.stringify(component)}, ${JSON.stringify(spec)});`
  return (await new Function(program)()) as { failures: string[]; missing?: boolean }
}

const COUNTER = `
function Counter(props) {
  var state = React.useState(props.start || 0), count = state[0], setCount = state[1];
  return h('div', null,
    h('h2', null, props.label),
    h('p', null, 'Count: ' + count),
    h('button', { onClick: function () { setCount(count + 1) } }, 'Add'),
    h('button', { onClick: function () { setCount(0) }, disabled: count === 0 }, 'Reset'));
}`

describe('renders', () => {
  it('mounts a component, clicks and checks the text', async () => {
    const result = await renders(COUNTER, 'Counter', {
      props: { label: 'Clicks' },
      steps: [{ click: { role: 'button', name: 'Add' } }, { click: { role: 'button', name: 'Add' } }],
      expect: [{ hasText: { role: 'heading', equals: 'Clicks' } }, { hasText: { role: 'paragraph', equals: 'Count: 2' } }],
    })
    expect(result).toEqual({ failures: [] })
  })

  it('reports the first wrong text in a plain sentence', async () => {
    const result = await renders(COUNTER, 'Counter', {
      steps: [{ click: { role: 'button', name: 'Add' } }],
      expect: [{ hasText: { role: 'paragraph', equals: 'Count: 2' } }],
    })
    expect(result.failures).toEqual(['Expected the paragraph to read "Count: 2", but it reads "Count: 1".'])
  })

  it('reports a missing component and a missing element', async () => {
    expect(await renders('', 'Counter', {})).toEqual({ failures: ['Define a component named Counter.'], missing: true })
    const result = await renders(COUNTER, 'Counter', { steps: [{ click: { role: 'button', name: 'Remove' } }] })
    expect(result.failures).toEqual(['Could not find the button "Remove".'])
  })

  it('refuses to click a disabled button', async () => {
    const result = await renders(COUNTER, 'Counter', { steps: [{ click: { role: 'button', name: 'Reset' } }] })
    expect(result.failures).toEqual(['Clicking the button "Reset" threw an error: it is disabled'])
  })

  it('types into a labelled controlled input', async () => {
    const code = `
function Greeting() {
  var state = React.useState(''), name = state[0], setName = state[1];
  return h('form', null,
    h('label', { htmlFor: 'name' }, 'Name'),
    h('input', { id: 'name', value: name, onChange: function (e) { setName(e.target.value) } }),
    h('p', null, name ? 'Hello, ' + name : 'Who are you?'));
}`
    const result = await renders(code, 'Greeting', {
      steps: [{ expect: [{ hasText: { text: 'Who are you?', equals: 'Who are you?' } }] }, { type: { label: 'Name', value: 'Ada' } }],
      expect: [{ hasValue: { label: 'Name', equals: 'Ada' } }, { hasText: { role: 'paragraph', equals: 'Hello, Ada' } }],
    })
    expect(result).toEqual({ failures: [] })
  })

  it('counts list items, finds absent elements and reads attributes', async () => {
    const code = `
function Todos(props) {
  var state = React.useState(props.items), items = state[0], setItems = state[1];
  return h('section', null,
    items.length === 0 ? h('p', null, 'Nothing to do') : h('ul', null, items.map(function (item) {
      return h('li', { key: item, 'data-done': 'no' }, item, h('button', { 'aria-label': 'Remove ' + item, onClick: function () {
        setItems(items.filter(function (other) { return other !== item }));
      } }, 'x'));
    })));
}`
    const result = await renders(code, 'Todos', {
      props: { items: ['Milk', 'Eggs'] },
      steps: [
        { expect: [{ count: { role: 'listitem', equals: 2 } }, { absent: { text: 'Nothing to do' } }, { hasAttribute: { role: 'button', name: 'Remove Eggs', attribute: 'aria-label', equals: 'Remove Eggs' } }, { count: { selector: 'li[data-done]', equals: 2 } }] },
        { click: { role: 'button', name: 'Remove Milk' } },
      ],
      expect: [{ count: { role: 'listitem', equals: 2 } }],
    })
    expect(result.failures).toEqual(['Expected 2 list items, but found 1.'])
  })

  it('counts one element without an article', async () => {
    const result = await renders("function One() { return h('ul', null, h('li', null, 'a'), h('li', null, 'b')) }", 'One', { expect: [{ count: { role: 'listitem', equals: 1 } }] })
    expect(result.failures).toEqual(['Expected 1 list item, but found 2.'])
  })

  it('records calls to callback props', async () => {
    const code = `
function AddItem(props) {
  var state = React.useState(''), text = state[0], setText = state[1];
  return h('form', { onSubmit: function (event) { event.preventDefault(); props.onAdd(text.trim()); setText('') } },
    h('input', { 'aria-label': 'Item', value: text, onChange: function (e) { setText(e.target.value) } }),
    h('button', { type: 'submit' }, 'Add'));
}`
    const result = await renders(code, 'AddItem', {
      props: { onAdd: { $spy: 'onAdd' } },
      steps: [{ type: { label: 'Item', value: '  Milk ' } }, { submit: { role: 'form' } }],
      expect: [{ called: { spy: 'onAdd', times: 1, calls: [['Milk']] } }, { hasValue: { label: 'Item', equals: '' } }],
    })
    expect(result).toEqual({ failures: [] })
  })

  it('steps the clock, rerenders and catches a timer left running after unmount', async () => {
    const leaky = `
function Clock(props) {
  var state = React.useState(0), seconds = state[0], setSeconds = state[1];
  React.useEffect(function () {
    var id = setInterval(function () { setSeconds(function (s) { return s + props.step }) }, 1000);
    ${'/*CLEANUP*/'}
  }, [props.step]);
  return h('p', null, seconds + ' s');
}`
    const spec = {
      props: { step: 1 },
      steps: [
        { wait: 3000 },
        { expect: [{ hasText: { role: 'paragraph', equals: '3 s' } }] },
        { rerender: { props: { step: 10 } } },
        { wait: 1000 },
        { expect: [{ hasText: { role: 'paragraph', equals: '13 s' } }, { activeTimers: 1 }] },
        { unmount: true },
      ],
      expect: [{ activeTimers: 0 }],
    }
    const withoutCleanup = await renders(leaky, 'Clock', spec)
    // Without cleanup, the rerender starts a second interval, so the count is wrong first.
    expect(withoutCleanup.failures).toEqual(['Expected the paragraph to read "13 s", but it reads "14 s".'])
    const fixed = await renders(leaky.replace('/*CLEANUP*/', 'return function () { clearInterval(id) };'), 'Clock', spec)
    expect(fixed).toEqual({ failures: [] })
  })

  it('reports an error thrown while rendering, and from an event handler', async () => {
    const code = `
function Broken(props) {
  var state = React.useState(false), crash = state[0], setCrash = state[1];
  if (props.crashOnRender) throw new Error('no items');
  return h('button', { onClick: function () { throw new Error('handler failed') } }, 'Go');
}`
    expect((await renders(code, 'Broken', { props: { crashOnRender: true } })).failures).toEqual(['Broken threw an error while rendering: no items'])
    expect((await renders(code, 'Broken', { steps: [{ click: { role: 'button', name: 'Go' } }] })).failures).toEqual([
      'Clicking the button "Go" threw an error: handler failed',
    ])
  })

  it('selects an option and reads a checkbox', async () => {
    const code = `
function Settings() {
  var size = React.useState('m'), on = React.useState(false);
  return h('div', null,
    h('label', null, 'Size', h('select', { value: size[0], onChange: function (e) { size[1](e.target.value) } },
      h('option', { value: 's' }, 'Small'), h('option', { value: 'm' }, 'Medium'))),
    h('label', null, h('input', { type: 'checkbox', checked: on[0], onChange: function (e) { on[1](e.target.checked) } }), 'Gift wrap'),
    h('p', null, size[0] + (on[0] ? ' wrapped' : '')));
}`
    const result = await renders(code, 'Settings', {
      steps: [{ select: { label: 'Size', value: 's' } }, { click: { role: 'checkbox', name: 'Gift wrap' } }],
      expect: [{ isChecked: { role: 'checkbox', equals: true } }, { hasText: { role: 'paragraph', equals: 's wrapped' } }],
    })
    expect(result).toEqual({ failures: [] })
  })

  it('requires exactly one element for a step', async () => {
    const result = await renders(COUNTER, 'Counter', { steps: [{ click: { role: 'button' } }] })
    expect(result.failures).toEqual(['Found 2 buttons; expected exactly one.'])
  })
})
