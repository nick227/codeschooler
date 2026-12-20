import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProjectEditorSurface } from './ProjectEditorSurface'

describe('ProjectEditorSurface', () => {
  afterEach(cleanup)

  it('displays a shared project file without editing it', () => {
    const { container } = render(
      <ProjectEditorSurface
        path="/src/main.js"
        source="startApp()"
        externalVersion={0}
        diagnostic={null}
        readOnly
        onChange={vi.fn()}
        onRun={vi.fn()}
        onCheck={vi.fn()}
      />,
    )

    expect(container.querySelector('.cm-content')).toHaveAttribute('contenteditable', 'false')
    expect(container.querySelector('.cm-content')).toHaveAttribute('aria-readonly', 'true')
  })
})
