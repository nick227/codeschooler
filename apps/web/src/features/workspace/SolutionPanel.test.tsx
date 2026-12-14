import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SolutionPanel } from './SolutionPanel'
afterEach(cleanup)
it('shows authored reasoning and highlighted code without loading it into the draft', () => {
  const onLoad = vi.fn()
  render(<SolutionPanel message={'Solution — Start at zero.\n\n```js\nconst total = 0;\n```\n\nAn empty array leaves the total unchanged.'} onRetry={vi.fn()} onLoad={onLoad} />)
  expect(screen.getByText('Start at zero.')).toBeVisible()
  expect(screen.getByRole('region', { name: 'JavaScript, 1 line' })).toHaveTextContent('const total = 0;')
  expect(screen.getByText('An empty array leaves the total unchanged.')).toBeVisible()
  expect(onLoad).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Load solution into editor' }))
  expect(onLoad).toHaveBeenCalledWith('const total = 0;')
})
it('offers retry after an unavailable solution', () => {
  const retry = vi.fn()
  render(<SolutionPanel error="Unable to load solution." onRetry={retry} />)
  expect(screen.getByRole('status')).toHaveTextContent('Unable to load solution.')
  fireEvent.click(screen.getByRole('button', { name: 'Load solution' }))
  expect(retry).toHaveBeenCalledOnce()
})
