import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ProjectText } from './ProjectGuidePanel'

describe('ProjectText', () => {
  it('opens existing files from inline paths and shows fenced hint code as a block', () => {
    const onOpen = vi.fn()
    const { container } = render(<div><ProjectText text={'In `js/calc.js`, implement:\n```js\nconst tip = bill * tipRate;\nreturn { tip };\n```\nThen run the checks.'} paths={['/js/calc.js']} onOpen={onOpen} /></div>)
    fireEvent.click(screen.getByRole('button', { name: 'js/calc.js' }))
    expect(onOpen).toHaveBeenCalledWith('/js/calc.js')
    expect(container.querySelectorAll('.code-block__line')).toHaveLength(2)
    expect(container.textContent).toContain('Then run the checks.')
  })

  it('shows a worked solution file under its path', () => {
    render(<div><ProjectText text={'Keep state in one place.\n\n```js js/main.js\nlet count = 0\n```'} paths={['/js/main.js']} /></div>)
    expect(screen.getByRole('region', { name: 'js/main.js, 1 line' })).toBeInTheDocument()
  })
})
