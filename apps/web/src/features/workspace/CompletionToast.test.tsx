import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { CompletionToast } from './CompletionToast'

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('announces the reward without taking focus and clears it automatically', () => {
  vi.useFakeTimers()
  const { rerender } = render(<><input aria-label="Editor" /><CompletionToast /></>)
  screen.getByRole('textbox').focus()
  rerender(<><input aria-label="Editor" /><CompletionToast completion={{ newlyCompleted: true, xpAwarded: 20 }} /></>)
  expect(screen.getByRole('status')).toHaveTextContent('+20 XP earned')
  expect(screen.getByRole('textbox')).toHaveFocus()
  act(() => vi.advanceTimersByTime(4000))
  expect(screen.getByRole('status')).toBeEmptyDOMElement()
  expect(screen.getByRole('textbox')).toHaveFocus()
})

it('does not claim another reward for a previously completed challenge', () => {
  render(<CompletionToast completion={{ newlyCompleted: false, xpAwarded: 0 }} />)
  expect(screen.getByRole('status')).toHaveTextContent('Already completed')
  expect(screen.getByRole('status')).not.toHaveTextContent('XP earned')
})
