import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EditorSurface } from './EditorSurface'

describe('EditorSurface', () => {
  afterEach(cleanup)

  it('displays shared code without editing or running it', () => {
    const onChange = vi.fn()
    const onRun = vi.fn()
    const onCheck = vi.fn()
    const { container } = render(
      <EditorSurface
        source={'const answer = 42;'}
        readOnly
        onChange={onChange}
        onRun={onRun}
        onCheck={onCheck}
      />,
    )
    const content = container.querySelector('.cm-content')

    expect(content).toHaveAttribute('contenteditable', 'false')
    expect(content).toHaveAttribute('aria-readonly', 'true')
    fireEvent.keyDown(content!, { key: 'Enter', ctrlKey: true })
    expect(onChange).not.toHaveBeenCalled()
    expect(onRun).not.toHaveBeenCalled()
    expect(onCheck).not.toHaveBeenCalled()
  })
})
