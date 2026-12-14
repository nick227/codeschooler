import { render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CodeBlock } from './CodeBlock'
import { RichText } from './RichText'
import { highlightLines, loadParser, normalizeSource } from './highlight'

describe('normalizeSource', () => {
  it('drops shared indentation and surrounding blank lines but keeps relative indentation', () => {
    expect(normalizeSource('\n    function add(a, b) {\n      return a + b\n    }\n\n')).toBe('function add(a, b) {\n  return a + b\n}')
  })
  it('turns tabs into two spaces like the editor', () => {
    expect(normalizeSource('if (x) {\n\ty()\n}')).toBe('if (x) {\n  y()\n}')
  })
})

describe('highlightLines', () => {
  it('tokenizes JavaScript with the editor grammar', () => {
    const [first] = highlightLines('const n = "a" // note', 'javascript')
    const classOf = (text: string) => first!.find((token) => token.text === text)?.className
    expect(classOf('const')).toContain('tok-keyword')
    expect(classOf('"a"')).toContain('tok-string')
    expect(classOf('// note')).toContain('tok-comment')
  })
  it('returns plain lines for languages without a grammar', () => {
    expect(highlightLines('FROM ubuntu\nRUN make', 'dockerfile')).toEqual([[{ text: 'FROM ubuntu' }], [{ text: 'RUN make' }]])
  })

  it.each([
    ['python', 'def total(xs):\n    return sum(xs)', 'def'],
    ['java', 'public class A {\n  int n = 1;\n}', 'public'],
    ['sql', 'SELECT name FROM users WHERE id = 1', 'SELECT'],
  ])('loads the %s grammar on demand', async (language, source, keyword) => {
    const parser = await loadParser(language)
    expect(parser).toBeDefined()
    const tokens = highlightLines(source, language, parser).flat()
    expect(tokens.find((token) => token.text === keyword)?.className).toContain('tok-keyword')
  })
})

describe('CodeBlock', () => {
  it('renders numbered, highlighted lines in a scrollable region without an editor', () => {
    const { container } = render(<CodeBlock source={'function add(a, b) {\n  return a + b;\n}'} language="javascript" />)
    expect(screen.getByText('JavaScript')).toBeInTheDocument()
    const region = screen.getByRole('region', { name: 'JavaScript, 3 lines' })
    expect(region).toHaveAttribute('tabindex', '0')
    const lines = container.querySelectorAll('.code-block__line')
    expect(lines).toHaveLength(3)
    expect([...container.querySelectorAll('.code-block__number')].map((node) => node.textContent)).toEqual(['1', '2', '3'])
    expect(container.querySelector('.code-block__number')).toHaveAttribute('aria-hidden', 'true')
    expect(lines[1]!.querySelector('.code-block__text')!.textContent).toBe('  return a + b;\n')
    expect(container.querySelector('.tok-keyword')).toBeInTheDocument()
    expect(container.querySelector('.cm-editor')).toBeNull()
  })

  it('shows other languages as plain text first, then highlights once the grammar loads', async () => {
    const { container } = render(<CodeBlock source={'SELECT id\nFROM orders'} language="sql" />)
    expect(screen.getByText('SQL')).toBeInTheDocument()
    expect(container.querySelectorAll('.code-block__line')).toHaveLength(2)
    await waitFor(() => expect(container.querySelector('.tok-keyword')).toBeInTheDocument())
  })

  it('uses a given label', () => {
    render(<CodeBlock source="x" language="javascript" label="Your code" />)
    expect(screen.getByRole('region', { name: 'Your code, 1 line' })).toBeInTheDocument()
  })
})

describe('RichText', () => {
  it('keeps short code inline', () => {
    const { container } = render(<p><RichText text="What does `console.log(7 >= 7)` print?" /></p>)
    expect(container.querySelector('code.inline-code')!.textContent).toBe('console.log(7 >= 7)')
    expect(container.querySelector('.code-block')).toBeNull()
  })

  it('shows fenced blocks, such as generated feedback, as code blocks', () => {
    const { container } = render(<div><RichText text={'Try this:\n```js\nlet total = 0\nfor (const n of nums) total += n\n```\nThen return it.'} /></div>)
    const block = container.querySelector('.code-block')!
    expect(within(block as HTMLElement).getByRole('region', { name: 'JavaScript, 2 lines' })).toBeInTheDocument()
    expect(container.textContent).toContain('Then return it.')
  })

  it('shows an older inline program as a block rather than one long chip', () => {
    const { container } = render(<div><RichText text="What does this print? `function add(a, b) { return a + b; } console.log(add(2, 3));`" /></div>)
    expect(container.querySelector('.code-block')).toBeInTheDocument()
    expect(container.querySelector('code.inline-code')).toBeNull()
  })

  it('labels a fence with the text after its language and drops the newlines around a block', () => {
    const { container } = render(<div><RichText text={'Notes.\n\n```js js/calc.js\nexport const a = 1\n```\n\nDone.'} /></div>)
    expect(screen.getByRole('region', { name: 'js/calc.js, 1 line' })).toBeInTheDocument()
    expect(container.firstChild!.firstChild!.textContent).toBe('Notes.')
    expect(container.firstChild!.lastChild!.textContent).toBe('Done.')
  })

  it('lets a caller render short inline code, e.g. as a file link', () => {
    const { container } = render(<p><RichText text="Open `js/calc.js` and use `map`." renderInline={(code, key) => code.endsWith('.js') ? <a key={key} href="#file">{code}</a> : undefined} /></p>)
    expect(screen.getByRole('link', { name: 'js/calc.js' })).toBeInTheDocument()
    expect(container.querySelector('code.inline-code')!.textContent).toBe('map')
  })

  it('keeps everything inline in inline mode, for headings and paragraphs', () => {
    const { container } = render(<p><RichText code="inline" text="Either `if (score >= 10) return true; return false;` or `score >= 10` works." /></p>)
    expect(container.querySelector('.code-block')).toBeNull()
    expect(container.querySelectorAll('code.inline-code')).toHaveLength(2)
  })

  it('replaces programs and blocks with a pointer on conversational surfaces', () => {
    const { container } = render(<p><RichText code="reference" text={'Look: `function add(a, b) { return a + b; } console.log(add(2, 3));` and ```js\nx()\n``` but `map` stays.'} /></p>)
    expect(container.querySelectorAll('.code-reference')).toHaveLength(2)
    expect(container.querySelector('.code-block')).toBeNull()
    expect(container.querySelector('code.inline-code')!.textContent).toBe('map')
  })

  it('renders double-backtick template literals inline without breaking surrounding spans', () => {
    const { container } = render(<p><RichText text={'Use `` `Seat ${row}` `` for `"12A"`.'} /></p>)
    const chips = [...container.querySelectorAll('code.inline-code')].map((el) => el.textContent)
    expect(chips).toEqual(['`Seat ${row}`', '"12A"'])
  })
})
