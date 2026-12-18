import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ProjectSolutionGuide } from './ProjectSolutionGuide'

const files = [
  { path: '/index.html', content: '<main>Counter</main>\n' },
  { path: '/js/main.js', content: 'export function mount() {}\n' },
]

const clipboardDescriptor = Object.getOwnPropertyDescriptor(navigator, 'clipboard')

afterEach(() => {
  cleanup()
  if (clipboardDescriptor) Object.defineProperty(navigator, 'clipboard', clipboardDescriptor)
  else Reflect.deleteProperty(navigator, 'clipboard')
})

function renderGuide(overrides: Partial<Parameters<typeof ProjectSolutionGuide>[0]> = {}) {
  return render(
    <ProjectSolutionGuide
      paragraphs={['The page loads the app entry point.']}
      files={files}
      fileGuides={[
        { path: '/index.html', summary: 'Set up the page.' },
        { path: '/js/main.js', summary: 'Connect the app.' },
      ]}
      renderText={(text) => text}
      onOpen={vi.fn()}
      onLoadSolution={vi.fn()}
      onRestorePrevious={vi.fn()}
      hasRecovery={false}
      {...overrides}
    />,
  )
}

function openFirstFile(container: HTMLElement) {
  const file = container.querySelector<HTMLLIElement>('.project-solution-file')
  if (!file) throw new Error('Expected the first solution step')
  const summary = file.querySelector('summary')
  if (!summary) throw new Error('Expected the first solution step to have a code disclosure')
  fireEvent.click(summary)
  return file
}

describe('ProjectSolutionGuide', () => {
  it('shows a solution summary and short, actionable directions for every file', () => {
    const { container } = renderGuide()

    expect(container.querySelectorAll('.project-solution-files > li')).toHaveLength(2)
    expect(container).toHaveTextContent('The page loads the app entry point.')
    expect(screen.getByText('Set up the page.')).toBeInTheDocument()
    expect(screen.getByText('Connect the app.')).toBeInTheDocument()
    expect(container.querySelector('.project-solution-instructions')).not.toBeInTheDocument()
    expect(container.textContent).not.toContain('phone')
    expect(screen.queryByRole('button', { name: 'Load solution' })).not.toBeInTheDocument()
    expect(container.querySelectorAll('.project-solution-file details')).toHaveLength(2)
  })

  it('copies the exact file source and displays a visible confirmation', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const { container } = renderGuide()

    const file = openFirstFile(container)
    fireEvent.click(within(file).getByRole('button', { name: 'Copy code' }))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(files[0]!.content))
    expect(screen.getByRole('status')).toHaveTextContent('Copied /index.html.')
    expect(container.querySelector('.code-block')).toBeInTheDocument()
  })

  it('opens the exact file named by a solution step', () => {
    const onOpen = vi.fn()
    const { container } = renderGuide({ onOpen })
    const file = openFirstFile(container)

    fireEvent.click(within(file).getByRole('button', { name: 'Open /index.html in editor' }))

    expect(onOpen).toHaveBeenCalledWith('/index.html')
  })

  it('shows a manual-copy fallback when clipboard access fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'))
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const { container } = renderGuide()

    const file = openFirstFile(container)
    fireEvent.click(within(file).getByRole('button', { name: 'Copy code' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Select the code below and copy it manually.')
    expect(container.querySelector('.code-block')).toBeInTheDocument()
  })

  it('keeps the existing concise guide and load behavior when file guides are not authored', () => {
    const { container } = renderGuide({ fileGuides: [] })

    expect(container.querySelector('.project-solution-file')).not.toBeInTheDocument()
    expect(container).toHaveTextContent('The page loads the app entry point.')
    expect(screen.getByRole('button', { name: 'Load solution' })).toBeInTheDocument()
  })
})
